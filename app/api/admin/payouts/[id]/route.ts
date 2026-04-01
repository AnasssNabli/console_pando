import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/staffAuth'
import { logActivity } from '@/lib/activityLogger'

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdmin(request)
  if (auth.error) {
    return auth.error
  }

  const staff = auth.staff!

  try {
    const { status } = await request.json()
    const { id } = params

    // Validate status
    const validStatuses = ['pending', 'paid', 'in_transit', 'failed']
    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Invalid status. Must be one of: pending, paid, in_transit, failed' },
        { status: 400 }
      )
    }

    // Check if payout exists
    const existingPayout = await prisma.stripe_payouts.findUnique({
      where: { id },
      include: { affiliates: { select: { name: true, email: true } } }
    })

    if (!existingPayout) {
      return NextResponse.json(
        { success: false, error: 'Payout not found' },
        { status: 404 }
      )
    }

    // Update payout status
    const updatedPayout = await prisma.stripe_payouts.update({
      where: { id },
      data: { status }
    })

    // Log the activity
    await logActivity({
      staffId: staff.id,
      action: 'update',
      resourceType: 'payout',
      resourceId: id,
      details: {
        payoutId: existingPayout.stripePayoutId,
        affiliate: existingPayout.affiliates?.name || 'Unknown',
        amount: existingPayout.net,
        oldStatus: existingPayout.status,
        newStatus: status
      },
      ipAddress: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    })

    return NextResponse.json({
      success: true,
      payout: updatedPayout,
      message: `Payout status updated to ${status}`
    })
  } catch (error) {
    console.error('Error updating payout:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update payout' },
      { status: 500 }
    )
  }
}

