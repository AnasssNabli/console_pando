import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff, requireAdmin } from '@/lib/staffAuth'
import { logActivity, getRequestMetadata } from '@/lib/activityLogger'

export const dynamic = 'force-dynamic'

// GET single charge
export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireStaff(request)
  if (auth.error) {
    return auth.error
  }

  try {
    const charge = await prisma.app_charges.findUnique({
      where: { id: params.id }
    })

    if (!charge) {
      return NextResponse.json({ error: 'Charge not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, charge })
  } catch (error) {
    console.error('Get Charge API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT update charge
export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdmin(request)
  if (auth.error) {
    return auth.error
  }

  const staff = auth.staff!

  try {
    const body = await request.json()
    const { category, description, amount, currency, date, metadata, type, is_recurring } = body

    // Get old charge for logging
    const oldCharge = await prisma.app_charges.findUnique({
      where: { id: params.id }
    })

    if (!oldCharge) {
      return NextResponse.json({ error: 'Charge not found' }, { status: 404 })
    }

    const updateData: any = {
      updated_at: new Date()
    }
    if (category !== undefined) updateData.category = category
    if (description !== undefined) updateData.description = description
    if (amount !== undefined) updateData.amount = parseFloat(amount)
    if (currency !== undefined) updateData.currency = currency
    if (date !== undefined) updateData.date = new Date(date)
    if (metadata !== undefined) updateData.metadata = metadata
    if (type !== undefined) updateData.type = type === 'income' ? 'income' : 'expense'
    if (is_recurring !== undefined) updateData.is_recurring = Boolean(is_recurring)

    const charge = await prisma.app_charges.update({
      where: { id: params.id },
      data: updateData
    })

    // Log activity
    const { ipAddress, userAgent } = getRequestMetadata(request)
    await logActivity({
      staffId: staff.id,
      staffName: staff.name,
      staffEmail: staff.email,
      action: 'update_charge',
      resource: 'charges',
      resourceId: params.id,
      details: {
        oldData: {
          category: oldCharge.category,
          description: oldCharge.description,
          amount: oldCharge.amount
        },
        newData: {
          category: charge.category,
          description: charge.description,
          amount: charge.amount
        }
      },
      ipAddress,
      userAgent
    })

    return NextResponse.json({ success: true, charge })
  } catch (error) {
    console.error('Update Charge API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE charge
export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdmin(request)
  if (auth.error) {
    return auth.error
  }

  const staff = auth.staff!

  try {
    // Get charge info before deleting
    const charge = await prisma.app_charges.findUnique({
      where: { id: params.id }
    })

    if (!charge) {
      return NextResponse.json({ error: 'Charge not found' }, { status: 404 })
    }

    await prisma.app_charges.delete({
      where: { id: params.id }
    })

    // Log activity
    const { ipAddress, userAgent } = getRequestMetadata(request)
    await logActivity({
      staffId: staff.id,
      staffName: staff.name,
      staffEmail: staff.email,
      action: 'delete_charge',
      resource: 'charges',
      resourceId: params.id,
      details: {
        category: charge.category,
        description: charge.description,
        amount: charge.amount,
        currency: charge.currency
      },
      ipAddress,
      userAgent
    })

    return NextResponse.json({ success: true, message: 'Charge deleted successfully' })
  } catch (error) {
    console.error('Delete Charge API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

