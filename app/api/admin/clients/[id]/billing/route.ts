import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { headers } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key'

function verifyAdminToken(token: string): { valid: boolean; payload?: any } {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as any
    if (!['admin', 'owner'].includes(payload.role)) {
      return { valid: false }
    }
    return { valid: true, payload }
  } catch {
    return { valid: false }
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const headersList = await headers()
    const authHeader = headersList.get('authorization')
    
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.split(' ')[1]
    const { valid } = verifyAdminToken(token)
    
    if (!valid) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: clientId } = await params

    const client = await prisma.users.findUnique({
      where: { id: clientId },
      select: { 
        id: true,
        email: true
      }
    })

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 })
    }

    const billingPayments = await prisma.billing_payments.findMany({
      where: {
        user_id: client.id
      },
      orderBy: { created_at: 'desc' },
      take: 50
    })

    const chargeIds = billingPayments
      .map(p => p.stripe_charge_id)
      .filter((id): id is string => !!id)

    const stripeTxMap = new Map<string, any>()
    if (chargeIds.length > 0) {
      const txs = await prisma.stripe_transactions.findMany({
        where: { stripe_charge_id: { in: chargeIds } },
        select: {
          stripe_charge_id: true,
          raw_payload: true,
          customer_metadata: true,
          description: true,
          payment_method_type: true,
          fee_usd: true,
          net_amount_usd: true,
        }
      })
      for (const tx of txs) {
        stripeTxMap.set(tx.stripe_charge_id, tx)
      }
    }

    const paymentsBillingHistory = billingPayments.map((p) => {
      const stripeTx = p.stripe_charge_id ? stripeTxMap.get(p.stripe_charge_id) : null
      let status = p.status || 'unknown'
      if (p.entry_type === 'refund') {
        status = 'refunded'
      } else if (status === 'succeeded' || status === 'paid') {
        status = 'paid'
      }
      
      const planName = stripeTx?.description || p.entry_type || 'Payment'
      const amount = Math.abs(p.amount_cents || 0) / 100

      return {
        id: p.id,
        date: p.created_at,
        amount,
        currency: p.currency || 'usd',
        plan: planName,
        status,
        invoice: p.stripe_invoice_id || `PAY-${p.id.substring(0, 8).toUpperCase()}`,
        receiptUrl: (p.metadata as any)?.receipt_url || null,
        type: p.entry_type,
        source: 'billing_payments',
        paymentMethod: stripeTx?.payment_method_type || 'stripe',
        cardBrand: null,
        cardLast4: null
      }
    })

    const allActivities = await prisma.activity_logs.findMany({
      where: {
        OR: [
          { action: 'create_subscription', resource: 'subscriptions' },
          { action: 'topup_tokens_platform', resource: 'tokens' }
        ]
      },
      orderBy: { created_at: 'desc' },
      take: 200
    })

    const activities = allActivities.filter(activity => {
      const details = activity.details as any || {}
      return details.clientId === clientId
    }).slice(0, 50)

    const activityBillingHistory = activities.map(activity => {
      const details = activity.details as any || {}
      
      let plan = 'N/A'
      let amount = details.paymentAmount || 0
      
      if (activity.action === 'create_subscription') {
        plan = `${details.planType || 'Unknown'} Plan (${details.billingCycle || 'monthly'})`
      } else if (activity.action === 'topup_tokens_platform') {
        plan = `Token Topup - ${details.tokensAdded || 0} tokens`
        amount = details.paymentAmount || 0
      }

      const paymentMethodLabels: Record<string, string> = {
        'staff_access': 'Staff Access',
        'cih_bank': 'CIH Bank',
        'redotpay': 'RedotPay',
        'binance': 'Binance'
      }

      return {
        id: activity.id,
        date: activity.created_at,
        amount: amount,
        currency: 'usd',
        plan: plan,
        status: 'paid',
        invoice: `ACT-${activity.id.substring(0, 8).toUpperCase()}`,
        receiptUrl: null,
        type: activity.action === 'create_subscription' ? 'subscription' : 'topup',
        source: 'console',
        paymentMethod: paymentMethodLabels[details.paymentMethod] || details.paymentMethod || 'Staff Access',
        tokensAdded: details.tokensAdded || null,
        reason: details.reason || null,
        staffName: activity.staff_name
      }
    })

    const allBillingHistory = [...paymentsBillingHistory, ...activityBillingHistory]
      .sort((a, b) => {
        const dateA = new Date(a.date).getTime()
        const dateB = new Date(b.date).getTime()
        return dateB - dateA
      })

    return NextResponse.json({ billingHistory: allBillingHistory })

  } catch (error) {
    console.error('Error fetching billing history:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
