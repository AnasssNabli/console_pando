import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Get all payment methods for affiliate
export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const paymentMethods = await prisma.paymentMethod.findMany({
      where: {
        affiliateId: auth.affiliate.id
      }
    })

    return NextResponse.json({
      success: true,
      paymentMethods
    })
  } catch (error) {
    console.error('Get payment methods error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Save/Update payment method
export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { type, ...data } = body

    if (!type || !['bank', 'paypal', 'usdt'].includes(type)) {
      return NextResponse.json(
        { error: 'Invalid payment method type' },
        { status: 400 }
      )
    }

    // Validate required fields based on type
    if (type === 'bank') {
      if (!data.accountHolder || !data.accountNumber || !data.routingNumber || !data.bankName) {
        return NextResponse.json(
          { error: 'Missing required bank details' },
          { status: 400 }
        )
      }
    } else if (type === 'paypal') {
      if (!data.paypalEmail) {
        return NextResponse.json(
          { error: 'Missing PayPal email' },
          { status: 400 }
        )
      }
    } else if (type === 'usdt') {
      if (!data.usdtAddress || !data.usdtNetwork) {
        return NextResponse.json(
          { error: 'Missing USDT wallet details' },
          { status: 400 }
        )
      }
    }

    // Deactivate all other payment methods first
    await prisma.paymentMethod.updateMany({
      where: {
        affiliateId: auth.affiliate.id,
        type: {
          not: type
        }
      },
      data: {
        isActive: false
      }
    })

    // Upsert payment method (this one will be active)
    const paymentMethod = await prisma.paymentMethod.upsert({
      where: {
        affiliateId_type: {
          affiliateId: auth.affiliate.id,
          type
        }
      },
      update: {
        ...data,
        isActive: true,
        updatedAt: new Date()
      },
      create: {
        affiliateId: auth.affiliate.id,
        type,
        ...data,
        isActive: true
      }
    })

    return NextResponse.json({
      success: true,
      paymentMethod
    })
  } catch (error) {
    console.error('Save payment method error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

