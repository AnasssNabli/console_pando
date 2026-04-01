import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'
import { logActivity, getRequestMetadata } from '@/lib/activityLogger'
import prisma from '@/lib/prisma'

const PLATFORM_API_BASE = process.env.PLATFORM_API_URL || 'https://platform.panddo.com'
const ADMIN_KEY = process.env.ADMIN_KEY

export async function POST(request: NextRequest) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    if (!ADMIN_KEY) {
      return NextResponse.json(
        { success: false, message: 'Admin API key is not configured' },
        { status: 500 }
      )
    }

    const body = await request.json()

    let response: Response
    try {
      response = await fetch(
        `${PLATFORM_API_BASE}/api/admin/tokens/topup`,
        {
          method: 'POST',
          headers: {
            'x-admin-api': ADMIN_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        }
      )
    } catch (fetchError: any) {
      console.error('Error connecting to platform API:', fetchError)
      const errorMessage = fetchError.cause?.code === 'ECONNREFUSED' 
        ? 'Cannot connect to platform API. Please check if the API server is running.'
        : 'Failed to connect to platform API. Please try again later.'
      return NextResponse.json(
        { success: false, message: errorMessage },
        { status: 503 }
      )
    }

    let data: any
    try {
      data = await response.json()
    } catch (parseError) {
      console.error('Error parsing platform API response:', parseError)
      return NextResponse.json(
        { success: false, message: 'Invalid response from platform API' },
        { status: 502 }
      )
    }

    if (!response.ok) {
      return NextResponse.json(
        { success: false, message: data.message || 'Failed to topup tokens on platform' },
        { status: response.status }
      )
    }

    try {
      const { error: staffError, staff } = await requireStaff(request)
      if (!staffError && staff) {
        const { ipAddress, userAgent } = getRequestMetadata(request)
        
        let clientId = null
        let clientEmail = body.clientEmail || null

        if (body.clientEmail) {
          const client = await prisma.users.findFirst({
            where: { email: body.clientEmail },
          })
          if (client) {
            clientId = client.id
            clientEmail = client.email
          }
        }

        await logActivity({
          staffId: staff.id,
          staffName: staff.name,
          staffEmail: staff.email,
          action: 'topup_tokens_platform',
          resource: 'tokens',
          resourceId: body.organizationId?.toString(),
          details: {
            tokensAdded: body.amount,
            reason: body.reason || null,
            paymentMethod: body.paymentMethod || 'staff_access',
            paymentAmount: body.paymentAmount || null,
            clientId,
            clientEmail,
          },
          ipAddress,
          userAgent
        })
      }
    } catch (logError) {
      console.error('Error logging topup activity:', logError)
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error topping up tokens on platform:', error)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}
