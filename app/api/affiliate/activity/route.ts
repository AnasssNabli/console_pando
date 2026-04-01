import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request)

    if (!auth.authenticated || !auth.affiliate) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: 401 }
      )
    }

    const affiliateId = auth.affiliate.id

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '50')
    const type = searchParams.get('type') // Optional filter: 'install', 'active_plan', 'click'

    // Build where clause for conversions
    const conversionWhere: any = { affiliateId }
    if (type && (type === 'install' || type === 'active_plan')) {
      conversionWhere.type = type
    }

    // Fetch recent conversions and clicks in parallel
    const [conversions, clicks] = await Promise.all([
      // Only fetch conversions if not filtering for clicks only
      type === 'click' ? Promise.resolve([]) : prisma.conversions.findMany({
        where: conversionWhere,
        orderBy: {
          timestamp: 'desc'
        },
        take: Math.min(limit, 100),
        select: {
          id: true,
          type: true,
          planName: true,
          planPrice: true,
          revenue: true,
          commission: true,
          timestamp: true,
          clickId: true
        }
      }),
      // Only fetch clicks if not filtering for specific conversion types
      (type === 'install' || type === 'active_plan') ? Promise.resolve([]) : prisma.clicks.findMany({
        where: { affiliateId },
        orderBy: {
          timestamp: 'desc'
        },
        take: Math.min(limit, 100),
        select: {
          id: true,
          clickId: true,
          utmSource: true,
          utmMedium: true,
          utmCampaign: true,
          country: true,
          city: true,
          timestamp: true
        }
      })
    ])

    // Format conversion activities
    const conversionActivity = conversions.map(conversion => ({
      id: `conversion-${conversion.id}`,
      type: conversion.type,
      title: conversion.type === 'install' ? 'New Installation' : 'New Active Plan',
      description: conversion.type === 'install' 
        ? 'A user signed up through your affiliate link'
        : `User subscribed to ${conversion.planName || 'a plan'}`,
      planName: conversion.planName,
      planPrice: conversion.planPrice,
      revenue: conversion.revenue,
      commission: conversion.commission,
      timestamp: conversion.timestamp,
      clickId: conversion.clickId,
      timeAgo: getTimeAgo(conversion.timestamp)
    }))

    // Format click activities
    const clickActivity = clicks.map(click => ({
      id: `click-${click.id}`,
      type: 'click',
      title: 'New Click',
      description: click.utmCampaign 
        ? `Click from ${click.utmCampaign} campaign`
        : click.utmSource 
          ? `Click from ${click.utmSource}`
          : 'Someone clicked your affiliate link',
      location: click.city ? `${click.city}, ${click.country}` : click.country,
      utmSource: click.utmSource,
      utmMedium: click.utmMedium,
      utmCampaign: click.utmCampaign,
      timestamp: click.timestamp,
      clickId: click.clickId,
      timeAgo: getTimeAgo(click.timestamp)
    }))

    // Combine and sort by timestamp
    const activity = [...conversionActivity, ...clickActivity]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, Math.min(limit, 100))

    // Debug logging
    console.log('📊 Activity API Debug:', {
      affiliateId,
      conversionsCount: conversions.length,
      clicksCount: clicks.length,
      totalActivity: activity.length,
      recentActivity: activity.slice(0, 3).map(a => ({ type: a.type, timestamp: a.timestamp }))
    })

    return NextResponse.json({
      success: true,
      activity,
      count: activity.length
    })

  } catch (error) {
    console.error('Activity API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Helper function to calculate time ago
function getTimeAgo(date: Date): string {
  const now = new Date()
  const seconds = Math.floor((now.getTime() - new Date(date).getTime()) / 1000)

  if (seconds < 60) return 'just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`
  if (seconds < 2592000) return `${Math.floor(seconds / 604800)} weeks ago`
  return `${Math.floor(seconds / 2592000)} months ago`
}


