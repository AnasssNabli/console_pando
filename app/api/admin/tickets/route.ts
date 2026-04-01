import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const skip = (page - 1) * limit
    const statusFilter = searchParams.get('status')
    const priorityFilter = searchParams.get('priority')
    const assignedFilter = searchParams.get('assigned')
    const sortBy = searchParams.get('sortBy') || 'created_at'
    const sortOrder = (searchParams.get('sortOrder') || 'desc') as 'asc' | 'desc'

    const where: any = {}
    if (statusFilter && statusFilter !== 'all') where.status = statusFilter
    if (priorityFilter && priorityFilter !== 'all') where.priority = priorityFilter
    if (assignedFilter && assignedFilter !== 'all') {
      if (assignedFilter === 'unassigned') {
        where.assigned_to = null
      } else {
        where.assigned_to = assignedFilter
      }
    }

    const orderBy: any = { [sortBy]: sortOrder }

    const [tickets, totalCount] = await Promise.all([
      prisma.tickets.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          staff: {
            select: {
              id: true,
              name: true,
              email: true,
              profile_image: true
            }
          },
          assignee: {
            select: {
              id: true,
              name: true,
              email: true,
              profile_image: true
            }
          }
        }
      }),
      prisma.tickets.count({ where })
    ])

    // Get stats
    const stats = await Promise.all([
      prisma.tickets.count({ where: { status: 'open' } }),
      prisma.tickets.count({ where: { status: 'in_progress' } }),
      prisma.tickets.count({ where: { status: 'resolved' } }),
      prisma.tickets.count({ where: { status: 'closed' } }),
      prisma.tickets.count({ where: { assigned_to: null } })
    ])

    return NextResponse.json({
      success: true,
      tickets: tickets.map(t => ({
        id: t.id,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        assignedTo: t.assigned_to,
        createdBy: t.created_by,
        images: t.images,
        metadata: t.metadata,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
        resolvedAt: t.resolved_at,
        creator: t.staff,
        assignee: t.assignee
      })),
      stats: {
        open: stats[0],
        inProgress: stats[1],
        resolved: stats[2],
        closed: stats[3],
        unassigned: stats[4]
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasMore: skip + tickets.length < totalCount
      }
    })
  } catch (error) {
    console.error('Error fetching tickets:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch tickets' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  const staff = auth.staff!

  try {
    const body = await request.json()
    const { title, description, priority = 'medium', assignedTo, images = [] } = body

    if (!title || !description) {
      return NextResponse.json(
        { success: false, error: 'Title and description are required' },
        { status: 400 }
      )
    }

    const ticket = await prisma.tickets.create({
      data: {
        title,
        description,
        priority: priority || 'medium',
        status: 'open',
        created_by: staff.id,
        assigned_to: assignedTo || null,
        images: images.length > 0 ? images : null,
        created_at: new Date(),
        updated_at: new Date()
      },
      include: {
        staff: {
          select: {
            id: true,
            name: true,
            email: true,
            profile_image: true
          }
        },
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            profile_image: true
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      ticket: {
        id: ticket.id,
        title: ticket.title,
        description: ticket.description,
        status: ticket.status,
        priority: ticket.priority,
        assignedTo: ticket.assigned_to,
        createdBy: ticket.created_by,
        images: ticket.images,
        createdAt: ticket.created_at,
        updatedAt: ticket.updated_at,
        creator: ticket.staff,
        assignee: ticket.assignee
      }
    })
  } catch (error) {
    console.error('Error creating ticket:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to create ticket' },
      { status: 500 }
    )
  }
}




