import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { searchParams } = new URL(request.url)
    const range = searchParams.get('range') || '30d'

    // Calculate date range
    const now = new Date()
    let startDate: Date
    let groupBy: 'hour' | 'day' | 'week' = 'day'

    switch (range) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        groupBy = 'hour'
        break
      case 'yesterday':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
        groupBy = 'hour'
        break
      case 'this_week': {
        const dayOfWeek = now.getDay()
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday)
        groupBy = 'day'
        break
      }
      case 'last_week': {
        const dayOfWeek = now.getDay()
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday - 7)
        groupBy = 'day'
        break
      }
      case '7d':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        groupBy = 'day'
        break
      case 'this_month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)
        groupBy = 'day'
        break
      case 'last_month':
        startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
        groupBy = 'day'
        break
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        groupBy = 'week'
        break
      case '90d':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
        groupBy = 'week'
        break
      case 'this_year':
        startDate = new Date(now.getFullYear(), 0, 1)
        groupBy = 'week'
        break
      case 'all':
        startDate = new Date('2020-01-01')
        groupBy = 'week'
        break
      default:
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        groupBy = 'week'
    }

    // Get succeeded payments for chart
    const payments = await prisma.stripe_transactions.findMany({
      where: {
        created_at: { gte: startDate },
        status: 'succeeded',
      },
      select: {
        amount: true,
        created_at: true,
      },
      orderBy: { created_at: 'asc' },
    })

    // Group payments by interval
    const grouped: Record<string, number> = {}

    payments.forEach((payment) => {
      const date = new Date(payment.created_at)
      let key: string

      if (groupBy === 'hour') {
        // Group by 4-hour intervals
        const hour = Math.floor(date.getHours() / 4) * 4
        key = `${hour.toString().padStart(2, '0')}:00`
      } else if (groupBy === 'day') {
        key = date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })
      } else {
        // Week - use start of week
        const weekStart = new Date(date)
        weekStart.setDate(date.getDate() - date.getDay())
        key = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      }

      grouped[key] = (grouped[key] || 0) + payment.amount
    })

    // Generate all intervals for the range
    const labels: string[] = []
    const data: number[] = []

    if (groupBy === 'hour') {
      // 4-hour intervals for today/yesterday
      for (let h = 0; h < 24; h += 4) {
        const label = `${h.toString().padStart(2, '0')}:00`
        labels.push(label)
        data.push(Math.round((grouped[label] || 0) * 100) / 100)
      }
    } else if (groupBy === 'day') {
      // Daily for 7 days
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
        const label = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })
        labels.push(label)
        data.push(Math.round((grouped[label] || 0) * 100) / 100)
      }
    } else {
      // Weekly for 30 days / all time
      const weeks = range === 'all' ? 12 : 5
      for (let i = weeks - 1; i >= 0; i--) {
        const weekStart = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000)
        weekStart.setDate(weekStart.getDate() - weekStart.getDay())
        const label = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        labels.push(label)
        data.push(Math.round((grouped[label] || 0) * 100) / 100)
      }
    }

    return NextResponse.json({
      success: true,
      chart: {
        labels,
        data,
        groupBy,
        total: data.reduce((a, b) => a + b, 0),
      },
    })
  } catch (err) {
    console.error('Chart API error:', err)
    return NextResponse.json({ success: false, error: 'Failed to load chart data' }, { status: 500 })
  }
}



