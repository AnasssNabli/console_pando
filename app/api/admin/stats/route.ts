import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'
import { cacheGet } from '@/lib/redis'

const STRIPE_SUCCESS_STATUSES = ['succeeded', 'paid']

type DateRange = {
  /** Range identifier (e.g. "today", "30d", "all", "custom") */
  key: string
  /** Lower bound inclusive (null = all-time) */
  from: Date | null
  /** Upper bound inclusive (null = now) */
  to: Date | null
}

function resolveDateRange(
  range: string,
  startDateParam: string | null,
  endDateParam: string | null,
): DateRange {
  const now = new Date()

  if (range === 'custom' && startDateParam && endDateParam) {
    const from = new Date(startDateParam)
    from.setHours(0, 0, 0, 0)
    const to = new Date(endDateParam)
    to.setHours(23, 59, 59, 999)
    return { key: `custom:${startDateParam}:${endDateParam}`, from, to }
  }

  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0)
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)

  switch (range) {
    case 'today':
      return { key: 'today', from: startOfDay(now), to: endOfDay(now) }
    case 'yesterday': {
      const y = new Date(now)
      y.setDate(y.getDate() - 1)
      return { key: 'yesterday', from: startOfDay(y), to: endOfDay(y) }
    }
    case 'thisWeek': {
      const dow = now.getDay()
      const monOffset = dow === 0 ? -6 : 1 - dow
      const monday = new Date(now)
      monday.setDate(monday.getDate() + monOffset)
      return { key: 'thisWeek', from: startOfDay(monday), to: endOfDay(now) }
    }
    case 'lastWeek': {
      const dow = now.getDay()
      const lastMonOffset = dow === 0 ? -13 : -6 - dow
      const lastMon = new Date(now)
      lastMon.setDate(lastMon.getDate() + lastMonOffset)
      const lastSun = new Date(lastMon)
      lastSun.setDate(lastSun.getDate() + 6)
      return { key: 'lastWeek', from: startOfDay(lastMon), to: endOfDay(lastSun) }
    }
    case '7d': {
      const d = new Date(now)
      d.setDate(d.getDate() - 7)
      return { key: '7d', from: startOfDay(d), to: now }
    }
    case '30d': {
      const d = new Date(now)
      d.setDate(d.getDate() - 30)
      return { key: '30d', from: startOfDay(d), to: now }
    }
    case 'thisMonth':
      return { key: 'thisMonth', from: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0), to: endOfDay(now) }
    case 'lastMonth': {
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0)
      const to = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)
      return { key: 'lastMonth', from, to }
    }
    case '90d': {
      const d = new Date(now)
      d.setDate(d.getDate() - 90)
      return { key: '90d', from: startOfDay(d), to: now }
    }
    case 'thisYear':
      return { key: 'thisYear', from: new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0), to: endOfDay(now) }
    case 'all':
      return { key: 'all', from: null, to: null }
    default:
      return { key: 'all', from: null, to: null }
  }
}

export async function GET(request: Request) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { searchParams } = new URL(request.url)
    const range = searchParams.get('range') || 'all'
    const startDateParam = searchParams.get('startDate')
    const endDateParam = searchParams.get('endDate')

    const { key, from, to } = resolveDateRange(range, startDateParam, endDateParam)

    const cacheKey = `console:stats:${key}`

    const stats = await cacheGet(cacheKey, 60, async () => {
      const startOfMonth = new Date()
      startOfMonth.setDate(1)
      startOfMonth.setHours(0, 0, 0, 0)

      const buildDateFilter = (): { gte?: Date; lte?: Date } | undefined => {
        if (!from && !to) return undefined
        const f: { gte?: Date; lte?: Date } = {}
        if (from) f.gte = from
        if (to) f.lte = to
        return f
      }
      const dateFilter = buildDateFilter()

      const usersDateWhere = dateFilter ? { created_at: dateFilter } : {}
      const txDateWhere = dateFilter ? { created_at: dateFilter } : {}

      const [
        totalClientsCount,
        activeClientsCount,
        paidClientsCount,
        newClientsThisMonthCount,
        totalAffiliatesCount,
        totalRevenueAgg,
        monthlyRevenueAgg,
        totalTransactionsCount,
        transactionsThisMonthCount,
        pendingPayoutsAgg,
        totalNetRevenueAgg,
        totalFeesAgg,
      ] = await Promise.all([
        prisma.users.count({ where: usersDateWhere }),

        prisma.users.count({
          where: { subscription_status: 'active', ...usersDateWhere },
        }),

        (async () => {
          const result = await prisma.stripe_transactions.findMany({
            where: {
              status: { in: STRIPE_SUCCESS_STATUSES },
              amount_usd: { gt: 0 },
              user_email: { not: null },
              ...txDateWhere,
            },
            select: { user_email: true },
            distinct: ['user_email'],
          })
          return result.length
        })(),

        prisma.users.count({
          where: { created_at: { gte: startOfMonth } },
        }),

        prisma.affiliates.count({
          where: { role: 'affiliate' },
        }),

        prisma.stripe_transactions.aggregate({
          _sum: { amount_usd: true },
          where: { status: { in: STRIPE_SUCCESS_STATUSES }, ...txDateWhere },
        }),

        prisma.stripe_transactions.aggregate({
          _sum: { amount_usd: true },
          where: {
            status: { in: STRIPE_SUCCESS_STATUSES },
            created_at: { gte: startOfMonth },
          },
        }),

        prisma.stripe_transactions.count({ where: txDateWhere }),

        prisma.stripe_transactions.count({
          where: { created_at: { gte: startOfMonth } },
        }),

        prisma.withdrawal_requests.aggregate({
          _sum: { amount: true },
          where: { status: 'pending' },
        }),

        prisma.stripe_transactions.aggregate({
          _sum: { net_amount_usd: true },
          where: { status: { in: STRIPE_SUCCESS_STATUSES }, ...txDateWhere },
        }),

        prisma.stripe_transactions.aggregate({
          _sum: { fee_usd: true },
          where: { status: { in: STRIPE_SUCCESS_STATUSES }, ...txDateWhere },
        }),
      ])

      const monthlyRevenue = monthlyRevenueAgg._sum.amount_usd || 0

      return {
        range: key,
        totalClients: totalClientsCount,
        activeClients: activeClientsCount,
        paidClients: paidClientsCount,
        newClientsThisMonth: newClientsThisMonthCount,
        totalAffiliates: totalAffiliatesCount,
        totalRevenue: totalRevenueAgg._sum.amount_usd || 0,
        monthlyRevenue,
        revenueThisMonth: monthlyRevenue,
        totalTransactions: totalTransactionsCount,
        transactionsThisMonth: transactionsThisMonthCount,
        pendingPayouts: pendingPayoutsAgg._sum.amount || 0,
        totalNetRevenue: totalNetRevenueAgg._sum.net_amount_usd || 0,
        totalFees: totalFeesAgg._sum.fee_usd || 0,
      }
    })

    return NextResponse.json({ success: true, stats })
  } catch (error) {
    console.error('Error fetching admin stats:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
