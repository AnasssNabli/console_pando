import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireOwner } from '@/lib/staffAuth'
import bcrypt from 'bcryptjs'

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireOwner(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const { name, email, password, role, status, can_be_assigned, is_stakeholder, stakeholder_pct } = await request.json()
    const { id } = params

    // Validation
    if (!name || !email) {
      return NextResponse.json(
        { success: false, error: 'Name and email are required' },
        { status: 400 }
      )
    }

    // Check if user exists
    const existingStaff = await prisma.staff.findUnique({
      where: { id }
    })

    if (!existingStaff) {
      return NextResponse.json(
        { success: false, error: 'Staff member not found' },
        { status: 404 }
      )
    }

    // Check if email is taken by another user
    if (email !== existingStaff.email) {
      const emailTaken = await prisma.staff.findFirst({
        where: {
          email,
          NOT: { id }
        }
      })

      if (emailTaken) {
        return NextResponse.json(
          { success: false, error: 'Email already exists' },
          { status: 400 }
        )
      }
    }

    // Prepare update data
    const updateData: any = {
      name,
      email,
      role: role || existingStaff.role,
      status: status !== undefined ? status : existingStaff.status,
      can_be_assigned: can_be_assigned !== undefined ? can_be_assigned : existingStaff.can_be_assigned,
      is_stakeholder: is_stakeholder !== undefined ? is_stakeholder : existingStaff.is_stakeholder,
      stakeholder_pct: typeof stakeholder_pct === 'number' ? stakeholder_pct : existingStaff.stakeholder_pct
    }

    // Only update password if provided
    if (password) {
      if (password.length < 8) {
        return NextResponse.json(
          { success: false, error: 'Password must be at least 8 characters' },
          { status: 400 }
        )
      }
      updateData.password = await bcrypt.hash(password, 10)
    }

    // Update staff
    const updatedStaffRaw = await prisma.staff.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        can_be_assigned: true,
        is_stakeholder: true,
        stakeholder_pct: true,
        created_at: true,
        updated_at: true
      }
    })
    
    const updatedStaff = {
      ...updatedStaffRaw,
      createdAt: updatedStaffRaw.created_at,
      updatedAt: updatedStaffRaw.updated_at
    }

    return NextResponse.json({
      success: true,
      user: updatedStaff
    })
  } catch (error) {
    console.error('Error updating staff:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update staff member' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireOwner(request)
  if (auth.error) {
    return auth.error
  }

  const currentStaff = auth.staff!

  try {
    const { id } = params

    // Prevent self-deletion
    if (id === currentStaff.id) {
      return NextResponse.json(
        { success: false, error: 'You cannot delete your own account' },
        { status: 400 }
      )
    }

    // Check if user exists
    const existingStaff = await prisma.staff.findUnique({
      where: { id }
    })

    if (!existingStaff) {
      return NextResponse.json(
        { success: false, error: 'Staff member not found' },
        { status: 404 }
      )
    }

    // Delete staff
    await prisma.staff.delete({
      where: { id }
    })

    return NextResponse.json({
      success: true,
      message: 'Staff member deleted successfully'
    })
  } catch (error) {
    console.error('Error deleting staff:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to delete staff member' },
      { status: 500 }
    )
  }
}

