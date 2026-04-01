import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

export async function PUT(request: NextRequest) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  const staff = auth.staff!

  try {
    const { name, email, profileImage } = await request.json()

    if (!name || !email) {
      return NextResponse.json(
        { success: false, error: 'Name and email are required' },
        { status: 400 }
      )
    }

    // Check if email is already taken by another staff member
    const existingStaff = await prisma.staff.findFirst({
      where: {
        email,
        NOT: {
          id: staff.id
        }
      }
    })

    if (existingStaff) {
      return NextResponse.json(
        { success: false, error: 'Email is already taken' },
        { status: 400 }
      )
    }

    // Build update data - only update profile_image if explicitly provided
    const updateData: any = {
      name,
      email
    }

    // Only update profile_image if it's explicitly set (not undefined)
    // Image upload is handled separately by the upload endpoint
    if (profileImage !== undefined) {
      updateData.profile_image = profileImage || null
    }

    // Update staff profile
    const updatedStaff = await prisma.staff.update({
      where: { id: staff.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        profile_image: true,
        created_at: true
      }
    })
    
    // Map to camelCase for frontend compatibility
    const mappedStaff = {
      ...updatedStaff,
      profileImage: updatedStaff.profile_image,
      createdAt: updatedStaff.created_at
    }

    return NextResponse.json({
      success: true,
      staff: mappedStaff
    })
  } catch (error) {
    console.error('Profile update error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update profile' },
      { status: 500 }
    )
  }
}

