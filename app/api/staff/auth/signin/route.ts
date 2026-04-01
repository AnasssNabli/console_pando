import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { createStaffToken } from '@/lib/staffAuth'

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json()

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required' },
        { status: 400 }
      )
    }

    // Find staff member
    const staff = await prisma.staff.findUnique({
      where: { email: email.toLowerCase() }
    })

    if (!staff) {
      return NextResponse.json(
        { success: false, error: 'Invalid credentials' },
        { status: 401 }
      )
    }

    // Check if account is active
    if (staff.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Account is suspended' },
        { status: 403 }
      )
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, staff.password)
    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: 'Invalid credentials' },
        { status: 401 }
      )
    }

    // Update last login
    await prisma.staff.update({
      where: { id: staff.id },
      data: { last_login_at: new Date() }
    })

    // Create JWT token
    const token = createStaffToken({
      id: staff.id,
      email: staff.email,
      role: staff.role
    })

    return NextResponse.json({
      success: true,
      token,
      staff: {
        id: staff.id,
        email: staff.email,
        name: staff.name,
        role: staff.role
      }
    })
  } catch (error) {
    console.error('Staff signin error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

