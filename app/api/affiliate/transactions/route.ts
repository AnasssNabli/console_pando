import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'

export async function GET(request: Request) {
  try {
    // Get auth token
    const authHeader = request.headers.get('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    
    // Verify token
    try {
      jwt.verify(token, JWT_SECRET)
    } catch (err) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const status = searchParams.get('status')
    const currency = searchParams.get('currency')

    // Build where clause
    const where: any = {}
    if (status && status !== 'all') {
      where.status = status
    }
    if (currency && currency !== 'all') {
      where.currency = currency.toUpperCase()
    }

    // Calculate skip for pagination
    const skip = (page - 1) * limit

    // Fetch transactions with pagination
    const [rawTransactions, totalCount] = await Promise.all([
      prisma.stripe_transactions.findMany({
        where,
        orderBy: {
          created_at: 'desc'
        },
        skip,
        take: limit,
      }),
      prisma.stripe_transactions.count({ where })
    ])

    // Map to frontend format
    const transactions = rawTransactions.map(t => ({
      id: t.id,
      stripeChargeId: t.stripe_charge_id,
      stripePaymentIntent: t.stripe_payment_intent,
      stripeCustomerId: t.stripe_customer_id,
      stripeInvoiceId: t.stripe_invoice_id,
      stripeBalanceTxId: t.stripe_balance_tx_id,
      userId: t.user_id,
      userEmail: t.user_email,
      userPhone: t.user_phone,
      userCountry: t.user_country,
      amount: t.amount,
      fee: t.fee,
      netAmount: t.net_amount,
      amountRefunded: t.amount_refunded,
      currency: t.currency,
      feeCurrency: t.fee_currency,
      amountUsd: t.amount_usd,
      feeUsd: t.fee_usd,
      netAmountUsd: t.net_amount_usd,
      status: t.status,
      type: t.type,
      description: t.description,
      paymentMethodType: t.payment_method_type,
      receiptUrl: t.receipt_url,
      stripeAccountVersion: t.stripe_account_version,
      metadata: t.metadata,
      customerMetadata: t.customer_metadata,
      rawPayload: t.raw_payload,
      createdAt: t.created_at,
      updatedAt: t.updated_at
    }))

    // Calculate summary stats (only succeeded transactions)
    const [allTransactionsCount, succeededStats, failedCount, cardPayments, linkPayments] = await Promise.all([
      prisma.stripe_transactions.count(),
      prisma.stripe_transactions.aggregate({
        where: { status: 'succeeded' },
        _sum: {
          amount_usd: true,
          fee_usd: true,
          net_amount_usd: true,
        }
      }),
      prisma.stripe_transactions.count({
        where: { status: 'failed' }
      }),
      prisma.stripe_transactions.count({
        where: { 
          status: 'succeeded',
          payment_method_type: 'card'
        }
      }),
      prisma.stripe_transactions.count({
        where: { 
          status: 'succeeded',
          payment_method_type: 'link'
        }
      })
    ])

    // Count unique emails from successful transactions (active clients)
    const succeededTransactions = await prisma.stripe_transactions.findMany({
      where: { status: 'succeeded' },
      select: { user_email: true, raw_payload: true }
    })

    // Extract unique emails (use user_email directly, fallback to rawPayload)
    const emailSet = new Set<string>()
    succeededTransactions.forEach(tx => {
      // Use user_email directly first
      if (tx.user_email) {
        emailSet.add(tx.user_email.toLowerCase())
      } else {
        // Fallback to raw_payload for legacy data
        const payload = tx.raw_payload as any
        const email = payload?.receipt_email || payload?.billing_details?.email
        if (email && typeof email === 'string') {
          emailSet.add(email.toLowerCase())
        }
      }
    })
    const activeClientsCount = emailSet.size

    const stats = {
      totalTransactions: allTransactionsCount,
      totalGross: succeededStats._sum.amount_usd || 0,
      totalFees: succeededStats._sum.fee_usd || 0,
      totalNet: succeededStats._sum.net_amount_usd || 0,
      failedPayments: failedCount,
      cardPayments,
      linkPayments,
      activeClients: activeClientsCount,
    }

    // Get unique statuses and currencies for filters
    const [statuses, currencies] = await Promise.all([
      prisma.stripe_transactions.findMany({
        select: { status: true },
        distinct: ['status'],
      }),
      prisma.stripe_transactions.findMany({
        select: { currency: true },
        distinct: ['currency'],
      }),
    ])

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      transactions,
      stats,
      filters: {
        statuses: statuses.map(s => s.status),
        currencies: currencies.map(c => c.currency),
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasMore: page < totalPages,
      }
    })
  } catch (error) {
    console.error('Error fetching transactions:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
