import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Get withdrawal history
export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const withdrawals = await prisma.withdrawalRequest.findMany({
      where: {
        affiliateId: auth.affiliate.id
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json({
      success: true,
      withdrawals
    })
  } catch (error) {
    console.error('Get withdrawals error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create withdrawal request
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
    const { amount, method } = body

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: 'Invalid amount' },
        { status: 400 }
      )
    }

    if (!method || !['bank', 'paypal', 'usdt'].includes(method)) {
      return NextResponse.json(
        { error: 'Invalid payment method' },
        { status: 400 }
      )
    }

    // Check minimum withdrawal amount
    const minAmount = 50.00
    if (amount < minAmount) {
      return NextResponse.json(
        { error: `Minimum withdrawal amount is $${minAmount}` },
        { status: 400 }
      )
    }

    // Check if payment method is configured
    const paymentMethod = await prisma.paymentMethod.findUnique({
      where: {
        affiliateId_type: {
          affiliateId: auth.affiliate.id,
          type: method
        }
      }
    })

    if (!paymentMethod || !paymentMethod.isActive) {
      return NextResponse.json(
        { error: 'Payment method not configured' },
        { status: 400 }
      )
    }

    // Get total commission
    const stats = await prisma.conversions.aggregate({
      where: {
        affiliateId: auth.affiliate.id
      },
      _sum: {
        commission: true
      }
    })

    const availableBalance = stats._sum.commission || 0

    // Get total withdrawn
    const withdrawnStats = await prisma.withdrawalRequest.aggregate({
      where: {
        affiliateId: auth.affiliate.id,
        status: {
          in: ['completed', 'processing']
        }
      },
      _sum: {
        amount: true
      }
    })

    const totalWithdrawn = withdrawnStats._sum.amount || 0
    const actualAvailable = availableBalance - totalWithdrawn

    if (amount > actualAvailable) {
      return NextResponse.json(
        { error: `Insufficient balance. Available: $${actualAvailable.toFixed(2)}` },
        { status: 400 }
      )
    }

    // Create withdrawal request
    const withdrawal = await prisma.withdrawalRequest.create({
      data: {
        affiliateId: auth.affiliate.id,
        amount,
        method,
        status: 'pending',
        transactionId: `WD-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`
      }
    })

    return NextResponse.json({
      success: true,
      withdrawal
    })
  } catch (error) {
    console.error('Create withdrawal error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}


