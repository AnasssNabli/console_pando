import { NextRequest, NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'
import prisma from './prisma'

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key'

interface JWTPayload {
  staffId: string
  email: string
  role: string
}

export function verifyStaffToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload
    return decoded
  } catch (error) {
    return null
  }
}

export function createStaffToken(staff: { id: string; email: string; role: string }): string {
  return jwt.sign(
    {
      staffId: staff.id,
      email: staff.email,
      role: staff.role
    },
    JWT_SECRET,
    { expiresIn: '100y' }
  )
}

/**
 * Get staff member from token
 */
export async function getStaffFromToken(token: string) {
  try {
    const payload = verifyStaffToken(token)
    if (!payload) return null

    const staffRaw = await prisma.staff.findUnique({
      where: { id: payload.staffId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        profile_image: true,
        is_stakeholder: true,
        stakeholder_pct: true,
        permissions: true,
        created_at: true
      }
    })
    
    if (!staffRaw) return null
    
    // Map to camelCase for frontend compatibility
    return {
      ...staffRaw,
      profileImage: staffRaw.profile_image,
      isStakeholder: staffRaw.is_stakeholder,
      stakeholderPct: staffRaw.stakeholder_pct,
      createdAt: staffRaw.created_at
    }
  } catch (error) {
    console.error('Error getting staff from token:', error)
    return null
  }
}

/**
 * Require staff authentication for API routes
 */
export async function requireStaff(request: Request | NextRequest) {
  const authHeader = request.headers.get('Authorization')
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
      staff: null
    }
  }

  const token = authHeader.substring(7)
  
  try {
    const payload = verifyStaffToken(token)
    if (!payload) {
      return {
        error: NextResponse.json({ error: 'Invalid token' }, { status: 401 }),
        staff: null
      }
    }

    const staffRaw = await prisma.staff.findUnique({
      where: { id: payload.staffId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        profile_image: true,
        is_stakeholder: true,
        stakeholder_pct: true,
        permissions: true
      }
    })

    if (!staffRaw) {
      return {
        error: NextResponse.json({ error: 'Staff not found' }, { status: 403 }),
        staff: null
      }
    }

    if (staffRaw.status !== 'active') {
      return {
        error: NextResponse.json({ error: 'Account suspended' }, { status: 403 }),
        staff: null
      }
    }
    
    // Map to camelCase for frontend compatibility
    const staff = {
      ...staffRaw,
      profileImage: staffRaw.profile_image,
      isStakeholder: staffRaw.is_stakeholder,
      stakeholderPct: staffRaw.stakeholder_pct
    }

    return {
      error: null,
      staff
    }
  } catch (error) {
    console.error('Staff auth error:', error)
    return {
      error: NextResponse.json({ error: 'Internal server error' }, { status: 500 }),
      staff: null
    }
  }
}

/**
 * Require admin role for API routes (owner and admin both have admin access)
 */
export async function requireAdmin(request: Request | NextRequest) {
  const auth = await requireStaff(request)
  
  if (auth.error) {
    return auth
  }

  if (auth.staff?.role !== 'admin' && auth.staff?.role !== 'owner') {
    return {
      error: NextResponse.json(
        { error: 'Forbidden: Admin access required' }, 
        { status: 403 }
      ),
      staff: null
    }
  }

  return auth
}

/**
 * Require owner role for API routes (only owner can manage users)
 */
export async function requireOwner(request: Request | NextRequest) {
  const auth = await requireStaff(request)
  
  if (auth.error) {
    return auth
  }

  if (auth.staff?.role !== 'owner') {
    return {
      error: NextResponse.json(
        { error: 'Forbidden: Owner access required' }, 
        { status: 403 }
      ),
      staff: null
    }
  }

  return auth
}

/**
 * Require owner or stakeholder access for API routes.
 * Stakeholder access is granted only when the staff member has a positive share.
 */
export async function requireOwnerOrStakeholder(request: Request | NextRequest) {
  const auth = await requireStaff(request)

  if (auth.error) {
    return auth
  }

  const stakeholderPct = Number(auth.staff?.stakeholder_pct ?? auth.staff?.stakeholderPct ?? 0)
  const hasStakeholderShare = Boolean(
    auth.staff?.is_stakeholder &&
    stakeholderPct > 0
  )

  if (auth.staff?.role !== 'owner' && !hasStakeholderShare) {
    return {
      error: NextResponse.json(
        { error: 'Forbidden: Stakeholder access required' },
        { status: 403 }
      ),
      staff: null
    }
  }

  return auth
}

/**
 * Check if a token belongs to a staff member
 */
export async function isStaff(token: string | null): Promise<boolean> {
  if (!token) return false

  try {
    const payload = verifyStaffToken(token)
    if (!payload) return false

    const staff = await prisma.staff.findUnique({
      where: { id: payload.staffId },
      select: { status: true }
    })

    return staff?.status === 'active'
  } catch (error) {
    console.error('Error checking staff status:', error)
    return false
  }
}

