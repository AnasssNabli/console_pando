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
    const staff = await prisma.staff.findMany({
      where: {
        status: 'active',
        can_be_assigned: true
      },
      select: {
        id: true,
        name: true,
        email: true,
        profile_image: true,
        role: true
      },
      orderBy: {
        name: 'asc'
      }
    })

    return NextResponse.json({
      success: true,
      staff: staff.map(s => ({
        id: s.id,
        name: s.name,
        email: s.email,
        profileImage: s.profile_image,
        role: s.role
      }))
    })
  } catch (error) {
    console.error('Error fetching staff:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch staff' },
      { status: 500 }
    )
  }
}

