import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

export async function GET(request: Request) {
  try {
    const { error, staff } = await requireStaff(request)
    if (error) {
      console.error('Staff auth error:', error)
      return error
    }
    
    console.log('Admin transactions request from staff:', staff?.email)

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const statusFilter = searchParams.get('status')
    const currencyFilter = searchParams.get('currency')
    const dateRange = searchParams.get('range') || '30d'
    const customStartDate = searchParams.get('startDate')
    const customEndDate = searchParams.get('endDate')
    const skip = (page - 1) * limit

    // Calculate date filter based on range
    const now = new Date()
    let dateFrom: Date | null = null
    let dateTo: Date | null = null
    
    switch (dateRange) {
      case 'today':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        break
      case 'yesterday':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        break
      case '24h':
        dateFrom = new Date(now.getTime() - 24 * 60 * 60 * 1000)
        break
      case 'this_week':
        const dayOfWeek = now.getDay()
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday)
        break
      case 'last_week':
        const lastWeekDay = now.getDay()
        const diffToLastMonday = (lastWeekDay === 0 ? 6 : lastWeekDay - 1) + 7
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToLastMonday)
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (lastWeekDay === 0 ? 6 : lastWeekDay - 1))
        break
      case '7d':
        dateFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
        break
      case '30d':
        dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
        break
      case 'custom':
        if (customStartDate) {
          dateFrom = new Date(customStartDate)
        }
        if (customEndDate) {
          // Set to end of day for the end date
          dateTo = new Date(customEndDate)
          dateTo.setHours(23, 59, 59, 999)
        }
        break
      case 'all':
        dateFrom = null
        break
      default:
        dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    }

    // Build where clause
    const where: any = {}
    if (dateFrom || dateTo) {
      where.created_at = {}
      if (dateFrom) where.created_at.gte = dateFrom
      if (dateTo) where.created_at.lte = dateTo
    }
    if (statusFilter && statusFilter !== 'all') {
      // Special handling for refunds: they have type='refund', not status='refunded'
      if (statusFilter === 'refunded') {
        where.type = 'refund'
      } else {
        // For other statuses, show only charges (not refunds) with that status
        where.status = statusFilter
        where.type = { not: 'refund' }
      }
    }
    // When statusFilter is 'all', include both charges and refunds (no type filter)
    if (currencyFilter && currencyFilter !== 'all') {
      where.currency = currencyFilter
    }

    // Fetch ALL transactions for the period to properly deduplicate and count
    const allTransactions = await prisma.stripe_transactions.findMany({
      where,
      orderBy: { created_at: 'desc' }
    })

    // Deduplicate by multiple criteria (same payment can trigger multiple webhook events)
    // IMPORTANT: Refunds should NEVER be deduplicated - they are separate transactions
    const seenKeys = new Set<string>()
    const deduplicatedTransactions = allTransactions.filter(t => {
      // Always include refunds - they are separate transactions and should never be deduplicated
      if (t.type === 'refund') {
        return true
      }
      
      // Get email directly from user_email field or fallback to metadata/raw_payload
      const meta = t.metadata as Record<string, any> | null
      const rawPayload = t.raw_payload as Record<string, any> | null
      const eventData = rawPayload?.data?.object || rawPayload
      
      const email = (t.user_email || 
                    meta?.userEmail || 
                    eventData?.billing_details?.email || 
                    eventData?.receipt_email || 
                    '').toLowerCase()
      
      // Get timestamp rounded to minute for matching
      const timestamp = t.created_at ? Math.floor(t.created_at.getTime() / 60000) : 0
      
      // Create composite key: type + email + amount + timestamp (minute)
      // Include type to differentiate charges from refunds
      const compositeKey = `${t.type || 'charge'}|${email}|${t.amount || 0}|${timestamp}`
      
      // Also check payment_intent as backup (but only for charges, not refunds)
      const paymentIntentKey = t.stripe_payment_intent ? `${t.type || 'charge'}|${t.stripe_payment_intent}` : ''
      
      if (seenKeys.has(compositeKey) || (paymentIntentKey && seenKeys.has(paymentIntentKey))) {
        return false // Skip duplicate
      }
      
      seenKeys.add(compositeKey)
      if (paymentIntentKey) seenKeys.add(paymentIntentKey)
      return true
    })

    // Apply pagination to deduplicated results
    const rawTransactions = deduplicatedTransactions.slice(skip, skip + limit)
    const totalCount = deduplicatedTransactions.length

    // Fetch clients by email for lookup
    const emailMap = new Map<string, any>()
    const transactionEmails = new Set<string>()
    rawTransactions.forEach(t => {
      const meta = t.metadata as Record<string, any> | null
      const rawPayload = t.raw_payload as Record<string, any> | null
      const eventData = rawPayload?.data?.object || rawPayload
      const email = (t.user_email ||
                    meta?.userEmail || 
                    meta?.user_email || 
                    eventData?.billing_details?.email ||
                    eventData?.receipt_email ||
                    eventData?.customer_email ||
                    '').toLowerCase()
      if (email) {
        transactionEmails.add(email)
      }
    })

    if (transactionEmails.size > 0) {
      const clientsByEmail = await prisma.users.findMany({
        where: {
          email: { in: Array.from(transactionEmails) }
        },
        include: { affiliate: true }
      })
      clientsByEmail.forEach(client => {
        emailMap.set(client.email.toLowerCase(), client)
      })
    }

    // Map to frontend format with null safety
    const transactions = rawTransactions.map(t => {
      const meta = t.metadata as Record<string, any> | null
      const rawPayload = t.raw_payload as Record<string, any> | null
      const eventData = rawPayload?.data?.object || rawPayload

      // Use user_email directly, fallback to metadata/raw_payload for legacy data
      const transactionEmail = (t.user_email ||
                           meta?.userEmail || 
                           meta?.user_email || 
                           eventData?.billing_details?.email ||
                           eventData?.receipt_email ||
                           eventData?.customer_email ||
                           '').toLowerCase()

      let client = transactionEmail ? emailMap.get(transactionEmail) : null
      const affiliate = (client as any)?.affiliate

      // Prioritize client email from organization, then fall back to transaction user_email
      // First level: client email (if exists and not empty)
      // Second level: transaction user_email (if client email not found)
      let customerEmail: string | null = null
      
      if (client?.email && typeof client.email === 'string' && client.email.trim() !== '') {
        customerEmail = client.email
      } else if (t.user_email && typeof t.user_email === 'string' && t.user_email.trim() !== '') {
        customerEmail = t.user_email
      }
      const customerName = meta?.userName ||
                          meta?.user_name ||
                          eventData?.billing_details?.name ||
                          (transactionEmail ? transactionEmail.split('@')[0] : '')

      // Use user_country directly, fallback to client country
      const country = t.user_country || client?.country || null

      return {
        id: t.id,
        stripeChargeId: t.stripe_charge_id || '',
        stripePaymentIntent: t.stripe_payment_intent || '',
        stripeCustomerId: t.stripe_customer_id || '',
        stripeInvoiceId: t.stripe_invoice_id || null,
        stripeBalanceTxId: t.stripe_balance_tx_id || null,
        userId: t.user_id || null,
        userEmail: t.user_email || null,
        userPhone: t.user_phone || null,
        userCountry: t.user_country || null,
        countryCode: t.country_code || null,
        amount: t.amount || 0,
        fee: t.fee || 0,
        netAmount: t.net_amount || 0,
        amountRefunded: t.amount_refunded || 0,
        currency: t.currency || 'USD',
        feeCurrency: t.fee_currency || 'USD',
        amountUsd: t.amount_usd || 0,
        feeUsd: t.fee_usd || 0,
        netAmountUsd: t.net_amount_usd || 0,
        status: t.status || 'unknown',
        type: t.type || '',
        description: t.description || '',
        paymentMethodType: t.payment_method_type || '',
        receiptUrl: t.receipt_url || '',
        stripeAccountVersion: t.stripe_account_version || '',
        metadata: t.metadata || {},
        customerMetadata: t.customer_metadata || {},
        rawPayload: t.raw_payload || {},
        createdAt: t.created_at ? t.created_at.toISOString() : new Date().toISOString(),
        updatedAt: t.updated_at ? t.updated_at.toISOString() : new Date().toISOString(),
        // Customer info from clients table (prioritized when client is found via organization)
        clientId: client?.id || null,
        customerEmail: customerEmail, // Will be client email or t.user_email or null
        customerName,
        clientWhatsapp: null,
        clientCountry: country,
        clientCountryCode: client?.country_code || null,
        currentPlan: client?.plan_type || null,
        planStatus: client?.subscription_status || null,
        // Affiliate info
        affiliateId: affiliate?.id || null,
        affiliateName: affiliate?.name || null,
        affiliateEmail: affiliate?.email || null
      }
    })

    // Calculate stats from deduplicated transactions (consistent with totalCount)
    const succeededDeduplicated = deduplicatedTransactions.filter(t => t.status === 'succeeded')
    const failedDeduplicated = deduplicatedTransactions.filter(t => t.status !== 'succeeded')
    
    // Calculate summary stats from deduplicated succeeded transactions
    const totalGross = succeededDeduplicated.reduce((sum, t) => sum + (t.amount_usd || 0), 0)
    const totalFees = succeededDeduplicated.reduce((sum, t) => sum + (t.fee_usd || 0), 0)
    const totalNet = succeededDeduplicated.reduce((sum, t) => sum + (t.net_amount_usd || 0), 0)
    
    // Count payment methods from deduplicated succeeded transactions
    const cardPayments = succeededDeduplicated.filter(t => t.payment_method_type === 'card').length
    
    // Count refunds by type (refunds have type: 'refund', not status: 'refunded')
    // Use allTransactions (before deduplication) to include all refunds in the date range
    const refunds = allTransactions.filter(t => t.type === 'refund')
    const totalRefund = refunds.length
    const totalRefundAmount = refunds.reduce((sum, t) => sum + (t.amount_usd || 0), 0)
    
    const failedPayments = failedDeduplicated.length

    // Get active clients count (unique emails from deduplicated succeeded transactions)
    const uniqueEmails = new Set()
    succeededDeduplicated.forEach((transaction) => {
      // Use user_email directly, fallback to raw_payload for legacy data
      if (transaction.user_email) {
        uniqueEmails.add(transaction.user_email.toLowerCase())
      } else {
        try {
          const payload = typeof transaction.raw_payload === 'string' 
            ? JSON.parse(transaction.raw_payload) 
            : transaction.raw_payload
          const email = payload?.billing_details?.email || payload?.receipt_email
          if (email) {
            uniqueEmails.add(email.toLowerCase())
          }
        } catch (e) {
          // Ignore parse errors
        }
      }
    })

    // Get unique statuses and currencies for filters
    const [uniqueStatuses, uniqueCurrencies, rawTransactionCount] = await Promise.all([
      prisma.stripe_transactions.findMany({
        distinct: ['status'],
        select: { status: true }
      }),
      prisma.stripe_transactions.findMany({
        distinct: ['currency'],
        select: { currency: true }
      }),
      // Get raw count (before deduplication) for the current date range
      prisma.stripe_transactions.count({ where })
    ])

    return NextResponse.json({
      success: true,
      transactions,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasMore: page < Math.ceil(totalCount / limit)
      },
      stats: {
        totalTransactions: totalCount,
        rawTransactionCount, // Raw webhook events count before deduplication
        totalGross,
        totalFees,
        totalNet,
        cardPayments,
        totalRefund,
        totalRefundAmount,
        failedPayments,
        activeClients: uniqueEmails.size
      },
      filters: {
        statuses: uniqueStatuses.map(s => s.status),
        currencies: uniqueCurrencies.map(c => c.currency)
      }
    })
  } catch (error: any) {
    console.error('Error fetching transactions:', error)
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    })
    return NextResponse.json(
      { 
        success: false,
        error: 'Internal server error',
        details: error.message 
      },
      { status: 500 }
    )
  }
}
