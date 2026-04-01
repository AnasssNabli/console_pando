import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

const SYSTEM_EMAILS = [
  'test@example.com',
  'admin@panddo.com',
  'ayoub.now@outlook.com',
].map(e => e.toLowerCase())

export async function GET(request: NextRequest) {
  try {
    const { error, staff } = await requireStaff(request)
    if (error) return error

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const statusFilter = searchParams.get('status')
    const search = searchParams.get('search')

    const where: any = {
      role: 'affiliate',
      email: { notIn: SYSTEM_EMAILS },
    }

    if (statusFilter && statusFilter !== 'all') {
      where.status = statusFilter
    }

    if (search) {
      where.AND = [
        {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        },
      ]
    }

    const skip = (page - 1) * limit

    const affiliates = await prisma.affiliates.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        country: true,
        commission_rate: true,
        status: true,
        role: true,
        profile_image: true,
        created_at: true,
        updated_at: true,
        _count: {
          select: {
            clicks: true,
            conversions: true,
            users: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
      skip,
      take: limit,
    })

    const totalCount = await prisma.affiliates.count({ where })

    const affiliatesWithStats = await Promise.all(
      affiliates.map(async (affiliate) => {
        const commissionAgg = await prisma.conversions.aggregate({
          where: { affiliate_id: affiliate.id },
          _sum: { commission: true, revenue: true },
        })

        return {
          id: affiliate.id,
          email: affiliate.email,
          name: affiliate.name,
          country: affiliate.country,
          commission_rate: affiliate.commission_rate,
          status: affiliate.status,
          role: affiliate.role,
          profile_image: affiliate.profile_image,
          created_at: affiliate.created_at,
          updated_at: affiliate.updated_at,
          total_clicks: affiliate._count.clicks,
          total_conversions: affiliate._count.conversions,
          total_users: affiliate._count.users,
          total_revenue: commissionAgg._sum.revenue || 0,
          total_commission: commissionAgg._sum.commission || 0,
        }
      })
    )

    const totalPages = Math.ceil(totalCount / limit)

    const summaryAgg = await prisma.conversions.aggregate({
      where: {
        affiliates: {
          role: 'affiliate',
          email: { notIn: SYSTEM_EMAILS },
        },
      },
      _sum: { commission: true, revenue: true },
    })

    return NextResponse.json({
      success: true,
      affiliates: affiliatesWithStats,
      summary: {
        totalAffiliates: totalCount,
        totalRevenue: summaryAgg._sum.revenue || 0,
        totalCommissions: summaryAgg._sum.commission || 0,
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasMore: page < totalPages,
      },
    })
  } catch (error) {
    console.error('Error fetching affiliates:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const { error, staff } = await requireStaff(request)
    if (error) return error

    const body = await request.json()
    const { email, name, password, country, commission_rate } = body

    if (!email || !name || !password) {
      return NextResponse.json(
        { error: 'Email, name, and password are required' },
        { status: 400 }
      )
    }

    const existing = await prisma.affiliates.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json(
        { error: 'An affiliate with this email already exists' },
        { status: 409 }
      )
    }

    const bcrypt = await import('bcryptjs')
    const hashedPassword = await bcrypt.hash(password, 10)

    const affiliate = await prisma.affiliates.create({
      data: {
        email,
        name,
        password: hashedPassword,
        country: country || null,
        commission_rate: commission_rate ?? 30.0,
        status: 'active',
        role: 'affiliate',
      },
    })

    return NextResponse.json({
      success: true,
      affiliate: {
        id: affiliate.id,
        email: affiliate.email,
        name: affiliate.name,
        country: affiliate.country,
        commission_rate: affiliate.commission_rate,
        status: affiliate.status,
        created_at: affiliate.created_at,
      },
    })
  } catch (error) {
    console.error('Error creating affiliate:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
