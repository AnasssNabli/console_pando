import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/auth'

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request)
  
  return NextResponse.json({
    authenticated: auth.authenticated,
    affiliate: auth.affiliate ? {
      id: auth.affiliate.id,
      email: auth.affiliate.email,
      name: auth.affiliate.name
    } : null,
    error: auth.error
  })
}


