import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/staffAuth'
import { generateClientImpersonationToken } from '@/lib/clientImpersonation'
import { logActivity, getRequestMetadata } from '@/lib/activityLogger'

const PLATFORM_URL = process.env.PLATFORM_URL || 'https://platform.panddo.com'

export async function POST(request: Request) {
  try {
    // Only admins can impersonate clients
    const auth = await requireAdmin(request)
    if (auth.error) return auth.error

    const { clientId } = await request.json()

    if (!clientId) {
      return NextResponse.json({ error: 'Client ID is required' }, { status: 400 })
    }

    // Find the platform user
    const client = await prisma.users.findUnique({
      where: { id: clientId },
      select: {
        id: true,
        email: true,
        plan_type: true,
        subscription_status: true,
      }
    })

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 })
    }

    // Generate signed token for cross-domain auth
    const token = generateClientImpersonationToken({
      clientId: client.id,
      clientEmail: client.email,
      clientName: client.email.split('@')[0] || 'Unknown',
      currentPlan: client.plan_type,
      adminId: auth.staff!.id,
      adminEmail: auth.staff!.email,
      adminName: auth.staff!.name,
    })

    // Log the impersonation attempt
    const { ipAddress, userAgent } = getRequestMetadata(request)
    await logActivity({
      staffId: auth.staff!.id,
      staffName: auth.staff!.name,
      staffEmail: auth.staff!.email,
      action: 'impersonate_client',
      resource: 'clients',
      resourceId: client.id,
      details: {
        clientEmail: client.email,
        clientName: client.email.split('@')[0] || null,
        clientPlan: client.plan_type,
        targetUrl: PLATFORM_URL
      },
      ipAddress,
      userAgent
    })

    // Return redirect URL with signed token
    const redirectUrl = `${PLATFORM_URL}/auth/impersonate?token=${encodeURIComponent(token)}`

    return NextResponse.json({
      success: true,
      redirectUrl,
      message: `Redirecting to ${client.email}'s account...`
    })

  } catch (error) {
    console.error('Impersonate client error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

