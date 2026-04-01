import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'
import prisma from '@/lib/prisma'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { id: clientId } = await params

    // Fetch payment-related activities for this client
    const activities = await prisma.activity_logs.findMany({
      where: {
        OR: [
          {
            action: 'create_subscription',
            resource: 'subscriptions',
            details: {
              path: ['clientId'],
              equals: clientId
            }
          },
          {
            action: 'topup_tokens_platform',
            resource: 'tokens',
            details: {
              path: ['clientId'],
              equals: clientId
            }
          }
        ]
      },
      orderBy: {
        created_at: 'desc'
      },
      take: 50
    })

    // Format payment history
    const paymentHistory = activities.map(activity => {
      const details = activity.details as any || {}
      return {
        id: activity.id,
        action: activity.action,
        paymentMethod: details.paymentMethod || 'staff_access',
        paymentAmount: details.paymentAmount || null,
        planType: details.planType || null,
        billingCycle: details.billingCycle || null,
        tokensAdded: details.tokensAdded || null,
        reason: details.reason || null,
        staffName: activity.staff_name,
        staffEmail: activity.staff_email,
        createdAt: activity.created_at.toISOString()
      }
    })

    return NextResponse.json({ success: true, paymentHistory })
  } catch (error) {
    console.error('Error fetching payment history:', error)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}



