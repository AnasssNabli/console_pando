# Secure Cross-Domain Affiliate Impersonation

This guide explains how to implement secure "Login as Affiliate" functionality between:
- **console.qunvert.com** (Admin Panel)
- **partners.qunvert.com** (Affiliate Dashboard)

## 🔐 Security Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        IMPERSONATION FLOW                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  1. Admin clicks "Login as"                                                  │
│     ┌──────────────────────┐                                                │
│     │  console.qunvert.com │                                                │
│     │  (Admin Panel)       │                                                │
│     └──────────┬───────────┘                                                │
│                │                                                             │
│  2. Generate signed one-time token                                          │
│                │                                                             │
│                ▼                                                             │
│     ┌──────────────────────────────────────────────────────────────┐        │
│     │  Token Payload (encrypted + signed):                         │        │
│     │  {                                                            │        │
│     │    affiliateId: "aff_123",                                   │        │
│     │    adminId: "admin_456",                                     │        │
│     │    adminEmail: "admin@qunvert.com",                          │        │
│     │    nonce: "random_uuid",                                     │        │
│     │    exp: 1704067260 (30 seconds from now),                    │        │
│     │    iat: 1704067230                                           │        │
│     │  }                                                            │        │
│     │  Signature: HMAC-SHA256(payload, SHARED_SECRET)              │        │
│     └──────────────────────────────────────────────────────────────┘        │
│                │                                                             │
│  3. Redirect to partners with token                                         │
│                │                                                             │
│                ▼                                                             │
│     https://partners.qunvert.com/auth/impersonate?token=xxx                 │
│                │                                                             │
│                ▼                                                             │
│     ┌───────────────────────┐                                               │
│     │ partners.qunvert.com  │                                               │
│     │ (Affiliate Dashboard) │                                               │
│     └──────────┬────────────┘                                               │
│                │                                                             │
│  4. Verify token:                                                           │
│     ✓ Signature valid (HMAC)                                                │
│     ✓ Not expired (< 30s)                                                   │
│     ✓ Not already used (check nonce in DB)                                  │
│     ✓ Affiliate exists                                                      │
│                │                                                             │
│  5. Create session + Log impersonation                                      │
│                │                                                             │
│  6. Redirect to affiliate dashboard                                         │
│                ▼                                                             │
│     ┌──────────────────────────────────────────────────────────────┐        │
│     │  Affiliate sees their dashboard with impersonation banner:   │        │
│     │  ⚠️ "You are viewing as: affiliate@example.com"              │        │
│     │     "Impersonated by: admin@qunvert.com"                     │        │
│     └──────────────────────────────────────────────────────────────┘        │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 🔑 Shared Secret Setup

Both servers must share the same secret key for HMAC signing.

### Generate a Secure Secret
```bash
# Generate a 64-character random secret
openssl rand -hex 32
# Example output: a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456
```

### Environment Variables

**On console.qunvert.com (.env):**
```env
IMPERSONATION_SECRET=a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456
PARTNERS_URL=https://partners.qunvert.com
```

**On partners.qunvert.com (.env):**
```env
IMPERSONATION_SECRET=a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456
CONSOLE_URL=https://console.qunvert.com
```

---

## 📦 Console Server Implementation (console.qunvert.com)

### 1. Create Token Generation Utility

**File: `lib/impersonation.ts`**
```typescript
import crypto from 'crypto'

const IMPERSONATION_SECRET = process.env.IMPERSONATION_SECRET!
const TOKEN_EXPIRY_SECONDS = 30 // Token valid for 30 seconds only

export interface ImpersonationPayload {
  affiliateId: string
  affiliateEmail: string
  affiliateName: string
  adminId: string
  adminEmail: string
  adminName: string
  nonce: string
  exp: number
  iat: number
}

/**
 * Generate a signed impersonation token
 */
export function generateImpersonationToken(payload: Omit<ImpersonationPayload, 'nonce' | 'exp' | 'iat'>): string {
  const now = Math.floor(Date.now() / 1000)
  
  const fullPayload: ImpersonationPayload = {
    ...payload,
    nonce: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_EXPIRY_SECONDS,
  }

  // Create payload string
  const payloadString = Buffer.from(JSON.stringify(fullPayload)).toString('base64url')
  
  // Create HMAC signature
  const signature = crypto
    .createHmac('sha256', IMPERSONATION_SECRET)
    .update(payloadString)
    .digest('base64url')

  // Return token as: payload.signature
  return `${payloadString}.${signature}`
}

/**
 * Verify an impersonation token (for testing on same server)
 */
export function verifyImpersonationToken(token: string): ImpersonationPayload | null {
  try {
    const [payloadString, signature] = token.split('.')
    
    if (!payloadString || !signature) {
      return null
    }

    // Verify signature
    const expectedSignature = crypto
      .createHmac('sha256', IMPERSONATION_SECRET)
      .update(payloadString)
      .digest('base64url')

    if (signature !== expectedSignature) {
      console.error('Invalid signature')
      return null
    }

    // Decode payload
    const payload: ImpersonationPayload = JSON.parse(
      Buffer.from(payloadString, 'base64url').toString('utf-8')
    )

    // Check expiration
    const now = Math.floor(Date.now() / 1000)
    if (payload.exp < now) {
      console.error('Token expired')
      return null
    }

    return payload
  } catch (error) {
    console.error('Token verification error:', error)
    return null
  }
}
```

### 2. Update Impersonate API Endpoint

**File: `app/api/admin/affiliates/impersonate/route.ts`**
```typescript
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

    // Generate signed token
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

    // Return redirect URL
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
```

### 3. Update Frontend to Redirect

**In `app/affiliates/page.tsx`, update `handleLoginAs`:**
```typescript
const handleLoginAs = async (affiliate: any) => {
  if (!isAdmin) return
  setImpersonating(affiliate.id)
  
  try {
    const response = await fetch('/api/admin/affiliates/impersonate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ affiliateId: affiliate.id })
    })

    const data = await response.json()

    if (data.success && data.redirectUrl) {
      // Redirect to partners portal
      window.location.href = data.redirectUrl
    } else {
      alert(data.error || 'Failed to login as affiliate')
    }
  } catch (error) {
    console.error('Impersonation error:', error)
    alert('Failed to login as affiliate')
  } finally {
    setImpersonating(null)
  }
}
```

---

## 📦 Partners Server Implementation (partners.qunvert.com)

### 1. Create Token Verification Utility

**File: `lib/impersonation.ts`**
```typescript
import crypto from 'crypto'

const IMPERSONATION_SECRET = process.env.IMPERSONATION_SECRET!

export interface ImpersonationPayload {
  affiliateId: string
  affiliateEmail: string
  affiliateName: string
  adminId: string
  adminEmail: string
  adminName: string
  nonce: string
  exp: number
  iat: number
}

/**
 * Verify an impersonation token from console.qunvert.com
 */
export function verifyImpersonationToken(token: string): ImpersonationPayload | null {
  try {
    const [payloadString, signature] = token.split('.')
    
    if (!payloadString || !signature) {
      console.error('Invalid token format')
      return null
    }

    // Verify HMAC signature
    const expectedSignature = crypto
      .createHmac('sha256', IMPERSONATION_SECRET)
      .update(payloadString)
      .digest('base64url')

    // Timing-safe comparison to prevent timing attacks
    if (!crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    )) {
      console.error('Invalid signature')
      return null
    }

    // Decode payload
    const payload: ImpersonationPayload = JSON.parse(
      Buffer.from(payloadString, 'base64url').toString('utf-8')
    )

    // Check expiration (30 second window)
    const now = Math.floor(Date.now() / 1000)
    if (payload.exp < now) {
      console.error('Token expired')
      return null
    }

    return payload
  } catch (error) {
    console.error('Token verification error:', error)
    return null
  }
}
```

### 2. Create Database Table for Used Tokens

**Prisma Schema Addition:**
```prisma
model impersonation_tokens {
  id          String   @id @default(cuid())
  nonce       String   @unique
  affiliateId String
  adminId     String
  adminEmail  String
  usedAt      DateTime @default(now())
  expiresAt   DateTime
  
  @@index([nonce])
  @@index([affiliateId])
}
```

### 3. Create Impersonation Auth Endpoint

**File: `app/auth/impersonate/route.ts`** (API route)
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { verifyImpersonationToken } from '@/lib/impersonation'
import prisma from '@/lib/prisma'
import { generateToken } from '@/lib/auth' // Your existing auth token generator

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get('token')

    if (!token) {
      return NextResponse.redirect(new URL('/auth/error?message=Missing+token', request.url))
    }

    // Verify the token
    const payload = verifyImpersonationToken(token)

    if (!payload) {
      return NextResponse.redirect(new URL('/auth/error?message=Invalid+or+expired+token', request.url))
    }

    // Check if token (nonce) was already used
    const existingToken = await prisma.impersonation_tokens.findUnique({
      where: { nonce: payload.nonce }
    })

    if (existingToken) {
      console.error('Token already used:', payload.nonce)
      return NextResponse.redirect(new URL('/auth/error?message=Token+already+used', request.url))
    }

    // Mark token as used
    await prisma.impersonation_tokens.create({
      data: {
        nonce: payload.nonce,
        affiliateId: payload.affiliateId,
        adminId: payload.adminId,
        adminEmail: payload.adminEmail,
        expiresAt: new Date(payload.exp * 1000),
      }
    })

    // Find the affiliate
    const affiliate = await prisma.affiliates.findUnique({
      where: { id: payload.affiliateId }
    })

    if (!affiliate) {
      return NextResponse.redirect(new URL('/auth/error?message=Affiliate+not+found', request.url))
    }

    // Generate session token for the affiliate
    const sessionToken = generateToken(affiliate.id, affiliate.email)

    // Create session with impersonation flag
    await prisma.sessions.create({
      data: {
        token: sessionToken,
        affiliateId: affiliate.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        metadata: {
          impersonated: true,
          impersonatedBy: payload.adminEmail,
          impersonatedAt: new Date().toISOString(),
        }
      }
    })

    // Log the impersonation
    await prisma.activity_logs.create({
      data: {
        action: 'impersonation_login',
        resource: 'affiliate',
        resourceId: affiliate.id,
        details: {
          affiliateEmail: affiliate.email,
          adminId: payload.adminId,
          adminEmail: payload.adminEmail,
          adminName: payload.adminName,
        },
        timestamp: new Date(),
      }
    })

    // Set cookie and redirect to dashboard
    const response = NextResponse.redirect(new URL('/dashboard', request.url))
    
    // Set auth cookie
    response.cookies.set('affiliate_token', sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 60 * 60, // 1 hour
      path: '/',
    })

    // Set impersonation indicator cookie (for UI banner)
    response.cookies.set('impersonated_by', payload.adminEmail, {
      httpOnly: false, // Accessible by JavaScript for UI
      secure: true,
      sameSite: 'strict',
      maxAge: 60 * 60,
      path: '/',
    })

    return response

  } catch (error) {
    console.error('Impersonation error:', error)
    return NextResponse.redirect(new URL('/auth/error?message=Server+error', request.url))
  }
}
```

### 4. Create Impersonation Page (for loading state)

**File: `app/auth/impersonate/page.tsx`**
```tsx
'use client'

import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'

export default function ImpersonatePage() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  useEffect(() => {
    if (token) {
      // The API route will handle the redirect
      // This page just shows a loading state
      window.location.href = `/api/auth/impersonate?token=${encodeURIComponent(token)}`
    }
  }, [token])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900">
      <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-primary mx-auto mb-4"></div>
        <h1 className="text-xl font-bold text-white mb-2">Logging in...</h1>
        <p className="text-gray-400">Please wait while we verify your session</p>
      </div>
    </div>
  )
}
```

### 5. Create Error Page

**File: `app/auth/error/page.tsx`**
```tsx
'use client'

import { useSearchParams } from 'next/navigation'
import Link from 'next/link'

export default function AuthErrorPage() {
  const searchParams = useSearchParams()
  const message = searchParams.get('message') || 'An error occurred'

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900">
      <div className="text-center max-w-md mx-auto p-8">
        <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-white mb-2">Authentication Error</h1>
        <p className="text-gray-400 mb-6">{decodeURIComponent(message)}</p>
        <Link 
          href="/auth"
          className="inline-block px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary/90 transition"
        >
          Go to Login
        </Link>
      </div>
    </div>
  )
}
```

### 6. Add Impersonation Banner Component

**File: `components/ImpersonationBanner.tsx`**
```tsx
'use client'

import { useEffect, useState } from 'react'
import { Icon } from '@iconify/react'

export default function ImpersonationBanner() {
  const [impersonatedBy, setImpersonatedBy] = useState<string | null>(null)

  useEffect(() => {
    // Check for impersonation cookie
    const cookies = document.cookie.split(';')
    const impersonationCookie = cookies.find(c => c.trim().startsWith('impersonated_by='))
    if (impersonationCookie) {
      setImpersonatedBy(decodeURIComponent(impersonationCookie.split('=')[1]))
    }
  }, [])

  if (!impersonatedBy) return null

  const handleEndSession = () => {
    // Clear cookies and redirect to login
    document.cookie = 'affiliate_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
    document.cookie = 'impersonated_by=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
    window.location.href = '/auth'
  }

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-amber-500 text-amber-900 px-4 py-2">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon icon="solar:eye-bold" className="text-xl" />
          <span className="font-medium">
            Impersonation Mode — Viewing as affiliate
          </span>
          <span className="text-amber-700">
            (by {impersonatedBy})
          </span>
        </div>
        <button
          onClick={handleEndSession}
          className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-sm font-medium transition"
        >
          End Session
        </button>
      </div>
    </div>
  )
}
```

### 7. Add Banner to Layout

**File: `app/layout.tsx`** (or dashboard layout)
```tsx
import ImpersonationBanner from '@/components/ImpersonationBanner'

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <ImpersonationBanner />
        {children}
      </body>
    </html>
  )
}
```

---

## 🧹 Cleanup Cron Job

Add a cron job to clean up expired tokens:

**File: `scripts/cleanup-impersonation-tokens.ts`**
```typescript
import prisma from '@/lib/prisma'

async function cleanup() {
  const deleted = await prisma.impersonation_tokens.deleteMany({
    where: {
      expiresAt: { lt: new Date() }
    }
  })
  console.log(`Cleaned up ${deleted.count} expired impersonation tokens`)
}

cleanup()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
```

**Cron (run daily):**
```bash
0 0 * * * cd /var/www/partners && npx tsx scripts/cleanup-impersonation-tokens.ts
```

---

## ✅ Security Checklist

- [ ] IMPERSONATION_SECRET is 64+ characters
- [ ] IMPERSONATION_SECRET is identical on both servers
- [ ] Both servers use HTTPS
- [ ] Token expiry is 30 seconds or less
- [ ] Nonce is stored to prevent replay attacks
- [ ] All impersonations are logged
- [ ] Impersonation banner shows on partner site
- [ ] Session expires after 1 hour max
- [ ] Only admins can impersonate (checked server-side)

---

## 🔒 Additional Security Recommendations

1. **IP Allowlisting** (Optional): Only allow impersonation requests from console server IP
2. **Rate Limiting**: Limit impersonation attempts per admin per hour
3. **Email Notification**: Send email to affiliate when their account is accessed via impersonation
4. **Audit Dashboard**: Create admin dashboard to view all impersonation logs

---

## 🧪 Testing

1. Generate a test token on console:
```bash
curl -X POST https://console.qunvert.com/api/admin/affiliates/impersonate \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"affiliateId": "test-affiliate-id"}'
```

2. The response should include a `redirectUrl`

3. Visit the URL - you should be logged into the affiliate's account on partners.qunvert.com

---

**Created by Qunvert Team** | Last Updated: January 2026

