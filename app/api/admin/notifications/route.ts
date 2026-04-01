import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff, requireAdmin } from '@/lib/staffAuth'

export const dynamic = 'force-dynamic'

// GET - List all notifications
export async function GET(request: NextRequest) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { searchParams } = new URL(request.url)
    const activeOnly = searchParams.get('active') === 'true'

    const notifications = await prisma.notifications.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      orderBy: { createdAt: 'desc' }
    })

    return NextResponse.json({
      success: true,
      notifications
    })
  } catch (error) {
    console.error('Error fetching notifications:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch notifications' },
      { status: 500 }
    )
  }
}

// POST - Create a new notification
export async function POST(request: NextRequest) {
  try {
    const { error } = await requireAdmin(request)
    if (error) return error

    const body = await request.json()
    const { type, title, message, icon, isActive } = body

    if (!title || !message) {
      return NextResponse.json(
        { success: false, error: 'Title and message are required' },
        { status: 400 }
      )
    }

    const notification = await prisma.notifications.create({
      data: {
        type: type || 'info',
        title,
        message,
        icon: icon || null,
        isActive: isActive !== undefined ? isActive : true
      }
    })

    return NextResponse.json({
      success: true,
      notification
    })
  } catch (error) {
    console.error('Error creating notification:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to create notification' },
      { status: 500 }
    )
  }
}

