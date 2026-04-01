import { NextResponse } from 'next/server'
import { requireStaff } from '@/lib/staffAuth'

export async function GET(request: Request) {
  const auth = await requireStaff(request)
  
  if (auth.error) {
    return auth.error
  }

  return NextResponse.json({
    success: true,
    staff: auth.staff
  })
}


