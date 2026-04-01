import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

export async function GET(request: Request) {
  try {
    // Require staff authentication
    const { error, staff } = await requireStaff(request)
    if (error) return error

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const statusFilter = searchParams.get('status')

    // Build where clause
    const where: any = {}
    if (statusFilter && statusFilter !== 'all') {
      where.status = statusFilter
    }

    // Calculate skip for pagination
    const skip = (page - 1) * limit

    // Fetch withdrawal requests with pagination
    const [withdrawals, totalCount] = await Promise.all([
      prisma.withdrawal_requests.findMany({
        where,
        orderBy: {
          createdAt: 'desc'
        },
        skip,
        take: limit,
        include: {
          affiliates: {
            select: {
              name: true,
              email: true
            }
          }
        }
      }),
      prisma.withdrawal_requests.count({ where })
    ])

    // Get summary stats
    const [totalAmount, pendingAmount, approvedAmount, rejectedAmount] = await Promise.all([
      prisma.withdrawal_requests.aggregate({
        _sum: { amount: true }
      }),
      prisma.withdrawal_requests.aggregate({
        _sum: { amount: true },
        where: { status: 'pending' }
      }),
      prisma.withdrawal_requests.aggregate({
        _sum: { amount: true },
        where: { status: 'approved' }
      }),
      prisma.withdrawal_requests.aggregate({
        _sum: { amount: true },
        where: { status: 'rejected' }
      })
    ])

    // Get unique statuses for filters
    const statuses = await prisma.withdrawal_requests.findMany({
      select: { status: true },
      distinct: ['status'],
    })

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      withdrawals: withdrawals.map(w => ({
        ...w,
        affiliate: w.affiliates
      })),
      summary: {
        totalAmount: totalAmount._sum.amount || 0,
        pendingAmount: pendingAmount._sum.amount || 0,
        approvedAmount: approvedAmount._sum.amount || 0,
        rejectedAmount: rejectedAmount._sum.amount || 0
      },
      filters: {
        statuses: statuses.map(s => s.status)
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasMore: page < totalPages,
      }
    })
  } catch (error) {
    console.error('Error fetching withdrawals:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

