import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireOwner, requireOwnerOrStakeholder } from '@/lib/staffAuth'

const parseMonth = (value: string) => {
  const [yearStr, monthStr] = value.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  if (!year || !month || month < 1 || month > 12) return null
  const monthStart = new Date(year, month - 1, 1)
  const monthEnd = new Date(year, month, 1)
  return { monthStart, monthEnd }
}

export async function GET(request: NextRequest) {
  const auth = await requireOwnerOrStakeholder(request)
  if (auth.error) return auth.error

  try {
    const { searchParams } = new URL(request.url)
    const month = searchParams.get('month')
    const take = parseInt(searchParams.get('limit') || '200')

    const where: any = {}
    let parsedMonth: { monthStart: Date; monthEnd: Date } | null = null
    if (month) {
      const parsed = parseMonth(month)
      if (!parsed) {
        return NextResponse.json(
          { success: false, error: 'Invalid month format. Use YYYY-MM.' },
          { status: 400 }
        )
      }
      parsedMonth = parsed
      where.month_start = parsed.monthStart
    }

    const rows = await prisma.stakeholder_shares.findMany({
      where,
      take,
      orderBy: { month_start: 'desc' },
      include: {
        staff: {
          select: { id: true, name: true, email: true, is_stakeholder: true, stakeholder_pct: true }
        }
      }
    })

    let monthTotals: {
      totalNetBenefice: number
      totalCharges: number
      distributableTotal: number
    } | null = null
    let normalizedRows = rows
    if (parsedMonth) {
      const { monthStart, monthEnd } = parsedMonth
      const [grossSuccess, fees, refunds, chargesTotal, stakeholders] = await Promise.all([
        prisma.stripe_transactions.aggregate({
          where: {
            status: { in: ['succeeded', 'paid'] },
            created_at: { gte: monthStart, lt: monthEnd }
          },
          _sum: { amount_usd: true }
        }),
        prisma.stripe_transactions.aggregate({
          where: {
            status: { in: ['succeeded', 'paid'] },
            created_at: { gte: monthStart, lt: monthEnd }
          },
          _sum: { fee_usd: true }
        }),
        prisma.stripe_transactions.aggregate({
          where: {
            type: 'refund',
            created_at: { gte: monthStart, lt: monthEnd }
          },
          _sum: { amount_usd: true }
        }),
        prisma.app_charges.aggregate({
          where: {
            type: 'expense',
            date: { gte: monthStart, lt: monthEnd }
          },
          _sum: { amount: true }
        }),
        prisma.staff.findMany({
          where: {
            status: 'active',
            is_stakeholder: true
          },
          select: { id: true, name: true, email: true, stakeholder_pct: true, is_stakeholder: true }
        })
      ])

      const totalSuccess = grossSuccess._sum.amount_usd || 0
      const totalFees = fees._sum.fee_usd || 0
      const totalRefunds = refunds._sum.amount_usd || 0
      const totalNetBenefice = totalSuccess - totalFees - totalRefunds
      const totalCharges = chargesTotal._sum.amount || 0
      const distributableTotal = totalNetBenefice - totalCharges
      monthTotals = { totalNetBenefice, totalCharges, distributableTotal }

      const existingRows = new Map<string, any>()
      rows.forEach((row: any) => {
        if (row.staff_id) {
          existingRows.set(row.staff_id, row)
        }
      })

      normalizedRows = stakeholders.map((stakeholder) => {
        const existing = existingRows.get(stakeholder.id)
        const pct = stakeholder.stakeholder_pct || 0
        const amount = (distributableTotal * pct) / 100
        return {
          id: existing?.id || `${stakeholder.id}-${monthStart.toISOString()}`,
          staff_id: stakeholder.id,
          staff: stakeholder,
          stakeholder_pct: pct,
          stakeholder_amount: amount,
          total_net_benefice: totalNetBenefice,
          total_charges: totalCharges,
          distributable_total: distributableTotal,
          month_start: monthStart,
          month_end: monthEnd
        }
      })
    }

    const [revenueTotal, feeTotal, refundTotal, expenseTotal, fundsTotal] = await Promise.all([
      prisma.stripe_transactions.aggregate({
        where: { status: { in: ['succeeded', 'paid'] } },
        _sum: { amount_usd: true }
      }),
      prisma.stripe_transactions.aggregate({
        where: { status: { in: ['succeeded', 'paid'] } },
        _sum: { fee_usd: true }
      }),
      prisma.stripe_transactions.aggregate({
        where: { type: 'refund' },
        _sum: { amount_usd: true }
      }),
      prisma.app_charges.aggregate({
        where: { type: 'expense' },
        _sum: { amount: true }
      }),
      prisma.app_charges.aggregate({
        where: { type: 'income' },
        _sum: { amount: true }
      })
    ])

    const totalPayments = revenueTotal._sum.amount_usd || 0
    const totalFees = feeTotal._sum.fee_usd || 0
    const totalRefunds = refundTotal._sum.amount_usd || 0
    const totalExpenses = expenseTotal._sum.amount || 0
    const totalFunds = fundsTotal._sum.amount || 0
    const totalNetBenefice = totalPayments - totalFees - totalRefunds
    const distributable = totalNetBenefice - totalExpenses

    return NextResponse.json({
      success: true,
      rows: normalizedRows,
      monthTotals,
      totals: {
        totalRevenue: totalNetBenefice,
        totalExpenses,
        totalFunds,
        distributable
      }
    })
  } catch (error) {
    console.error('Error fetching stakeholder shares:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch stakeholder shares' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireOwner(request)
  if (auth.error) return auth.error

  try {
    const { month } = await request.json()
    if (!month) {
      return NextResponse.json(
        { success: false, error: 'Month is required (YYYY-MM)' },
        { status: 400 }
      )
    }

    const parsed = parseMonth(month)
    if (!parsed) {
      return NextResponse.json(
        { success: false, error: 'Invalid month format. Use YYYY-MM.' },
        { status: 400 }
      )
    }

    const { monthStart, monthEnd } = parsed

    const [grossSuccess, fees, refunds, chargesTotal, fundsTotal, stakeholders] = await Promise.all([
      prisma.stripe_transactions.aggregate({
        where: {
          status: { in: ['succeeded', 'paid'] },
          created_at: { gte: monthStart, lt: monthEnd }
        },
        _sum: { amount_usd: true }
      }),
      prisma.stripe_transactions.aggregate({
        where: {
          status: { in: ['succeeded', 'paid'] },
          created_at: { gte: monthStart, lt: monthEnd }
        },
        _sum: { fee_usd: true }
      }),
      prisma.stripe_transactions.aggregate({
        where: {
          type: 'refund',
          created_at: { gte: monthStart, lt: monthEnd }
        },
        _sum: { amount_usd: true }
      }),
      prisma.app_charges.aggregate({
        where: {
          type: 'expense',
          date: { gte: monthStart, lt: monthEnd }
        },
        _sum: { amount: true }
      }),
      prisma.app_charges.aggregate({
        where: {
          type: 'income',
          date: { gte: monthStart, lt: monthEnd }
        },
        _sum: { amount: true }
      }),
      prisma.staff.findMany({
        where: {
          status: 'active',
          is_stakeholder: true
        },
        select: { id: true, name: true, email: true, stakeholder_pct: true, is_stakeholder: true }
      })
    ])

    const totalSuccess = grossSuccess._sum.amount_usd || 0
    const totalFees = fees._sum.fee_usd || 0
    const totalRefunds = refunds._sum.amount_usd || 0
    const totalExpense = chargesTotal._sum.amount || 0
    const totalFundsReceived = fundsTotal._sum.amount || 0
    const totalCharges = totalExpense
    const totalNetBenefice = totalSuccess - totalFees - totalRefunds
    const distributableTotal = totalNetBenefice - totalCharges

    const rows = await prisma.$transaction(
      stakeholders.map((stakeholder) =>
        prisma.stakeholder_shares.upsert({
          where: {
            staff_id_month_start: {
              staff_id: stakeholder.id,
              month_start: monthStart
            }
          },
          update: {
            total_net_benefice: totalNetBenefice,
            total_charges: totalCharges,
            distributable_total: distributableTotal,
            stakeholder_pct: stakeholder.stakeholder_pct || 0,
            stakeholder_amount: (distributableTotal * (stakeholder.stakeholder_pct || 0)) / 100,
            updated_at: new Date()
          },
          create: {
            staff_id: stakeholder.id,
            month_start: monthStart,
            total_net_benefice: totalNetBenefice,
            total_charges: totalCharges,
            distributable_total: distributableTotal,
            stakeholder_pct: stakeholder.stakeholder_pct || 0,
            stakeholder_amount: (distributableTotal * (stakeholder.stakeholder_pct || 0)) / 100
          }
        })
      )
    )

    return NextResponse.json({
      success: true,
      totals: {
        totalSuccess,
        totalFees,
        totalRefunds,
        totalNetBenefice,
        totalCharges,
        distributableTotal
      },
      rows
    })
  } catch (error) {
    console.error('Error generating stakeholder shares:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to generate stakeholder shares' },
      { status: 500 }
    )
  }
}


