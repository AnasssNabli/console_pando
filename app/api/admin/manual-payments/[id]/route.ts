import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'

const PLATFORM_API_BASE = process.env.PLATFORM_API_URL || 'https://api.qunvert.com'
const ADMIN_KEY = process.env.ADMIN_KEY

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    if (!ADMIN_KEY) {
      return NextResponse.json(
        { success: false, message: 'Admin API key is not configured' },
        { status: 500 }
      )
    }

    let response: Response
    try {
      response = await fetch(
        `${PLATFORM_API_BASE}/api/admin/payments/${params.id}`,
        {
          headers: { 'x-admin-api': ADMIN_KEY },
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
        { success: false, message: data.message || 'Payment not found' },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (err) {
    console.error('Manual payment detail error:', err)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}
