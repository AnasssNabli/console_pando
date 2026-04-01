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
    const { status, notes } = await request.json()
    const { id } = params

    // Validate status
    const validStatuses = ['pending', 'approved', 'rejected', 'processing', 'completed']
    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Invalid status. Must be one of: pending, approved, rejected, processing, completed' },
        { status: 400 }
      )
    }

    // Check if withdrawal exists
    const existingWithdrawal = await prisma.withdrawal_requests.findUnique({
      where: { id },
      include: { affiliates: { select: { name: true, email: true } } }
    })

    if (!existingWithdrawal) {
      return NextResponse.json(
        { success: false, error: 'Withdrawal request not found' },
        { status: 404 }
      )
    }

    // Update withdrawal status
    const updatedWithdrawal = await prisma.withdrawal_requests.update({
      where: { id },
      data: { 
        status,
        notes: notes || existingWithdrawal.notes,
        processedAt: (status === 'approved' || status === 'rejected') ? new Date() : existingWithdrawal.processedAt
      }
    })

    // Log the activity
    await logActivity({
      staffId: staff.id,
      action: 'update',
      resourceType: 'withdrawal',
      resourceId: id,
      details: {
        affiliate: existingWithdrawal.affiliates?.name || 'Unknown',
        amount: existingWithdrawal.amount,
        method: existingWithdrawal.method,
        oldStatus: existingWithdrawal.status,
        newStatus: status,
        notes: notes || null
      },
      ipAddress: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown'
    })

    return NextResponse.json({
      success: true,
      withdrawal: updatedWithdrawal,
      message: `Withdrawal request ${status}`
    })
  } catch (error) {
    console.error('Error updating withdrawal:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update withdrawal request' },
      { status: 500 }
    )
  }
}

