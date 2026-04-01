import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-12-18.acacia',
})

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { id } = await params

    const payment = await prisma.billing_payments.findUnique({
      where: { id },
    })

    if (!payment) {
      return NextResponse.json(
        { success: false, error: 'Payment not found' },
        { status: 404 }
      )
    }

    const [client, stripeTx] = await Promise.all([
      prisma.users.findUnique({
        where: { id: payment.user_id },
        select: {
          id: true,
          email: true,
          country: true,
          country_code: true,
        },
      }),
      payment.stripe_charge_id
        ? prisma.stripe_transactions.findUnique({
            where: { stripe_charge_id: payment.stripe_charge_id },
            select: {
              stripe_charge_id: true,
              payment_method_type: true,
              fee: true,
              fee_usd: true,
              net_amount: true,
              net_amount_usd: true,
              raw_payload: true,
              customer_metadata: true,
              description: true,
            },
          })
        : Promise.resolve(null),
    ])

    // Try to get card issuer/bank from Stripe
    let cardIssuer: string | null = null
    const rawPayload =
      (stripeTx?.raw_payload as Record<string, unknown> | null) ||
      {
        invoice_pdf: payment.invoice_pdf,
        hosted_invoice_url: payment.hosted_invoice_url,
        stripe_charge_id: payment.stripe_charge_id,
        stripe_invoice_id: payment.stripe_invoice_id,
        stripe_refund_id: payment.stripe_refund_id,
        period_start: payment.period_start,
        period_end: payment.period_end,
      }
    const normalizedMethod = ((payment.metadata as any)?.payment_method ||
      (payment.metadata as any)?.payment_method_type ||
      stripeTx?.payment_method_type ||
      'stripe') as string
    const paymentMethod =
      normalizedMethod === 'card' || !normalizedMethod
        ? 'stripe'
        : normalizedMethod === 'bank_transfer'
          ? 'cih_bank'
          : normalizedMethod
    const amount = Math.abs(payment.amount_cents || 0) / 100
    const fee =
      typeof stripeTx?.fee_usd === 'number'
        ? Math.abs(stripeTx.fee_usd)
        : typeof (payment.metadata as any)?.fee_cents === 'number'
          ? Math.abs((payment.metadata as any).fee_cents) / 100
          : 0
    const net =
      typeof stripeTx?.net_amount_usd === 'number'
        ? Math.abs(stripeTx.net_amount_usd)
        : typeof (payment.metadata as any)?.net_cents === 'number'
          ? Math.abs((payment.metadata as any).net_cents) / 100
          : typeof (payment.metadata as any)?.net_received_cents === 'number'
            ? Math.abs((payment.metadata as any).net_received_cents) / 100
            : Math.max(amount - fee, 0)
    const normalizedStatus =
      payment.entry_type === 'refund'
        ? 'refunded'
        : payment.status === 'paid'
          ? 'succeeded'
          : payment.status
    
    if (rawPayload && paymentMethod === 'stripe') {
      const paymentMethodId = rawPayload.payment_method as string | undefined
      
      if (paymentMethodId && paymentMethodId.startsWith('pm_')) {
        try {
          // Fetch payment method with card details
          const pm = await stripe.paymentMethods.retrieve(paymentMethodId)
          if (pm.card) {
            // Try to get issuer from networks or display_brand
            cardIssuer = pm.card.display_brand || null
            
            // The issuer bank name might be in the IIN details (if available)
            // Note: This requires Stripe Radar or Issuing to get full bank name
          }
        } catch {
          // Payment method might not exist or be deleted
        }
      }
    }

    return NextResponse.json({
      success: true,
      payment: {
        id: payment.id,
        customer_name:
          ((stripeTx?.customer_metadata as any)?.name || client?.email?.split('@')[0] || null),
        customer_email: client?.email || null,
        customer_country: client?.country || null,
        customer_country_code: client?.country_code || null,
        amount,
        amount_usd: amount,
        fee,
        fee_usd: fee,
        net_amount: net,
        net_amount_usd: net,
        currency: payment.currency.toUpperCase(),
        payment_method: paymentMethod,
        payment_type: paymentMethod,
        card_brand: (rawPayload as any)?.payment_method_details?.card?.brand || null,
        card_last4: (rawPayload as any)?.payment_method_details?.card?.last4 || null,
        status: normalizedStatus,
        type: (payment.metadata as any)?.type || (payment.entry_type === 'refund' ? 'refund' : 'subscription'),
        description:
          stripeTx?.description ||
          (payment.entry_type === 'refund' ? 'Refund' : payment.entry_type === 'manual' ? 'Manual payment' : 'Subscription payment'),
        organization_id: null,
        client_id: payment.user_id,
        external_id: payment.stripe_charge_id || payment.stripe_invoice_id || payment.id,
        metadata: payment.metadata,
        raw_payload: rawPayload,
        created_at: payment.created_at,
        updated_at: payment.updated_at,
        organization: null,
        client: client
          ? {
              ...client,
              name: null,
              whatsapp: null,
            }
          : null,
        cardIssuer,
      },
    })
  } catch (err) {
    console.error('Payment detail API error:', err)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

