import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'

export async function POST(request: Request) {
  try {
    // Check if any staff exists
    const existingStaff = await prisma.staff.count()
    
    if (existingStaff > 0) {
      return NextResponse.json(
        { success: false, error: 'Staff accounts already exist. This endpoint is only for initial setup.' },
        { status: 403 }
      )
    }

    const { email, name, password, role = 'admin' } = await request.json()

    if (!email || !name || !password) {
      return NextResponse.json(
        { success: false, error: 'Email, name, and password are required' },
        { status: 400 }
      )
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create staff
    const staff = await prisma.staff.create({
      data: {
        email: email.toLowerCase(),
        name,
        password: hashedPassword,
        role,
        status: 'active'
      }
    })

    return NextResponse.json({
      success: true,
      message: 'First staff account created successfully',
      staff: {
        id: staff.id,
        email: staff.email,
        name: staff.name,
        role: staff.role
      }
    })
  } catch (error) {
    console.error('Setup staff error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}


