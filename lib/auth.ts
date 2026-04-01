import { hash, compare } from 'bcryptjs'
import { sign, verify } from 'jsonwebtoken'
import { prisma } from './prisma'

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production'
const JWT_EXPIRY = '30d' // 30 days

export interface TokenPayload {
  affiliateId: string
  email: string
}

/**
 * Hash a password with bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  return hash(password, 12)
}

/**
 * Verify a password against a hash
 */
export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return compare(password, hashedPassword)
}

/**
 * Generate a JWT token for an affiliate
 */
export function generateToken(affiliateId: string, email: string): string {
  const payload: TokenPayload = {
    affiliateId,
    email
  }
  
  return sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRY,
    issuer: 'qunvert-affiliate'
  })
}

/**
 * Verify and decode a JWT token
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = verify(token, JWT_SECRET, {
      issuer: 'qunvert-affiliate'
    }) as TokenPayload
    
    return decoded
  } catch (error) {
    return null
  }
}

/**
 * Extract token from Authorization header
 */
export function extractTokenFromHeader(authHeader: string | null): string | null {
  if (!authHeader) return null
  
  // Handle "Bearer <token>" format
  const parts = authHeader.split(' ')
  if (parts.length === 2 && parts[0] === 'Bearer') {
    return parts[1]
  }
  
  // Handle direct token
  return authHeader
}

/**
 * Get affiliate from request (for use in API routes)
 */
export async function getAffiliateFromToken(token: string) {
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
  
  if (!affiliate || affiliate.status !== 'active') {
    return null
  }
  
  return affiliate
}

/**
 * Middleware helper to authenticate API requests
 */
export async function authenticateRequest(request: Request) {
  const authHeader = request.headers.get('Authorization')
  const token = extractTokenFromHeader(authHeader)
  
  if (!token) {
    return { authenticated: false, affiliate: null, error: 'No token provided' }
  }
  
  const affiliate = await getAffiliateFromToken(token)
  
  if (!affiliate) {
    return { authenticated: false, affiliate: null, error: 'Invalid or expired token' }
  }
  
  return { authenticated: true, affiliate, error: null }
}

/**
 * Create session for affiliate
 */
export async function createSession(affiliateId: string) {
  const token = generateToken(affiliateId, '')
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
  
  await prisma.session.create({
    data: {
      token,
      affiliateId,
      expiresAt
    }
  })
  
  return token
}

/**
 * Delete session
 */
export async function deleteSession(token: string) {
  await prisma.session.deleteMany({
    where: { token }
  })
}

/**
 * Clean expired sessions (run periodically)
 */
export async function cleanExpiredSessions() {
  await prisma.session.deleteMany({
    where: {
      expiresAt: {
        lt: new Date()
      }
    }
  })
}


