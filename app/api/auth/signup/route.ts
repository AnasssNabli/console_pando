import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword, generateToken } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password, name } = body

    // Validation
    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      )
    }

    // Validate password length
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters' },
        { status: 400 }
      )
    }

    // Check if affiliate already exists
    const existingAffiliate = await prisma.affiliates.findUnique({
      where: { email: email.toLowerCase() }
    })

    if (existingAffiliate) {
      return NextResponse.json(
        { error: 'Email already registered' },
        { status: 409 }
      )
    }

    // Hash password
    const hashedPassword = await hashPassword(password)

    // Create affiliate
    const affiliate = await prisma.affiliates.create({
      data: {
        email: email.toLowerCase(),
        password: hashedPassword,
        name,
        commissionRate: 30.0, // Default 30% commission
        status: 'active'
      },
      select: {
        id: true,
        email: true,
        name: true,
        commissionRate: true,
        status: true,
        createdAt: true
      }
    })

    // Generate JWT token
    const token = generateToken(affiliate.id, affiliate.email)

    // Create session
    await prisma.sessions.create({
      data: {
        token,
        affiliateId: affiliate.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
      }
    })

    return NextResponse.json({
      success: true,
      affiliate,
      token
    }, { status: 201 })

  } catch (error) {
    console.error('Signup error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


