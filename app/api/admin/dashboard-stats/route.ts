import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'
import { getCountryCode } from '@/lib/countryCode'

export async function GET(request: Request) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { searchParams } = new URL(request.url)
    const range = searchParams.get('range') || '30d'

    const now = new Date()
    let dateFrom: Date | null = null

    switch (range) {
      case '7d':
        dateFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case '30d':
        dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        break
      case '90d':
        dateFrom = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
        break
      case 'all':
        dateFrom = null
        break
      default:
        dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    }

    const dateFilter = dateFrom ? { gte: dateFrom } : undefined

    const [payments, signups] = await Promise.all([
      prisma.$queryRawUnsafe<
        { user_id: string; total_amount_usd: number }[]
      >(
        dateFrom
          ? `SELECT st.user_id, SUM(st.amount_usd) AS total_amount_usd
             FROM stripe_transactions st
             WHERE st.user_id IS NOT NULL
               AND st.status IN ('succeeded', 'paid')
               AND st.created_at >= $1
             GROUP BY st.user_id`
          : `SELECT st.user_id, SUM(st.amount_usd) AS total_amount_usd
             FROM stripe_transactions st
             WHERE st.user_id IS NOT NULL
               AND st.status IN ('succeeded', 'paid')
             GROUP BY st.user_id`,
        ...(dateFrom ? [dateFrom] : []),
      ),

      prisma.users.findMany({
        where: dateFilter ? { created_at: dateFilter } : {},
        select: { id: true, country: true, country_code: true },
      }),
    ])

    const userIds = [
      ...new Set([
        ...payments.map((p) => p.user_id),
        ...signups.map((s) => s.id),
      ]),
    ]

    const usersById = new Map<string, { country: string | null; country_code: string | null }>()
    if (userIds.length > 0) {
      const users = await prisma.users.findMany({
        where: { id: { in: userIds } },
        select: { id: true, country: true, country_code: true },
      })
      for (const u of users) {
        usersById.set(u.id, { country: u.country, country_code: u.country_code })
      }
    }

    const resolveCountry = (country: string | null, countryCode: string | null): string | null => {
      if (countryCode && /^[A-Z]{2}$/i.test(countryCode.trim())) {
        return countryCode.trim().toUpperCase()
      }
      return getCountryCode(country) || country || null
    }

    const revenueByCountry = new Map<string, { count: number; revenue: number }>()
    for (const row of payments) {
      const user = usersById.get(row.user_id)
      const code = resolveCountry(user?.country ?? null, user?.country_code ?? null)
      const key = code || 'Unknown'
      const existing = revenueByCountry.get(key) || { count: 0, revenue: 0 }
      revenueByCountry.set(key, {
        count: existing.count + 1,
        revenue: existing.revenue + Number(row.total_amount_usd || 0),
      })
    }

    const signupsByCountry = new Map<string, number>()
    for (const s of signups) {
      const code = resolveCountry(s.country, s.country_code)
      const key = code || 'Unknown'
      signupsByCountry.set(key, (signupsByCountry.get(key) || 0) + 1)
    }

    const topRevenueCountries = Array.from(revenueByCountry.entries())
      .map(([country, data]) => ({ country, count: data.count, revenue: data.revenue }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10)

    const topSignupCountries = Array.from(signupsByCountry.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)

    const totalRevenue = Array.from(revenueByCountry.values()).reduce(
      (sum, d) => sum + d.revenue,
      0,
    )
    const totalSignups = signups.length

    return NextResponse.json({
      success: true,
      range,
      stats: {
        totalRevenue,
        totalSignups,
        topRevenueCountries,
        topSignupCountries,
      },
    })
  } catch (error) {
    console.error('Error fetching dashboard stats:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
