import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'

const PLATFORM_API_BASE = process.env.PLATFORM_API_URL || 'https://api.qunvert.com'
const ADMIN_KEY = process.env.ADMIN_KEY

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    if (!ADMIN_KEY) {
      return NextResponse.json(
        { success: false, message: 'Admin API key is not configured' },
        { status: 500 }
      )
    }

    const { searchParams } = new URL(request.url)
    const page = Number(searchParams.get('page') || '1')
    const limit = Number(searchParams.get('limit') || '20')
    const params = new URLSearchParams()
    if (searchParams.get('page')) params.set('page', searchParams.get('page')!)
    if (searchParams.get('limit')) params.set('limit', searchParams.get('limit')!)
    if (searchParams.get('paymentMethod')) params.set('paymentMethod', searchParams.get('paymentMethod')!)

    const fallback = (message: string) =>
      NextResponse.json({
        success: false,
        message,
        data: {
          transactions: [],
          pagination: {
            page,
            limit,
            total: 0,
            totalPages: 0,
          },
        },
      })

    let response: Response
    try {
      response = await fetch(
        `${PLATFORM_API_BASE}/api/admin/payments/pending?${params.toString()}`,
        {
          headers: { 'x-admin-api': ADMIN_KEY },
        }
      )
    } catch (fetchError: any) {
      console.error('Error connecting to platform API:', fetchError)
      return fallback('Failed to connect to platform API')
    }

    let data: any
    try {
      data = await response.json()
    } catch {
      return fallback('Invalid response from platform API')
    }

    if (!response.ok) {
      return fallback(data.message || `Pending payments API returned ${response.status}`)
    }

    return NextResponse.json(data)
  } catch (err) {
    console.error('Manual payments pending error:', err)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}
