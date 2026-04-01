import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'

const PLATFORM_API_BASE = process.env.PLATFORM_API_URL || 'https://api.qunvert.com'
const ADMIN_KEY = process.env.ADMIN_KEY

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

    let body: any
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { success: false, message: 'Request body with reason is required' },
        { status: 400 }
      )
    }

    if (!body.reason) {
      return NextResponse.json(
        { success: false, message: 'Rejection reason is required' },
        { status: 400 }
      )
    }

    const reason = `${body.reason} (by ${staff?.name || staff?.email})`

    let response: Response
    try {
      response = await fetch(
        `${PLATFORM_API_BASE}/api/admin/payments/${params.id}/reject`,
        {
          method: 'POST',
          headers: {
            'x-admin-api': ADMIN_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ reason }),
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
        { success: false, message: data.message || 'Failed to reject payment' },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (err) {
    console.error('Manual payment reject error:', err)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}
