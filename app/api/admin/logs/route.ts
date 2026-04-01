import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/staffAuth'

export async function GET(request: NextRequest) {
  // Authenticate admin (logs are admin-only)
  const auth = await requireAdmin(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const action = searchParams.get('action')
    const resource = searchParams.get('resource')
    const staffId = searchParams.get('staffId')

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {}
    if (action && action !== 'all') where.action = action
    if (resource && resource !== 'all') where.resource = resource
    if (staffId && staffId !== 'all') where.staff_id = staffId

    // Fetch logs
    const [logs, totalCount] = await Promise.all([
      prisma.activity_logs.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
        include: {
          staff: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true
            }
          }
        }
      }),
      prisma.activity_logs.count({ where })
    ])

    // Get filter options
    const [actions, resources, staffMembers] = await Promise.all([
      prisma.activity_logs.groupBy({
        by: ['action'],
        _count: { action: true }
      }),
      prisma.activity_logs.groupBy({
        by: ['resource'],
        _count: { resource: true }
      }),
      prisma.staff.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        },
        orderBy: { name: 'asc' }
      })
    ])

    return NextResponse.json({
      success: true,
      logs,
      filters: {
        actions: actions.map(a => a.action),
        resources: resources.map(r => r.resource),
        staff: staffMembers
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasMore: skip + logs.length < totalCount
      }
    })
  } catch (error) {
    console.error('Error fetching logs:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch logs' },
      { status: 500 }
    )
  }
}

