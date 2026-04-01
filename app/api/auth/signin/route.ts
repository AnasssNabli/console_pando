import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyPassword, generateToken } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password } = body

    // Validation
    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      )
    }

    // Find affiliate
    const affiliate = await prisma.affiliates.findUnique({
      where: { email: email.toLowerCase() }
    })

    if (!affiliate) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }

    // Check if account is active
    if (affiliate.status !== 'active') {
      return NextResponse.json(
        { error: 'Account is inactive or suspended' },
        { status: 403 }
      )
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, affiliate.password)

    if (!isValidPassword) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }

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

    // Return affiliate data without password
    const { password: _, ...affiliateData } = affiliate

    return NextResponse.json({
      success: true,
      affiliate: affiliateData,
      token
    })

  } catch (error) {
    console.error('Signin error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


