import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/staffAuth'
import { generateImpersonationToken } from '@/lib/impersonation'
import { logActivity, getRequestMetadata } from '@/lib/activityLogger'

const PARTNERS_URL = process.env.PARTNERS_URL || 'https://partners.qunvert.com'

export async function POST(request: Request) {
  try {
    // Only admins can impersonate
    const auth = await requireAdmin(request)
    if (auth.error) return auth.error

    const { affiliateId } = await request.json()

    if (!affiliateId) {
      return NextResponse.json({ error: 'Affiliate ID is required' }, { status: 400 })
    }

    // Find the affiliate
    const affiliate = await prisma.affiliates.findUnique({
      where: { id: affiliateId },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
      }
    })

    if (!affiliate) {
      return NextResponse.json({ error: 'Affiliate not found' }, { status: 404 })
    }

    if (affiliate.status !== 'active') {
      return NextResponse.json({ error: 'Cannot impersonate inactive affiliate' }, { status: 403 })
    }

    // Generate signed token for cross-domain auth
    const token = generateImpersonationToken({
      affiliateId: affiliate.id,
      affiliateEmail: affiliate.email,
      affiliateName: affiliate.name,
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
      action: 'impersonate_affiliate',
      resource: 'affiliates',
      resourceId: affiliate.id,
      details: {
        affiliateEmail: affiliate.email,
        affiliateName: affiliate.name,
        targetUrl: PARTNERS_URL
      },
      ipAddress,
      userAgent
    })

    // Return redirect URL with signed token
    const redirectUrl = `${PARTNERS_URL}/auth/impersonate?token=${encodeURIComponent(token)}`

    return NextResponse.json({
      success: true,
      redirectUrl,
      message: `Redirecting to ${affiliate.name}'s dashboard...`
    })

  } catch (error) {
    console.error('Impersonate affiliate error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
