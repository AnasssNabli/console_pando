import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'

const PLATFORM_API_BASE = process.env.PLATFORM_API_URL || 'https://api.qunvert.com'
const ADMIN_KEY = process.env.ADMIN_KEY

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ email: string }> }
) {
  try {
    // Require staff authentication
    const { error } = await requireStaff(request)
    if (error) return error

    // Check if API key is configured
    if (!ADMIN_KEY) {
      return NextResponse.json(
        { success: false, message: 'Admin API key is not configured' },
        { status: 500 }
      )
    }

    const { email } = await params
    const decodedEmail = decodeURIComponent(email)

    // Call platform API
    let response: Response
    try {
      response = await fetch(
        `${PLATFORM_API_BASE}/api/admin/user/email/${encodeURIComponent(decodedEmail)}`,
        {
          method: 'GET',
          headers: {
            'x-admin-api': ADMIN_KEY,
            'Content-Type': 'application/json',
          },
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
        { success: false, message: data.message || 'Failed to fetch user from platform' },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error fetching user by email from platform:', error)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}

