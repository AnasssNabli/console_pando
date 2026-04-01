import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// PUT - Update affiliate profile
export async function PUT(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { name, email } = body

    if (!name || !email) {
      return NextResponse.json(
        { error: 'Name and email are required' },
        { status: 400 }
      )
    }

    // Check if email is already taken by another affiliate
    if (email.toLowerCase() !== auth.affiliate.email.toLowerCase()) {
      const existingAffiliate = await prisma.affiliates.findUnique({
        where: { email: email.toLowerCase() }
      })

      if (existingAffiliate) {
        return NextResponse.json(
          { error: 'Email already in use' },
          { status: 400 }
        )
      }
    }

    // Update affiliate
    const updatedAffiliate = await prisma.affiliates.update({
      where: { id: auth.affiliate.id },
      data: {
        name,
        email: email.toLowerCase()
      }
    })

    return NextResponse.json({
      success: true,
      affiliate: {
        id: updatedAffiliate.id,
        name: updatedAffiliate.name,
        email: updatedAffiliate.email,
        commissionRate: updatedAffiliate.commissionRate,
        status: updatedAffiliate.status,
        createdAt: updatedAffiliate.createdAt
      }
    })
  } catch (error) {
    console.error('Update profile error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


