import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'
import { cacheGet } from '@/lib/redis'

const STRIPE_SUCCESS_STATUSES = ['succeeded', 'paid']

export async function GET(request: Request) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const stats = await cacheGet('console:stats', 60, async () => {
      const startOfMonth = new Date()
      startOfMonth.setDate(1)
      startOfMonth.setHours(0, 0, 0, 0)

      const [
        totalClientsCount,
        activeClientsCount,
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
        prisma.users.count(),

        prisma.users.count({
          where: { subscription_status: 'active' },
        }),

        prisma.users.count({
          where: { created_at: { gte: startOfMonth } },
        }),

        prisma.affiliates.count({
          where: { role: 'affiliate' },
        }),

        prisma.stripe_transactions.aggregate({
          _sum: { amount_usd: true },
          where: { status: { in: STRIPE_SUCCESS_STATUSES } },
        }),

        prisma.stripe_transactions.aggregate({
          _sum: { amount_usd: true },
          where: {
            status: { in: STRIPE_SUCCESS_STATUSES },
            created_at: { gte: startOfMonth },
          },
        }),

        prisma.stripe_transactions.count(),

        prisma.stripe_transactions.count({
          where: { created_at: { gte: startOfMonth } },
        }),

        prisma.withdrawal_requests.aggregate({
          _sum: { amount: true },
          where: { status: 'pending' },
        }),

        prisma.stripe_transactions.aggregate({
          _sum: { net_amount_usd: true },
          where: { status: { in: STRIPE_SUCCESS_STATUSES } },
        }),

        prisma.stripe_transactions.aggregate({
          _sum: { fee_usd: true },
          where: { status: { in: STRIPE_SUCCESS_STATUSES } },
        }),
      ])

      const monthlyRevenue = monthlyRevenueAgg._sum.amount_usd || 0

      return {
        totalClients: totalClientsCount,
        activeClients: activeClientsCount,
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
