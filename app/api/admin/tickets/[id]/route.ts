import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

export const dynamic = 'force-dynamic'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const { id } = await params
    const ticket = await prisma.tickets.findUnique({
      where: { id },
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

    if (!ticket) {
      return NextResponse.json(
        { success: false, error: 'Ticket not found' },
        { status: 404 }
      )
    }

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
        metadata: ticket.metadata,
        createdAt: ticket.created_at,
        updatedAt: ticket.updated_at,
        resolvedAt: ticket.resolved_at,
        creator: ticket.staff,
        assignee: ticket.assignee
      }
    })
  } catch (error) {
    console.error('Error fetching ticket:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch ticket' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const { id } = await params
    const body = await request.json()
    const { title, description, status, priority, assignedTo, images } = body

    const updateData: any = {
      updated_at: new Date()
    }

    if (title !== undefined) updateData.title = title
    if (description !== undefined) updateData.description = description
    if (status !== undefined) {
      updateData.status = status
      if (status === 'resolved' || status === 'closed') {
        updateData.resolved_at = new Date()
      } else {
        updateData.resolved_at = null
      }
    }
    if (priority !== undefined) updateData.priority = priority
    if (assignedTo !== undefined) updateData.assigned_to = assignedTo || null
    if (images !== undefined) updateData.images = images.length > 0 ? images : null

    const ticket = await prisma.tickets.update({
      where: { id },
      data: updateData,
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
        resolvedAt: ticket.resolved_at,
        creator: ticket.staff,
        assignee: ticket.assignee
      }
    })
  } catch (error) {
    console.error('Error updating ticket:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update ticket' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const { id } = await params
    await prisma.tickets.delete({
      where: { id }
    })

    return NextResponse.json({
      success: true,
      message: 'Ticket deleted successfully'
    })
  } catch (error) {
    console.error('Error deleting ticket:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to delete ticket' },
      { status: 500 }
    )
  }
}




