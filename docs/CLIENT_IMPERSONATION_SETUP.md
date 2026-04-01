# Secure Cross-Domain Client Impersonation

This guide explains how to implement secure "Login as Client" functionality between:
- **console.qunvert.com** (Admin Panel)
- **platform.qunvert.com** (Client Application)

## 🔐 Security Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     CLIENT IMPERSONATION FLOW                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  1. Admin clicks "Login as Client" on /clients page                         │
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
│     │    clientId: "client_123",                                   │        │
│     │    clientEmail: "user@example.com",                          │        │
│     │    clientName: "John Doe",                                   │        │
│     │    adminId: "admin_456",                                     │        │
│     │    adminEmail: "admin@qunvert.com",                          │        │
│     │    nonce: "random_uuid",                                     │        │
│     │    exp: 1704067260 (30 seconds from now),                    │        │
│     │    iat: 1704067230                                           │        │
│     │  }                                                            │        │
│     │  Signature: HMAC-SHA256(payload, SHARED_SECRET)              │        │
│     └──────────────────────────────────────────────────────────────┘        │
│                │                                                             │
│  3. Redirect to platform with token                                         │
│                │                                                             │
│                ▼                                                             │
│     https://platform.qunvert.com/auth/impersonate?token=xxx                 │
│                │                                                             │
│                ▼                                                             │
│     ┌───────────────────────┐                                               │
│     │ platform.qunvert.com  │                                               │
│     │ (Client Application)  │                                               │
│     └──────────┬────────────┘                                               │
│                │                                                             │
│  4. Verify token:                                                           │
│     ✓ Signature valid (HMAC)                                                │
│     ✓ Not expired (< 30s)                                                   │
│     ✓ Not already used (check nonce in DB)                                  │
│     ✓ Client exists                                                         │
│                │                                                             │
│  5. Create session + Log impersonation                                      │
│                │                                                             │
│  6. Redirect to client dashboard                                            │
│                ▼                                                             │
│     ┌──────────────────────────────────────────────────────────────┐        │
│     │  Admin sees client's dashboard with impersonation banner:    │        │
│     │  ⚠️ "Viewing as: user@example.com"                           │        │
│     │     "Impersonated by: admin@qunvert.com"                     │        │
│     │     [End Session]                                             │        │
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
```

### Environment Variables

**On console.qunvert.com (.env):**
```env
CLIENT_IMPERSONATION_SECRET=afca43c15c2bc7735899b25c839533b0feca0748d35b6bf7e1bcc917a1782cc0
PLATFORM_URL=https://platform.qunvert.com
```

**On platform.qunvert.com (.env):**
```env
CLIENT_IMPERSONATION_SECRET=afca43c15c2bc7735899b25c839533b0feca0748d35b6bf7e1bcc917a1782cc0
CONSOLE_URL=https://console.qunvert.com
```

> ⚠️ Use a DIFFERENT secret than the affiliate impersonation for better security isolation.

---

## 📦 Console Server Implementation (console.qunvert.com)

### 1. Create Client Impersonation Utility

**File: `lib/clientImpersonation.ts`**
```typescript
import crypto from 'crypto'

const CLIENT_IMPERSONATION_SECRET = process.env.CLIENT_IMPERSONATION_SECRET!
const TOKEN_EXPIRY_SECONDS = 30

export interface ClientImpersonationPayload {
  clientId: string
  clientEmail: string
  clientName: string
  currentPlan: string
  adminId: string
  adminEmail: string
  adminName: string
  nonce: string
  exp: number
  iat: number
}

/**
 * Generate a signed client impersonation token
 */
export function generateClientImpersonationToken(
  payload: Omit<ClientImpersonationPayload, 'nonce' | 'exp' | 'iat'>
): string {
  const now = Math.floor(Date.now() / 1000)
  
  const fullPayload: ClientImpersonationPayload = {
    ...payload,
    nonce: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_EXPIRY_SECONDS,
  }

  const payloadString = Buffer.from(JSON.stringify(fullPayload)).toString('base64url')
  
  const signature = crypto
    .createHmac('sha256', CLIENT_IMPERSONATION_SECRET)
    .update(payloadString)
    .digest('base64url')

  return `${payloadString}.${signature}`
}

/**
 * Verify a client impersonation token
 */
export function verifyClientImpersonationToken(token: string): ClientImpersonationPayload | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 2) return null

    const [payloadString, signature] = parts

    const expectedSignature = crypto
      .createHmac('sha256', CLIENT_IMPERSONATION_SECRET)
      .update(payloadString)
      .digest('base64url')

    const signatureBuffer = Buffer.from(signature)
    const expectedBuffer = Buffer.from(expectedSignature)
    
    if (signatureBuffer.length !== expectedBuffer.length) return null
    if (!crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) return null

    const payload: ClientImpersonationPayload = JSON.parse(
      Buffer.from(payloadString, 'base64url').toString('utf-8')
    )

    const now = Math.floor(Date.now() / 1000)
    if (payload.exp < now) return null
    if (payload.iat > now + 5) return null

    return payload
  } catch {
    return null
  }
}
```

### 2. Create Client Impersonate API Endpoint

**File: `app/api/admin/clients/impersonate/route.ts`**
```typescript
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/staffAuth'
import { generateClientImpersonationToken } from '@/lib/clientImpersonation'
import { logActivity, getRequestMetadata } from '@/lib/activityLogger'

const PLATFORM_URL = process.env.PLATFORM_URL || 'https://platform.qunvert.com'

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(request)
    if (auth.error) return auth.error

    const { clientId } = await request.json()

    if (!clientId) {
      return NextResponse.json({ error: 'Client ID is required' }, { status: 400 })
    }

    // Find the client
    const client = await prisma.clients.findUnique({
      where: { id: clientId },
      select: {
        id: true,
        email: true,
        name: true,
        current_plan: true,
        plan_status: true,
      }
    })

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 })
    }

    // Generate signed token
    const token = generateClientImpersonationToken({
      clientId: client.id,
      clientEmail: client.email,
      clientName: client.name || 'Unknown',
      currentPlan: client.current_plan,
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
        clientName: client.name,
        clientPlan: client.current_plan,
        targetUrl: PLATFORM_URL
      },
      ipAddress,
      userAgent
    })

    const redirectUrl = `${PLATFORM_URL}/auth/impersonate?token=${encodeURIComponent(token)}`

    return NextResponse.json({
      success: true,
      redirectUrl,
      message: `Redirecting to ${client.name || client.email}'s account...`
    })

  } catch (error) {
    console.error('Impersonate client error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
```

### 3. Add "Login as" Button to Clients Page

**Update `app/clients/page.tsx`:**

Add state for impersonation:
```typescript
const [impersonatingClient, setImpersonatingClient] = useState<string | null>(null)
```

Add handler function:
```typescript
const handleLoginAsClient = async (client: any) => {
  if (!isAdmin) return
  setImpersonatingClient(client.id)
  
  try {
    const response = await fetch('/api/admin/clients/impersonate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ clientId: client.id })
    })

    const data = await response.json()

    if (data.success && data.redirectUrl) {
      window.location.href = data.redirectUrl
    } else {
      alert(data.error || 'Failed to login as client')
      setImpersonatingClient(null)
    }
  } catch (error) {
    console.error('Client impersonation error:', error)
    alert('Failed to login as client')
    setImpersonatingClient(null)
  }
}
```

Add button in Actions column:
```tsx
{isAdmin && (
  <button
    onClick={() => handleLoginAsClient(client)}
    disabled={impersonatingClient === client.id}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 text-sm font-medium transition-all disabled:opacity-50"
    title={`Login as ${client.name || client.email}`}
  >
    {impersonatingClient === client.id ? (
      <Icon icon="solar:refresh-bold-duotone" className="text-lg animate-spin" />
    ) : (
      <Icon icon="solar:login-3-bold-duotone" className="text-lg" />
    )}
    <span className="hidden lg:inline">Login as</span>
  </button>
)}
```

---

## 📦 Platform Server Implementation (platform.qunvert.com)

### 1. Create Token Verification Utility

**File: `lib/clientImpersonation.ts`**
```typescript
import crypto from 'crypto'

const CLIENT_IMPERSONATION_SECRET = process.env.CLIENT_IMPERSONATION_SECRET!

export interface ClientImpersonationPayload {
  clientId: string
  clientEmail: string
  clientName: string
  currentPlan: string
  adminId: string
  adminEmail: string
  adminName: string
  nonce: string
  exp: number
  iat: number
}

/**
 * Verify a client impersonation token from console.qunvert.com
 */
export function verifyClientImpersonationToken(token: string): ClientImpersonationPayload | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 2) {
      console.error('Invalid token format')
      return null
    }

    const [payloadString, signature] = parts

    const expectedSignature = crypto
      .createHmac('sha256', CLIENT_IMPERSONATION_SECRET)
      .update(payloadString)
      .digest('base64url')

    const signatureBuffer = Buffer.from(signature)
    const expectedBuffer = Buffer.from(expectedSignature)
    
    if (signatureBuffer.length !== expectedBuffer.length) {
      console.error('Invalid signature length')
      return null
    }

    if (!crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
      console.error('Invalid signature')
      return null
    }

    const payload: ClientImpersonationPayload = JSON.parse(
      Buffer.from(payloadString, 'base64url').toString('utf-8')
    )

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
model client_impersonation_tokens {
  id          String   @id @default(cuid())
  nonce       String   @unique
  clientId    String
  adminId     String
  adminEmail  String
  usedAt      DateTime @default(now())
  expiresAt   DateTime
  
  @@index([nonce])
  @@index([clientId])
}
```

Run migration:
```bash
npx prisma db push
```

### 3. Create Impersonation Auth API Route

**File: `app/api/auth/impersonate/route.ts`**
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { verifyClientImpersonationToken } from '@/lib/clientImpersonation'
import prisma from '@/lib/prisma'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET!

export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get('token')

    if (!token) {
      return NextResponse.redirect(new URL('/auth/error?message=Missing+token', request.url))
    }

    // Verify the token
    const payload = verifyClientImpersonationToken(token)

    if (!payload) {
      return NextResponse.redirect(new URL('/auth/error?message=Invalid+or+expired+token', request.url))
    }

    // Check if token (nonce) was already used
    const existingToken = await prisma.client_impersonation_tokens.findUnique({
      where: { nonce: payload.nonce }
    })

    if (existingToken) {
      console.error('Token already used:', payload.nonce)
      return NextResponse.redirect(new URL('/auth/error?message=Token+already+used', request.url))
    }

    // Mark token as used
    await prisma.client_impersonation_tokens.create({
      data: {
        nonce: payload.nonce,
        clientId: payload.clientId,
        adminId: payload.adminId,
        adminEmail: payload.adminEmail,
        expiresAt: new Date(payload.exp * 1000),
      }
    })

    // Find the user/client in your users table
    // Adjust this query based on your actual schema
    const user = await prisma.users.findFirst({
      where: { 
        OR: [
          { email: payload.clientEmail },
          { id: payload.clientId }
        ]
      }
    })

    if (!user) {
      return NextResponse.redirect(new URL('/auth/error?message=User+not+found', request.url))
    }

    // Generate session token for the user
    const sessionToken = jwt.sign(
      { 
        userId: user.id, 
        email: user.email,
        impersonated: true,
        impersonatedBy: payload.adminEmail,
      },
      JWT_SECRET,
      { expiresIn: '1h' }
    )

    // Log the impersonation
    console.log(`[IMPERSONATION] Admin ${payload.adminEmail} logged in as client ${payload.clientEmail}`)

    // Optionally log to database
    // await prisma.audit_logs.create({ ... })

    // Set cookie and redirect to dashboard
    const response = NextResponse.redirect(new URL('/dashboard', request.url))
    
    // Set auth cookie (adjust cookie name to match your auth system)
    response.cookies.set('auth_token', sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 60 * 60, // 1 hour
      path: '/',
    })

    // Set impersonation indicator cookie (for UI banner)
    response.cookies.set('impersonated_by', payload.adminEmail, {
      httpOnly: false,
      secure: true,
      sameSite: 'strict',
      maxAge: 60 * 60,
      path: '/',
    })

    return response

  } catch (error) {
    console.error('Client impersonation error:', error)
    return NextResponse.redirect(new URL('/auth/error?message=Server+error', request.url))
  }
}
```

### 4. Create Loading Page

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
      window.location.href = `/api/auth/impersonate?token=${encodeURIComponent(token)}`
    }
  }, [token])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800">
      <div className="text-center">
        <div className="relative">
          <div className="animate-spin rounded-full h-20 w-20 border-t-4 border-b-4 border-primary mx-auto"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <svg className="w-8 h-8 text-primary" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
            </svg>
          </div>
        </div>
        <h1 className="text-2xl font-bold text-white mt-6 mb-2">Logging in...</h1>
        <p className="text-gray-400">Verifying admin credentials</p>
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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800">
      <div className="text-center max-w-md mx-auto p-8">
        <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-white mb-3">Authentication Failed</h1>
        <p className="text-gray-400 mb-8 text-lg">{decodeURIComponent(message)}</p>
        <Link 
          href="/auth/login"
          className="inline-block px-8 py-3 bg-primary text-white rounded-xl hover:bg-primary/90 transition font-medium"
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

export default function ImpersonationBanner() {
  const [impersonatedBy, setImpersonatedBy] = useState<string | null>(null)

  useEffect(() => {
    const cookies = document.cookie.split(';')
    const impersonationCookie = cookies.find(c => c.trim().startsWith('impersonated_by='))
    if (impersonationCookie) {
      setImpersonatedBy(decodeURIComponent(impersonationCookie.split('=')[1]))
    }
  }, [])

  if (!impersonatedBy) return null

  const handleEndSession = () => {
    // Clear all auth cookies
    document.cookie = 'auth_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
    document.cookie = 'impersonated_by=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'
    window.location.href = '/auth/login'
  }

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-gradient-to-r from-purple-600 to-purple-500 text-white px-4 py-3 shadow-lg">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 bg-white/20 rounded-full">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>
            </svg>
          </div>
          <div>
            <span className="font-semibold">Admin View Mode</span>
            <span className="mx-2 opacity-60">•</span>
            <span className="opacity-90">Impersonated by {impersonatedBy}</span>
          </div>
        </div>
        <button
          onClick={handleEndSession}
          className="px-4 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-sm font-medium transition flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          End Session
        </button>
      </div>
    </div>
  )
}
```

### 7. Add Banner to Root Layout

**File: `app/layout.tsx`**
```tsx
import ImpersonationBanner from '@/components/ImpersonationBanner'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ImpersonationBanner />
        <main className="pt-[impersonation-banner-height-if-shown]">
          {children}
        </main>
      </body>
    </html>
  )
}
```

---

## 🧹 Cleanup Cron Job

**File: `scripts/cleanup-client-impersonation-tokens.ts`**
```typescript
import prisma from '@/lib/prisma'

async function cleanup() {
  const deleted = await prisma.client_impersonation_tokens.deleteMany({
    where: {
      expiresAt: { lt: new Date() }
    }
  })
  console.log(`Cleaned up ${deleted.count} expired client impersonation tokens`)
}

cleanup()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
```

**Cron (run daily):**
```bash
0 0 * * * cd /var/www/platform && npx tsx scripts/cleanup-client-impersonation-tokens.ts
```

---

## ✅ Security Checklist

- [ ] `CLIENT_IMPERSONATION_SECRET` is 64+ characters
- [ ] Secret is DIFFERENT from affiliate impersonation secret
- [ ] Secret is identical on both servers
- [ ] Both servers use HTTPS
- [ ] Token expiry is 30 seconds
- [ ] Nonce stored to prevent replay attacks
- [ ] All impersonations logged
- [ ] Impersonation banner visible on platform
- [ ] Session expires after 1 hour
- [ ] Only admins can impersonate (server-side check)

---

## 🔒 Additional Security Recommendations

1. **Restrict by Plan**: Only allow impersonation for paid clients (for support)
2. **Email Notification**: Send email to client when admin accesses their account
3. **Read-Only Mode** (Optional): Allow viewing but disable write operations
4. **Audit Dashboard**: Track all impersonation sessions in admin panel
5. **IP Allowlist**: Only accept tokens from console server IP

---

## 📊 Audit Log Schema (Optional)

```prisma
model impersonation_audit_log {
  id            String   @id @default(cuid())
  type          String   // 'client' or 'affiliate'
  targetId      String
  targetEmail   String
  adminId       String
  adminEmail    String
  action        String   // 'login', 'logout', 'action_performed'
  details       Json?
  ipAddress     String?
  userAgent     String?
  createdAt     DateTime @default(now())
  
  @@index([targetId])
  @@index([adminId])
  @@index([createdAt])
}
```

---

## 🧪 Testing

1. **Generate test token on console:**
```bash
curl -X POST https://console.qunvert.com/api/admin/clients/impersonate \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"clientId": "test-client-id"}'
```

2. **Expected response:**
```json
{
  "success": true,
  "redirectUrl": "https://platform.qunvert.com/auth/impersonate?token=...",
  "message": "Redirecting to John Doe's account..."
}
```

3. **Visit the URL** - you should be logged into the client's account on platform.qunvert.com

---

## 🔄 Difference from Affiliate Impersonation

| Feature | Affiliate (partners.qunvert.com) | Client (platform.qunvert.com) |
|---------|----------------------------------|-------------------------------|
| Secret Env Var | `IMPERSONATION_SECRET` | `CLIENT_IMPERSONATION_SECRET` |
| URL Env Var | `PARTNERS_URL` | `PLATFORM_URL` |
| Target Table | `affiliates` | `clients` / `users` |
| Session Duration | 1 hour | 1 hour |
| Banner Color | Amber/Yellow | Purple |
| Use Case | Debug affiliate dashboard | Support client issues |

---

**Created by Qunvert Team** | Last Updated: January 2026

