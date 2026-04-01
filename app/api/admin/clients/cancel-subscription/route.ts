import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/staffAuth'
import { logActivity, getRequestMetadata } from '@/lib/activityLogger'

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (auth.error) {
    return auth.error
  }

  const staff = auth.staff!

  try {
    const { clientId } = await request.json()

    if (!clientId) {
      return NextResponse.json(
        { success: false, error: 'Invalid client ID' },
        { status: 400 }
      )
    }

    const client = await prisma.users.findUnique({
      where: { id: clientId },
      select: { 
        email: true, 
        plan_type: true,
        subscription_status: true 
      }
    })

    if (!client) {
      return NextResponse.json(
        { success: false, error: 'Client not found' },
        { status: 404 }
      )
    }

    const updatedClient = await prisma.users.update({
      where: { id: clientId },
      data: {
        subscription_status: 'canceled',
        cancel_at_period_end: true
      }
    })

    const { ipAddress, userAgent } = getRequestMetadata(request)
    await logActivity({
      staffId: staff.id,
      staffName: staff.name,
      staffEmail: staff.email,
      action: 'cancel_subscription',
      resource: 'clients',
      resourceId: clientId,
      details: {
        clientEmail: client.email,
        previousPlan: client.plan_type,
        previousStatus: client.subscription_status
      },
      ipAddress,
      userAgent
    })

    return NextResponse.json({
      success: true,
      client: updatedClient,
      message: 'Successfully canceled subscription'
    })
  } catch (error) {
    console.error('Error canceling subscription:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to cancel subscription' },
      { status: 500 }
    )
  }
}
