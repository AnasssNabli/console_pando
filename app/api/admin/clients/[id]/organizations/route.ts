import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { id } = await params

    const client = await prisma.users.findFirst({
      where: {
        OR: [
          { id: id },
          { email: id }
        ]
      },
      select: {
        id: true,
        email: true,
        country: true,
        country_code: true,
        role: true,
        created_at: true,
      }
    })

    if (!client) {
      return NextResponse.json(
        { success: false, message: 'Client not found' },
        { status: 404 }
      )
    }

    const user = {
      id: client.id,
      email: client.email,
      username: client.email.split('@')[0],
      role: client.role || 'user',
      country: client.country || client.country_code || undefined,
      email_verified: true,
      createdAt: client.created_at.toISOString(),
    }

    return NextResponse.json({
      success: true,
      data: {
        user,
        client: {
          id: client.id,
          email: client.email,
          name: client.email.split('@')[0]
        },
        organizations: []
      }
    })
  } catch (error) {
    console.error('Error fetching client organizations:', error)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}
