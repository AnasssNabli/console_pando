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
    const { clientId, amount } = await request.json()

    if (!clientId || !amount || amount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid client ID or amount' },
        { status: 400 }
      )
    }

    const client = await prisma.users.findUnique({
      where: { id: clientId },
      select: { email: true, ai_tokens: true }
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
        ai_tokens: {
          increment: amount
        }
      }
    })

    const { ipAddress, userAgent } = getRequestMetadata(request)
    await logActivity({
      staffId: staff.id,
      staffName: staff.name,
      staffEmail: staff.email,
      action: 'topup_tokens',
      resource: 'clients',
      resourceId: clientId,
      details: {
        clientEmail: client.email,
        tokensAdded: amount,
        previousBalance: client.ai_tokens,
        newBalance: updatedClient.ai_tokens
      },
      ipAddress,
      userAgent
    })

    return NextResponse.json({
      success: true,
      client: updatedClient,
      message: `Successfully added ${amount} tokens`
    })
  } catch (error) {
    console.error('Error topping up tokens:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to topup tokens' },
      { status: 500 }
    )
  }
}
