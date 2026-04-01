import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'

const PLATFORM_API_BASE = process.env.PLATFORM_API_URL || 'https://api.qunvert.com'
const ADMIN_KEY = process.env.ADMIN_KEY

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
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

    const resolvedParams = await params
    const { organizationId } = resolvedParams

    if (!organizationId) {
      return NextResponse.json(
        { success: false, message: 'Organization ID is required' },
        { status: 400 }
      )
    }

    let response: Response
    try {
      response = await fetch(
        `${PLATFORM_API_BASE}/api/admin/tokens/balance/${organizationId}`,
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
      const text = await response.text()
      if (!text) {
        return NextResponse.json(
          { success: false, message: 'Empty response from platform API' },
          { status: 502 }
        )
      }
      try {
        data = JSON.parse(text)
      } catch (parseError) {
        console.error('Error parsing platform API response as JSON:', parseError)
        console.error('Response text:', text)
        return NextResponse.json(
          { success: false, message: 'Invalid JSON response from platform API' },
          { status: 502 }
        )
      }
    } catch (readError) {
      console.error('Error reading platform API response:', readError)
      return NextResponse.json(
        { success: false, message: 'Failed to read response from platform API' },
        { status: 502 }
      )
    }

    if (!response.ok) {
      return NextResponse.json(
        { success: false, message: data.message || `Failed to fetch token balance from platform (${response.status})` },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (error: any) {
    console.error('Error fetching token balance from platform:', error)
    console.error('Error stack:', error?.stack)
    return NextResponse.json(
      { success: false, message: error?.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

