import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { id } = params
    const body = await request.json()
    const { email, password, commission_rate, name, status } = body

    const existing = await prisma.affiliates.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Affiliate not found' }, { status: 404 })
    }

    const updateData: Record<string, any> = { updated_at: new Date() }

    if (typeof email === 'string' && email.trim()) {
      const dup = await prisma.affiliates.findUnique({ where: { email: email.trim() } })
      if (dup && dup.id !== id) {
        return NextResponse.json({ error: 'Email already in use by another affiliate' }, { status: 409 })
      }
      updateData.email = email.trim()
    }

    if (typeof password === 'string' && password.length >= 6) {
      const bcrypt = await import('bcryptjs')
      updateData.password = await bcrypt.hash(password, 10)
    }

    if (typeof commission_rate === 'number' && commission_rate >= 0 && commission_rate <= 100) {
      updateData.commission_rate = commission_rate
    }

    if (typeof name === 'string' && name.trim()) {
      updateData.name = name.trim()
    }

    if (typeof status === 'string' && ['active', 'suspended'].includes(status)) {
      updateData.status = status
    }

    const updated = await prisma.affiliates.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        commission_rate: true,
        status: true,
        country: true,
        updated_at: true,
      },
    })

    return NextResponse.json({ success: true, affiliate: updated })
  } catch (err) {
    console.error('Error updating affiliate:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
