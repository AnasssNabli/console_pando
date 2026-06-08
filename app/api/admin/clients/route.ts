import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

export async function GET(request: Request) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')
    const planFilter = searchParams.get('plan_type')
    const statusFilter = searchParams.get('subscription_status')
    const countryFilter = searchParams.get('country_code')
    const affiliateFilter = searchParams.get('affiliate')
    const searchQuery = searchParams.get('search')
    const rangeFilter = searchParams.get('range')

    const where: any = {}

    if (planFilter && planFilter !== 'all') {
      where.plan_type = planFilter
    }
    if (statusFilter && statusFilter !== 'all') {
      where.subscription_status = statusFilter
    }
    if (countryFilter && countryFilter !== 'all') {
      where.country_code = countryFilter.toUpperCase()
    }
    if (affiliateFilter && affiliateFilter !== 'all') {
      where.affiliate_id = affiliateFilter
    }
    if (searchQuery?.trim()) {
      where.email = { contains: searchQuery.trim(), mode: 'insensitive' }
    }

    if (rangeFilter && rangeFilter !== 'all') {
      const now = new Date()
      const days = rangeFilter === '7d' ? 7 : rangeFilter === '30d' ? 30 : rangeFilter === '90d' ? 90 : 0
      if (days > 0) {
        const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
        where.created_at = { gte: since }
      }
    }

    const skip = (page - 1) * limit

    const [usersRaw, totalCount] = await Promise.all([
      prisma.users.findMany({
        where,
        include: {
          affiliate: {
            select: { id: true, name: true, email: true, commission_rate: true },
          },
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      prisma.users.count({ where }),
    ])

    const userIds = usersRaw.map((u) => u.id)
    const igConnections = await prisma.instagram_connections.findMany({
      where: { auth_user_id: { in: userIds } },
      select: { auth_user_id: true },
    })
    const igConnectedSet = new Set(igConnections.map((c) => c.auth_user_id))

    const users = usersRaw.map((u) => ({
      id: u.id,
      email: u.email,
      role: u.role,
      plan_type: u.plan_type,
      plan_display: u.role === 'admin' ? 'admin' : u.plan_type,
      subscription_status: u.subscription_status,
      country: u.country,
      country_code: u.country_code,
      created_at: u.created_at,
      onboarded: u.onboarded,
      ig_connected: igConnectedSet.has(u.id),
      comment_dm_limit: u.comment_dm_limit,
      ai_replies_limit: u.ai_replies_limit,
      automations_limit: u.automations_limit,
      comment_dm_used_total: u.comment_dm_used_total,
      ai_replies_used_total: u.ai_replies_used_total,
      automations_created_total: u.automations_created_total,
      affiliate: u.affiliate
        ? {
            id: u.affiliate.id,
            name: u.affiliate.name,
            email: u.affiliate.email,
            commission_rate: u.affiliate.commission_rate,
          }
        : null,
    }))

    const [plans, statuses, affiliates, countryCodes] = await Promise.all([
      prisma.users.findMany({
        select: { plan_type: true },
        distinct: ['plan_type'],
      }),
      prisma.users.findMany({
        select: { subscription_status: true },
        distinct: ['subscription_status'],
      }),
      prisma.affiliates.findMany({
        where: { status: 'active' },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.users.findMany({
        where: { country_code: { not: null } },
        select: { country_code: true },
        distinct: ['country_code'],
        orderBy: { country_code: 'asc' },
      }),
    ])

    const totalPages = Math.ceil(totalCount / limit)

    return NextResponse.json({
      success: true,
      users,
      filters: {
        plans: plans.map((p) => p.plan_type),
        statuses: statuses.map((s) => s.subscription_status),
        affiliates: affiliates.map((a) => ({ id: a.id, name: a.name })),
        countryCodes: countryCodes
          .map((c) => c.country_code)
          .filter((c): c is string => !!c),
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
    console.error('Error fetching users:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
