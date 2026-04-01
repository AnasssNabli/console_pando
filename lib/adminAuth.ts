import { NextResponse } from 'next/server'
import { verifyToken } from './auth'
import { prisma } from './prisma'

/**
 * Check if a user is an admin based on their token
 */
export async function isAdmin(token: string | null): Promise<boolean> {
  if (!token) return false

  try {
    const payload = verifyToken(token)
    if (!payload) return false

    const affiliate = await prisma.affiliates.findUnique({
      where: { id: payload.affiliateId },
      select: { role: true }
    })

    return affiliate?.role === 'admin'
  } catch (error) {
    console.error('Error checking admin status:', error)
    return false
  }
}

/**
 * Require admin authentication for API routes
 * Returns the admin affiliate if authenticated, or an error response
 */
export async function requireAdmin(request: Request) {
  const authHeader = request.headers.get('Authorization')
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
      admin: null
    }
  }

  const token = authHeader.substring(7)
  
  try {
    const payload = verifyToken(token)
    if (!payload) {
      return {
        error: NextResponse.json({ error: 'Invalid token' }, { status: 401 }),
        admin: null
      }
    }

    const affiliate = await prisma.affiliates.findUnique({
      where: { id: payload.affiliateId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true
      }
    })

    if (!affiliate || affiliate.role !== 'admin') {
      return {
        error: NextResponse.json({ error: 'Admin access required' }, { status: 403 }),
        admin: null
      }
    }

    if (affiliate.status !== 'active') {
      return {
        error: NextResponse.json({ error: 'Account suspended' }, { status: 403 }),
        admin: null
      }
    }

    return {
      error: null,
      admin: affiliate
    }
  } catch (error) {
    console.error('Admin auth error:', error)
    return {
      error: NextResponse.json({ error: 'Internal server error' }, { status: 500 }),
      admin: null
    }
  }
}

/**
 * Get affiliate/admin from token with role info
 */
export async function getAffiliateWithRole(token: string) {
  try {
    const payload = verifyToken(token)
    if (!payload) return null

    const affiliate = await prisma.affiliates.findUnique({
      where: { id: payload.affiliateId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        commissionRate: true,
        status: true,
        createdAt: true
      }
    })

    return affiliate
  } catch (error) {
    console.error('Error getting affiliate with role:', error)
    return null
  }
}


