import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

type BillingPaymentSummary = {
  id: string
  user_id: string
  entry_type: string
  amount_cents: number
  currency: string
  status: string
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  stripe_invoice_id: string | null
  stripe_charge_id: string | null
  stripe_refund_id: string | null
  invoice_pdf: string | null
  hosted_invoice_url: string | null
  period_start: Date | null
  period_end: Date | null
  metadata: any
  created_at: Date
  updated_at: Date
}

function getDateRange(range: string) {
  const now = new Date()
  let gte: Date | undefined
  let lte: Date | undefined

  switch (range) {
    case 'today':
      gte = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
      lte = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
      break
    case 'yesterday':
      gte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0)
      lte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999)
      break
    case 'this_week': {
      const dayOfWeek = now.getDay()
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
      gte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0, 0)
      lte = new Date()
      break
    }
    case 'last_week': {
      const dayOfWeek = now.getDay()
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
      gte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday - 7, 0, 0, 0, 0)
      lte = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0, 0)
      break
    }
    case '7d':
      gte = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      break
    case 'this_month':
      gte = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
      lte = new Date()
      break
    case 'last_month':
      gte = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0)
      lte = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
      break
    case '30d':
      gte = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      break
    case '90d':
      gte = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
      break
    case 'this_year':
      gte = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0)
      lte = new Date()
      break
    case 'all':
      return undefined
    default:
      gte = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      break
  }

  return {
    ...(gte ? { gte } : {}),
    ...(lte ? { lte } : {}),
  }
}

function normalizePaymentMethod(method: string | null | undefined) {
  const value = (method || '').toLowerCase()

  if (!value || value === 'card') return 'stripe'
  if (value === 'bank_transfer') return 'cih_bank'

  return value
}

function normalizePaymentStatus(payment: BillingPaymentSummary) {
  if (payment.entry_type === 'refund') return 'refunded'

  const value = (payment.status || '').toLowerCase()
  if (value === 'paid') return 'succeeded'

  return value || 'unknown'
}

function extractCardDetails(rawPayload: any) {
  const card = rawPayload?.payment_method_details?.card

  return {
    brand: card?.brand || null,
    last4: card?.last4 || null,
    country: card?.country || null,
  }
}

function extractCustomerName(email: string | null | undefined, rawPayload: any, customerMetadata: any) {
  return (
    customerMetadata?.name ||
    rawPayload?.billing_details?.name ||
    rawPayload?.payment_method_details?.card?.name ||
    email?.split('@')[0] ||
    null
  )
}

function getPaymentAmount(payment: BillingPaymentSummary) {
  return Math.abs(payment.amount_cents || 0) / 100
}

function getPaymentFee(payment: BillingPaymentSummary, stripeTx: any) {
  if (typeof stripeTx?.fee_usd === 'number') return Math.abs(stripeTx.fee_usd)
  if (typeof stripeTx?.fee === 'number') return Math.abs(stripeTx.fee)

  const feeCents = payment.metadata?.fee_cents
  if (typeof feeCents === 'number') return Math.abs(feeCents) / 100

  return 0
}

function getPaymentNet(payment: BillingPaymentSummary, stripeTx: any) {
  if (typeof stripeTx?.net_amount_usd === 'number') return Math.abs(stripeTx.net_amount_usd)
  if (typeof stripeTx?.net_amount === 'number') return Math.abs(stripeTx.net_amount)

  const netCents = payment.metadata?.net_cents ?? payment.metadata?.net_received_cents
  if (typeof netCents === 'number') return Math.abs(netCents) / 100

  return Math.max(getPaymentAmount(payment) - getPaymentFee(payment, stripeTx), 0)
}

function getPaymentMethod(payment: BillingPaymentSummary, stripeTx: any) {
  const method =
    payment.metadata?.payment_method ||
    payment.metadata?.payment_method_type ||
    stripeTx?.payment_method_type ||
    (payment.entry_type === 'manual' ? 'manual' : 'stripe')

  return normalizePaymentMethod(method)
}

function getPaymentType(payment: BillingPaymentSummary) {
  return payment.metadata?.type || (payment.entry_type === 'refund' ? 'refund' : 'subscription')
}

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { searchParams } = new URL(request.url)
    const page = Math.max(parseInt(searchParams.get('page') || '1', 10), 1)
    const limit = Math.max(parseInt(searchParams.get('limit') || '20', 10), 1)
    const status = (searchParams.get('status') || 'all').toLowerCase()
    const paymentMethod = searchParams.get('payment_method') || 'all'
    const type = searchParams.get('type') || 'all'
    const country = searchParams.get('country') || 'all'
    const search = (searchParams.get('search') || '').trim()
    const range = searchParams.get('range') || '30d'

    const where: any = {}
    const dateRange = getDateRange(range)

    if (dateRange) {
      where.created_at = dateRange
    }

    if (search) {
      const matchedUsers = await prisma.users.findMany({
        where: {
          email: { contains: search, mode: 'insensitive' },
        },
        select: { id: true },
      })

      const userIds = matchedUsers.map((user) => user.id)
      where.OR = [
        ...(userIds.length > 0 ? [{ user_id: { in: userIds } }] : []),
        { stripe_charge_id: { contains: search, mode: 'insensitive' } },
        { stripe_invoice_id: { contains: search, mode: 'insensitive' } },
        { stripe_customer_id: { contains: search, mode: 'insensitive' } },
        { stripe_subscription_id: { contains: search, mode: 'insensitive' } },
      ]
    }

    const billingPayments = await prisma.billing_payments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        user_id: true,
        entry_type: true,
        amount_cents: true,
        currency: true,
        status: true,
        stripe_customer_id: true,
        stripe_subscription_id: true,
        stripe_invoice_id: true,
        stripe_charge_id: true,
        stripe_refund_id: true,
        invoice_pdf: true,
        hosted_invoice_url: true,
        period_start: true,
        period_end: true,
        metadata: true,
        created_at: true,
        updated_at: true,
      },
    })

    const userIds = [...new Set(billingPayments.map((payment) => payment.user_id).filter(Boolean))]
    const chargeIds = [...new Set(billingPayments.map((payment) => payment.stripe_charge_id).filter(Boolean))]

    const [users, stripeTransactions] = await Promise.all([
      userIds.length > 0
        ? prisma.users.findMany({
            where: { id: { in: userIds } },
            select: {
              id: true,
              email: true,
              country: true,
              country_code: true,
              plan_type: true,
            },
          })
        : Promise.resolve([]),
      chargeIds.length > 0
        ? prisma.stripe_transactions.findMany({
            where: { stripe_charge_id: { in: chargeIds } },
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
        : Promise.resolve([]),
    ])

    const userMap = new Map(users.map((user) => [user.id, user]))
    const stripeTxMap = new Map(stripeTransactions.map((tx) => [tx.stripe_charge_id, tx]))

    const normalizedPayments = billingPayments.map((payment) => {
      const user = userMap.get(payment.user_id)
      const stripeTx = payment.stripe_charge_id ? stripeTxMap.get(payment.stripe_charge_id) : null
      const rawPayload = stripeTx?.raw_payload || {
        invoice_pdf: payment.invoice_pdf,
        hosted_invoice_url: payment.hosted_invoice_url,
        stripe_charge_id: payment.stripe_charge_id,
        stripe_invoice_id: payment.stripe_invoice_id,
        stripe_refund_id: payment.stripe_refund_id,
        period_start: payment.period_start,
        period_end: payment.period_end,
      }
      const cardDetails = extractCardDetails(rawPayload)
      const resolvedPaymentMethod = getPaymentMethod(payment, stripeTx)
      const amount = getPaymentAmount(payment)
      const fee = getPaymentFee(payment, stripeTx)
      const net = getPaymentNet(payment, stripeTx)
      const normalizedStatus = normalizePaymentStatus(payment)
      const paymentType = getPaymentType(payment)

      return {
        id: payment.id,
        customer_name: extractCustomerName(user?.email, rawPayload, stripeTx?.customer_metadata),
        customer_email: user?.email || null,
        customer_country: user?.country || null,
        customer_country_code: user?.country_code?.toUpperCase() || null,
        customer_whatsapp: null,
        amount,
        amount_usd: amount,
        fee,
        fee_usd: fee,
        net_amount: net,
        net_amount_usd: net,
        currency: (payment.currency || 'USD').toUpperCase(),
        payment_method: resolvedPaymentMethod,
        payment_type: resolvedPaymentMethod,
        card_brand: cardDetails.brand,
        card_last4: cardDetails.last4,
        card_country: cardDetails.country,
        status: normalizedStatus,
        type: paymentType,
        description:
          stripeTx?.description ||
          (paymentType === 'refund' ? 'Refund' : payment.entry_type === 'manual' ? 'Manual payment' : 'Subscription payment'),
        organization_id: null,
        client_id: payment.user_id,
        external_id: payment.stripe_charge_id || payment.stripe_invoice_id || payment.id,
        metadata: payment.metadata || null,
        raw_payload: rawPayload,
        created_at: payment.created_at,
        updated_at: payment.updated_at,
      }
    })

    const filteredPayments = normalizedPayments.filter((payment) => {
      if (status !== 'all' && payment.status !== status) return false
      if (paymentMethod !== 'all' && payment.payment_method !== normalizePaymentMethod(paymentMethod)) return false
      if (type !== 'all' && payment.type !== type) return false
      if (
        country !== 'all' &&
        payment.customer_country !== country &&
        payment.customer_country_code !== country.toUpperCase()
      ) {
        return false
      }
      return true
    })

    const totalCount = filteredPayments.length
    const totalPages = Math.max(Math.ceil(totalCount / limit), 1)
    const skip = (page - 1) * limit
    const payments = filteredPayments.slice(skip, skip + limit)

    const byStatus: Record<string, { count: number; amount: number; netAmount: number }> = {}
    const byPaymentMethod: Record<string, { count: number; amount: number; netAmount: number; revenue: number; succeededCount: number }> = {}
    const countryCounts = new Map<string, { code: string | null; count: number }>()

    let totalGross = 0
    let totalFees = 0
    let totalNet = 0
    let totalRevenue = 0
    let totalSucceededCount = 0
    let totalRefunded = 0
    let netProfit = 0

    for (const payment of filteredPayments) {
      const gross = payment.amount_usd
      const fee = payment.fee_usd
      const net = payment.net_amount_usd
      const statusKey = payment.status || 'unknown'
      const methodKey = payment.payment_method || 'unknown'
      const countryName = payment.customer_country || 'Unknown'
      const countryCode = payment.customer_country_code?.toLowerCase() || null
      const isRefund = payment.type === 'refund'

      totalGross += gross
      totalNet += isRefund ? -net : net

      if (!byStatus[statusKey]) {
        byStatus[statusKey] = { count: 0, amount: 0, netAmount: 0 }
      }
      byStatus[statusKey].count += 1
      byStatus[statusKey].amount += gross
      byStatus[statusKey].netAmount += isRefund ? -net : net

      if (!byPaymentMethod[methodKey]) {
        byPaymentMethod[methodKey] = { count: 0, amount: 0, netAmount: 0, revenue: 0, succeededCount: 0 }
      }
      byPaymentMethod[methodKey].count += 1
      byPaymentMethod[methodKey].amount += gross
      byPaymentMethod[methodKey].netAmount += isRefund ? -net : net

      if (statusKey === 'succeeded' && !isRefund) {
        byPaymentMethod[methodKey].revenue += gross
        byPaymentMethod[methodKey].succeededCount += 1
        totalRevenue += gross
        totalFees += fee
        totalSucceededCount += 1
        netProfit += net
      }

      if (isRefund) {
        totalRefunded += gross
        netProfit -= net
      }

      const existingCountry = countryCounts.get(countryName)
      countryCounts.set(countryName, {
        code: countryCode,
        count: (existingCountry?.count || 0) + 1,
      })
    }

    const responseFilters = {
      statuses: [...new Set(normalizedPayments.map((payment) => payment.status).filter(Boolean))].sort(),
      paymentMethods: [...new Set(normalizedPayments.map((payment) => payment.payment_method).filter(Boolean))].sort(),
      types: [...new Set(normalizedPayments.map((payment) => payment.type).filter(Boolean))].sort(),
      countries: Array.from(countryCounts.entries())
        .map(([name, info]) => ({ name, code: info.code, count: info.count }))
        .sort((a, b) => b.count - a.count),
    }

    return NextResponse.json({
      success: true,
      payments,
      stats: {
        totalCount,
        totalGross,
        totalFees,
        totalNet,
        byStatus,
        byPaymentMethod,
        totalRevenue,
        netProfit,
        totalSucceededCount,
        totalRefunded,
      },
      filters: responseFilters,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasMore: page < totalPages,
        showing: {
          from: totalCount === 0 ? 0 : skip + 1,
          to: Math.min(skip + payments.length, totalCount),
        },
      },
    })
  } catch (err) {
    console.error('Payments API error:', err)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
