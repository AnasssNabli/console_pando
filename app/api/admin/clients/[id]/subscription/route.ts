import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/staffAuth'

const PLAN_DEFAULTS: Record<string, { comment_dm_limit: number; ai_replies_limit: number; automations_limit: number }> = {
  starter: { comment_dm_limit: 1500, ai_replies_limit: 0, automations_limit: 10 },
  growth: { comment_dm_limit: 5000, ai_replies_limit: 1000, automations_limit: 50 },
  professional: { comment_dm_limit: 30000, ai_replies_limit: 10000, automations_limit: 500 },
}
const MANUAL_SUBSCRIPTION_DAYS = 30

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { error, staff } = await requireAdmin(request)
    if (error) return error

    const { id: userId } = await params
    const body = await request.json()
    const planType = body.plan_type ?? body.planType
    const commentDmLimitInput = body.comment_dm_limit ?? body.commentDmLimit
    const aiRepliesLimitInput = body.ai_replies_limit ?? body.aiRepliesLimit
    const automationsLimitInput = body.automations_limit ?? body.automationsLimit
    const paymentMethod = (body.payment_method ?? body.paymentMethod ?? 'manual') as string
    const paymentAmountInput = body.payment_amount ?? body.paymentAmount

    if (!['manual', 'bank_transfer'].includes(paymentMethod)) {
      return NextResponse.json(
        { error: 'Invalid payment_method. Only manual or bank_transfer is allowed.' },
        { status: 400 }
      )
    }

    if (!planType || !['starter', 'growth', 'professional', 'custom'].includes(planType)) {
      return NextResponse.json(
        { error: 'Invalid plan_type. Must be starter, growth, professional, or custom.' },
        { status: 400 }
      )
    }

    const user = await prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, email: true, plan_type: true, subscription_status: true },
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const defaults = PLAN_DEFAULTS[planType]
    const limits =
      planType === 'custom'
        ? {
            comment_dm_limit: commentDmLimitInput ?? 1500,
            ai_replies_limit: aiRepliesLimitInput ?? 0,
            automations_limit: automationsLimitInput ?? 10,
          }
        : {
            comment_dm_limit: commentDmLimitInput ?? defaults.comment_dm_limit,
            ai_replies_limit: aiRepliesLimitInput ?? defaults.ai_replies_limit,
            automations_limit: automationsLimitInput ?? defaults.automations_limit,
          }

    const now = new Date()
    const periodStart = now
    const periodEnd = new Date(now.getTime() + MANUAL_SUBSCRIPTION_DAYS * 24 * 60 * 60 * 1000)
    const parsedPaymentAmount = Number(paymentAmountInput ?? 0)
    const paymentAmount = Number.isFinite(parsedPaymentAmount) && parsedPaymentAmount > 0 ? parsedPaymentAmount : 0

    const result = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.users.update({
        where: { id: userId },
        data: {
          plan_type: planType,
          subscription_status: 'active',
          cancel_at_period_end: false,
          ...limits,
        },
        select: {
          id: true,
          email: true,
          plan_type: true,
          subscription_status: true,
          comment_dm_limit: true,
          ai_replies_limit: true,
          automations_limit: true,
        },
      })

      await tx.usage_billing_cycles.updateMany({
        where: { user_id: userId, status: 'active' },
        data: {
          status: 'interrupted',
          end_reason: 'manual_subscription_replaced',
          ended_at: now,
          updated_at: now,
        },
      })

      await tx.usage_billing_cycles.create({
        data: {
          user_id: userId,
          stripe_subscription_id: null,
          plan_type: planType,
          cycle_start: periodStart,
          cycle_end: periodEnd,
          status: 'active',
          end_reason: null,
          ended_at: null,
          comment_dm_limit: limits.comment_dm_limit,
          ai_replies_limit: limits.ai_replies_limit,
          automations_limit: limits.automations_limit,
          comment_dm_used: 0,
          ai_replies_used: 0,
          automations_used: 0,
          updated_at: now,
        },
      })

      const paymentRecord = await tx.billing_payments.create({
        data: {
          user_id: userId,
          entry_type: 'manual',
          amount_cents: Math.round(paymentAmount * 100),
          currency: 'usd',
          status: 'paid',
          period_start: periodStart,
          period_end: periodEnd,
          metadata: {
            granted_by_staff_id: staff!.id,
            granted_by_staff_name: staff!.name,
            granted_by_staff_email: staff!.email,
            payment_method: paymentMethod,
            previous_plan: user.plan_type,
            new_plan: planType,
            granted_days: MANUAL_SUBSCRIPTION_DAYS,
          },
        },
      })

      return { updatedUser, paymentRecord }
    })

    const { updatedUser, paymentRecord } = result

    await prisma.activity_logs.create({
      data: {
        staff_id: staff!.id,
        staff_name: staff!.name,
        staff_email: staff!.email,
        action: 'update_subscription',
        resource: 'users',
        resource_id: userId,
        details: {
          user_email: user.email,
          previous_plan: user.plan_type,
          previous_status: user.subscription_status,
          new_plan: planType,
          new_status: 'active',
          limits,
          payment_amount: paymentAmount || null,
          payment_method: paymentMethod,
          period_start: periodStart,
          period_end: periodEnd,
          granted_days: MANUAL_SUBSCRIPTION_DAYS,
          payment_id: paymentRecord?.id || null,
        },
      },
    })

    return NextResponse.json({
      success: true,
      user: updatedUser,
      payment: paymentRecord
        ? {
            id: paymentRecord.id,
            amount_cents: paymentRecord.amount_cents,
            status: paymentRecord.status,
          }
        : null,
      summary: {
        changed_plan: `${user.plan_type} → ${planType}`,
        changed_status: `${user.subscription_status} → active`,
        limits,
        payment_recorded: true,
        period_start: periodStart,
        period_end: periodEnd,
        granted_days: MANUAL_SUBSCRIPTION_DAYS,
      },
    })
  } catch (error) {
    console.error('Error updating subscription:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
