import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'

const PLATFORM_API_BASE = process.env.PLATFORM_API_URL || 'https://api.qunvert.com'
const ADMIN_KEY = process.env.ADMIN_KEY
const STANDARD_PLAN_TYPES = new Set(['starter', 'advanced', 'professional', 'enterprise'])
const ALLOWED_BILLING_CYCLES = new Set(['monthly', 'yearly'])

const readFirstString = (...values: unknown[]): string | null => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim()
    }
  }
  return null
}

const readFirstPositiveNumber = (...values: unknown[]): number | null => {
  for (const value of values) {
    if (value === null || value === undefined) continue
    const parsed = typeof value === 'number' ? value : Number(value)
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed
    }
  }
  return null
}

const toObject = (value: unknown): Record<string, any> => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, any>
  }
  return {}
}

const validateTransactionMetadataForApproval = (transaction: any) => {
  const metadata = toObject(transaction?.metadata)
  const planDetails = toObject(metadata.planDetails)
  const metadataCustomPlan = toObject(metadata.customPlan)
  const planDetailsCustomPlan = toObject(planDetails.customPlan)
  const metadataPlanConfig = toObject(metadata.planConfig)
  const metadataSubscriptionConfig = toObject(metadata.subscriptionConfig)

  const rawPlanType = readFirstString(
    planDetails.planType,
    metadata.planType,
    metadata.planName
  )
  const rawBillingCycle = readFirstString(
    planDetails.billingCycle,
    metadata.billingCycle
  )

  const planType = rawPlanType?.toLowerCase() || null
  const billingCycle = rawBillingCycle?.toLowerCase() || null

  const missing: string[] = []

  if (!transaction?.subscription?.organizationId) {
    missing.push('transaction.subscription.organizationId')
  }
  if (!planType) {
    missing.push('metadata.planDetails.planType')
  }
  if (!billingCycle) {
    missing.push('metadata.planDetails.billingCycle')
  }

  if (missing.length > 0) {
    return {
      ok: false,
      message: `Missing required data for automatic approval: ${missing.join(', ')}`,
    }
  }

  if (!ALLOWED_BILLING_CYCLES.has(billingCycle!)) {
    return {
      ok: false,
      message: `Unsupported billing cycle "${rawBillingCycle}". Expected monthly or yearly.`,
    }
  }

  if (!STANDARD_PLAN_TYPES.has(planType!) && planType !== 'custom') {
    return {
      ok: false,
      message: `Unsupported plan type "${rawPlanType}". Expected starter, advanced, professional, enterprise, or custom.`,
    }
  }

  if (planType === 'custom') {
    const customValues = {
      whatsappProfiles: readFirstPositiveNumber(
        planDetails.whatsappProfiles,
        metadata.whatsappProfiles,
        planDetailsCustomPlan.whatsappProfiles,
        metadataCustomPlan.whatsappProfiles,
        metadataPlanConfig.whatsappProfiles,
        metadataSubscriptionConfig.whatsappProfiles
      ),
      teamMembers: readFirstPositiveNumber(
        planDetails.teamMembers,
        metadata.teamMembers,
        planDetailsCustomPlan.teamMembers,
        metadataCustomPlan.teamMembers,
        metadataPlanConfig.teamMembers,
        metadataSubscriptionConfig.teamMembers
      ),
      campaignMessages: readFirstPositiveNumber(
        planDetails.campaignMessages,
        metadata.campaignMessages,
        planDetailsCustomPlan.campaignMessages,
        metadataCustomPlan.campaignMessages,
        metadataPlanConfig.campaignMessages,
        metadataSubscriptionConfig.campaignMessages
      ),
      orderConfirmations: readFirstPositiveNumber(
        planDetails.orderConfirmations,
        metadata.orderConfirmations,
        planDetailsCustomPlan.orderConfirmations,
        metadataCustomPlan.orderConfirmations,
        metadataPlanConfig.orderConfirmations,
        metadataSubscriptionConfig.orderConfirmations
      ),
    }

    const missingCustomFields = Object.entries(customValues)
      .filter(([, value]) => value === null)
      .map(([key]) => key)

    const customPlanPrice = readFirstPositiveNumber(
      planDetails.priceUsd,
      planDetails.price,
      metadata.priceUsd,
      metadata.price,
      metadata.planPrice,
      metadata.planAmount,
      transaction?.amount
    )

    if (!customPlanPrice) {
      missingCustomFields.push('custom plan price / amount')
    }

    if (missingCustomFields.length > 0) {
      return {
        ok: false,
        message: `Custom plan metadata is incomplete. Missing: ${missingCustomFields.join(', ')}. Please review and fix payment metadata before approving.`,
      }
    }
  }

  return { ok: true, planType, billingCycle }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error, staff } = await requireStaff(request)
    if (error) return error

    if (!ADMIN_KEY) {
      return NextResponse.json(
        { success: false, message: 'Admin API key is not configured' },
        { status: 500 }
      )
    }

    let body: any = {}
    try {
      body = await request.json()
    } catch {
      // Body is optional for approve
    }

    // Preflight metadata validation before approving
    let detailResponse: Response
    try {
      detailResponse = await fetch(
        `${PLATFORM_API_BASE}/api/admin/payments/${params.id}`,
        { headers: { 'x-admin-api': ADMIN_KEY } }
      )
    } catch (fetchError: any) {
      console.error('Error connecting to platform API (details):', fetchError)
      return NextResponse.json(
        { success: false, message: 'Failed to connect to platform API while validating payment details' },
        { status: 503 }
      )
    }

    let detailData: any
    try {
      detailData = await detailResponse.json()
    } catch {
      return NextResponse.json(
        { success: false, message: 'Invalid payment details response from platform API' },
        { status: 502 }
      )
    }

    if (!detailResponse.ok) {
      return NextResponse.json(
        { success: false, message: detailData.message || 'Failed to fetch payment details before approval' },
        { status: detailResponse.status }
      )
    }

    const transaction = detailData?.data?.transaction
    if (!transaction) {
      return NextResponse.json(
        { success: false, message: 'Payment details are incomplete: transaction payload is missing' },
        { status: 502 }
      )
    }

    if (transaction.status !== 'pending') {
      return NextResponse.json(
        { success: false, message: `Cannot approve payment with status "${transaction.status}". Only pending payments can be approved.` },
        { status: 400 }
      )
    }

    const metadataValidation = validateTransactionMetadataForApproval(transaction)
    if (!metadataValidation.ok) {
      return NextResponse.json(
        { success: false, message: metadataValidation.message },
        { status: 400 }
      )
    }

    // Include staff info in notes
    const adminNotes = body.adminNotes
      ? `${body.adminNotes} (by ${staff?.name || staff?.email})`
      : `Approved by ${staff?.name || staff?.email}`

    let response: Response
    try {
      response = await fetch(
        `${PLATFORM_API_BASE}/api/admin/payments/${params.id}/approve`,
        {
          method: 'POST',
          headers: {
            'x-admin-api': ADMIN_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ adminNotes }),
        }
      )
    } catch (fetchError: any) {
      console.error('Error connecting to platform API:', fetchError)
      return NextResponse.json(
        { success: false, message: 'Failed to connect to platform API' },
        { status: 503 }
      )
    }

    let data: any
    try {
      data = await response.json()
    } catch {
      return NextResponse.json(
        { success: false, message: 'Invalid response from platform API' },
        { status: 502 }
      )
    }

    if (!response.ok) {
      return NextResponse.json(
        { success: false, message: data.message || 'Failed to approve payment' },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (err) {
    console.error('Manual payment approve error:', err)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}
