import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff, requireAdmin } from '@/lib/staffAuth'
import { logActivity, getRequestMetadata } from '@/lib/activityLogger'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '100')
    const skip = (page - 1) * limit
    const categoryFilter = searchParams.get('category')
    const sortBy = searchParams.get('sortBy') || 'date'
    const sortOrder = (searchParams.get('sortOrder') || 'desc') as 'asc' | 'desc'
    const dateRange = searchParams.get('range') || 'today'
    const customStartDate = searchParams.get('startDate')
    const customEndDate = searchParams.get('endDate')

    // Calculate date filter based on range
    const now = new Date()
    let dateFrom: Date | null = null
    let dateTo: Date | null = null
    
    switch (dateRange) {
      case 'today':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        break
      case 'yesterday':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        break
      case 'thisWeek': {
        const dayOfWeek = now.getDay()
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday)
        break
      }
      case 'lastWeek': {
        const dayOfWeek = now.getDay()
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
        const lastMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday - 7)
        const lastSunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday)
        dateFrom = lastMonday
        dateTo = lastSunday
        break
      }
      case '7d':
        dateFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case '30d':
        dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        break
      case 'thisMonth':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), 1)
        break
      case 'lastMonth': {
        const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
        const firstDayThisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
        dateFrom = firstDayLastMonth
        dateTo = firstDayThisMonth
        break
      }
      case '90d':
        dateFrom = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
        break
      case 'thisYear':
        dateFrom = new Date(now.getFullYear(), 0, 1)
        break
      case 'custom':
        if (customStartDate) dateFrom = new Date(customStartDate)
        if (customEndDate) {
          dateTo = new Date(customEndDate)
          dateTo.setHours(23, 59, 59, 999)
        }
        break
      case 'all':
        dateFrom = null
        dateTo = null
        break
      default:
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    }

    const where: any = {}
    if (categoryFilter && categoryFilter !== 'all') {
      where.category = categoryFilter
    }
    if (dateFrom || dateTo) {
      where.date = {}
      if (dateFrom) where.date.gte = dateFrom
      if (dateTo) where.date.lte = dateTo
    }

    // Build orderBy based on sortBy parameter
    const validSortFields = ['date', 'category', 'amount', 'description']
    const orderByField = validSortFields.includes(sortBy) ? sortBy : 'date'
    const orderBy = { [orderByField]: sortOrder }

    const [charges, totalCount] = await Promise.all([
      prisma.app_charges.findMany({
        where,
        skip,
        take: limit,
        orderBy
      }),
      prisma.app_charges.count({ where })
    ])

    // Build summary where clause (respect date filter)
    const summaryWhere: any = {}
    if (dateFrom || dateTo) {
      summaryWhere.date = {}
      if (dateFrom) summaryWhere.date.gte = dateFrom
      if (dateTo) summaryWhere.date.lte = dateTo
    }

    // Calculate summary by category (only expenses) - respect date filter
    const summaryByCategory = await prisma.app_charges.groupBy({
      by: ['category'],
      where: { 
        type: 'expense',
        ...summaryWhere
      },
      _sum: { amount: true }
    })

    // Get total expenses - respect date filter
    const totalExpenses = await prisma.app_charges.aggregate({
      where: { 
        type: 'expense',
        ...summaryWhere
      },
      _sum: { amount: true }
    })

    // Get total funds received (income) - respect date filter
    const totalFunds = await prisma.app_charges.aggregate({
      where: { 
        type: 'income',
        ...summaryWhere
      },
      _sum: { amount: true }
    })

    // Calculate net balance (expenses - funds)
    const netBalance = (totalExpenses._sum.amount || 0) - (totalFunds._sum.amount || 0)

    // Calculate last month charges (expenses only) - always use actual last month, not filtered
    const lastMonthNow = new Date()
    const lastMonthStart = new Date(lastMonthNow.getFullYear(), lastMonthNow.getMonth() - 1, 1)
    const lastMonthEnd = new Date(lastMonthNow.getFullYear(), lastMonthNow.getMonth(), 0, 23, 59, 59, 999)
    
    const lastMonthCharges = await prisma.app_charges.aggregate({
      where: {
        type: 'expense',
        date: {
          gte: lastMonthStart,
          lte: lastMonthEnd
        }
      },
      _sum: { amount: true }
    })

    return NextResponse.json({
      success: true,
      charges,
      summary: {
        totalCharges: totalExpenses._sum.amount || 0,
        totalFunds: totalFunds._sum.amount || 0,
        netBalance: netBalance,
        lastMonthCharges: lastMonthCharges._sum.amount || 0,
        byCategory: summaryByCategory.reduce((acc, item) => {
          acc[item.category] = item._sum.amount || 0
          return acc
        }, {} as Record<string, number>)
      },
      pagination: {
        totalItems: totalCount,
        totalPages: Math.ceil(totalCount / limit),
        currentPage: page,
        hasMore: page * limit < totalCount
      }
    })
  } catch (error) {
    console.error('Admin Charges API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth.error) {
    return auth.error
  }

  const staff = auth.staff!

  try {
    const body = await request.json()
    const { category, description, amount, currency = 'USD', date, metadata, type = 'expense', is_recurring = false } = body

    // Category is required for expenses, optional for income (funds received)
    if ((type === 'expense' && !category) || !description || amount === undefined) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const charge = await prisma.app_charges.create({
      data: {
        id: crypto.randomUUID(),
        category: type === 'income' ? 'funds' : category,
        description,
        amount: parseFloat(amount),
        currency,
        date: date ? new Date(date) : new Date(),
        type: type === 'income' ? 'income' : 'expense',
        is_recurring: Boolean(is_recurring),
        metadata: metadata || null,
        updated_at: new Date()
      }
    })

    // Log activity
    const { ipAddress, userAgent } = getRequestMetadata(request)
    await logActivity({
      staffId: staff.id,
      staffName: staff.name,
      staffEmail: staff.email,
      action: 'create_charge',
      resource: 'charges',
      resourceId: charge.id,
      details: {
        category,
        description,
        amount: parseFloat(amount),
        currency
      },
      ipAddress,
      userAgent
    })

    return NextResponse.json({ success: true, charge })
  } catch (error) {
    console.error('Create Charge API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

