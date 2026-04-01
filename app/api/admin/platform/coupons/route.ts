import { NextRequest, NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'

const PLATFORM_API_BASE = process.env.PLATFORM_API_URL || 'https://api.qunvert.com'
const ADMIN_KEY = process.env.ADMIN_KEY

// GET - List coupons
export async function GET(request: NextRequest) {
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

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const page = searchParams.get('page') || '1'
    const limit = searchParams.get('limit') || '20'
    const active = searchParams.get('active')
    const planType = searchParams.get('planType')
    const search = searchParams.get('search')

    // Build query string
    const queryParams = new URLSearchParams({
      page,
      limit,
    })
    if (active !== null && active !== undefined) queryParams.append('active', active)
    if (planType) queryParams.append('planType', planType)
    if (search) queryParams.append('search', search)

    // Call platform API
    let response: Response
    try {
      response = await fetch(
        `${PLATFORM_API_BASE}/api/admin/coupons?${queryParams.toString()}`,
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
        { success: false, message: data.message || 'Failed to fetch coupons from platform' },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error fetching coupons from platform:', error)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create coupon
export async function POST(request: NextRequest) {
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

    const body = await request.json()

    // Validate required fields
    if (!body.trialDays || body.trialDays < 1) {
      return NextResponse.json(
        { success: false, message: 'trialDays is required and must be at least 1' },
        { status: 400 }
      )
    }

    if (!body.planType) {
      return NextResponse.json(
        { success: false, message: 'planType is required' },
        { status: 400 }
      )
    }

    // Auto-generate code if not provided
    if (!body.code) {
      const randomChars = Math.random().toString(36).substring(2, 8).toUpperCase()
      body.code = `TRIAL${body.trialDays}-${randomChars}`
    }

    // Ensure code is uppercase
    if (body.code) {
      body.code = body.code.toUpperCase()
    }

    // Set defaults
    if (body.maxUses === undefined || body.maxUses === null) {
      body.maxUses = 1
    }
    if (body.usesPerUser === undefined || body.usesPerUser === null) {
      body.usesPerUser = 1
    }
    if (body.active === undefined || body.active === null) {
      body.active = true
    }

    // Call platform API
    let response: Response
    try {
      response = await fetch(
        `${PLATFORM_API_BASE}/api/admin/coupons`,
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
        { success: false, message: data.message || 'Failed to create coupon on platform' },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error creating coupon on platform:', error)
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    )
  }
}




