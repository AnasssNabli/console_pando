import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'
import { getCountryCode } from '@/lib/countryCode'

export async function GET(request: Request) {
  try {
    const { error, staff } = await requireStaff(request)
    if (error) return error

    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '50')

    // Get recent activities across all affiliates
    const [recentClicks, recentConversions, recentTransactions] = await Promise.all([
      // Recent clicks
      prisma.clicks.findMany({
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          affiliates: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      }),

      // Recent conversions (include click for location data)
      prisma.conversions.findMany({
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          affiliates: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          clicks: {
            select: {
              country: true,
              city: true
            }
          }
        }
      }),

      // Recent transactions
      prisma.stripe_transactions.findMany({
        take: limit,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          amount_usd: true,
          status: true,
          created_at: true,
          user_email: true,
          user_country: true,
          stripe_customer_id: true,
          country_code: true,
          raw_payload: true
        }
      })
    ])

    // Combine and format activities
    const activities: any[] = []

    // Add clicks
    recentClicks.forEach((click) => {
      // Ensure country is a code, not a name
      let countryCode = click.country
      if (countryCode && countryCode.length > 2) {
        countryCode = getCountryCode(countryCode) || countryCode
      }
      
      activities.push({
        id: `click-${click.id}`,
        type: 'click',
        title: `New visitor`,
        description: click.affiliates ? `Via ${click.affiliates.name}` : (click.is_organic ? 'Organic' : 'Direct'),
        location: countryCode || 'Unknown',
        city: click.city,
        ip: click.ip_address,
        timestamp: click.created_at,
        affiliate: click.affiliates,
        icon: 'solar:cursor-bold-duotone',
        color: 'blue'
      })
    })

    // Add conversions (with location from linked click)
    recentConversions.forEach((conversion) => {
      // Ensure country is a code, not a name
      let countryCode = conversion.clicks?.country || null
      if (countryCode && countryCode.length > 2) {
        countryCode = getCountryCode(countryCode) || countryCode
      }
      
      activities.push({
        id: `conversion-${conversion.id}`,
        type: conversion.type,
        title: `New ${conversion.type}`,
        description: conversion.affiliates ? `By ${conversion.affiliates.name}` : 'Organic',
        location: countryCode || null,
        city: conversion.clicks?.city || null,
        timestamp: conversion.created_at,
        affiliate: conversion.affiliates,
        icon: conversion.type === 'install' 
          ? 'solar:download-minimalistic-bold-duotone' 
          : 'solar:star-bold-duotone',
        color: conversion.type === 'install' ? 'green' : 'primary'
      })
    })

    // Get all transaction emails and stripe_customer_ids for client lookup
    const transactionEmails = new Set<string>()
    const transactionCustomerIds = new Set<string>()
    recentTransactions.forEach((t: any) => {
      if (t.user_email) transactionEmails.add(t.user_email.toLowerCase())
      if (t.stripe_customer_id) transactionCustomerIds.add(t.stripe_customer_id)
    })

    // Fetch clients by email
    const clientsByEmail = transactionEmails.size > 0
      ? await prisma.users.findMany({
          where: { email: { in: Array.from(transactionEmails) } },
          select: { email: true, country_code: true }
        })
      : []
    const emailToClientMap = new Map(
      clientsByEmail.map(c => [c.email.toLowerCase(), c])
    )

    // Look up users by stripe_customer_id for country code
    const customerIdToUser = new Map<string, any>()
    if (transactionCustomerIds.size > 0) {
      const usersByCustomer = await prisma.users.findMany({
        where: { stripe_customer_id: { in: Array.from(transactionCustomerIds) } },
        select: { stripe_customer_id: true, country_code: true }
      })
      usersByCustomer.forEach(u => {
        if (u.stripe_customer_id) customerIdToUser.set(u.stripe_customer_id, u)
      })
    }

    // Add transactions
    recentTransactions.forEach((transaction: any) => {
      // Priority 1: Use country_code from clients table (via email or stripe_customer_id)
      let countryCode = transaction.country_code || null
      
      if (!countryCode && transaction.user_email) {
        const client = emailToClientMap.get(transaction.user_email.toLowerCase())
        if (client?.country_code) {
          countryCode = client.country_code
        }
      }
      
      if (!countryCode && transaction.stripe_customer_id) {
        const user = customerIdToUser.get(transaction.stripe_customer_id)
        if (user?.country_code) {
          countryCode = user.country_code
        }
      }
      
      // Priority 2: Use user_country if it's a 2-letter code
      if (!countryCode && transaction.user_country && transaction.user_country.length === 2) {
        countryCode = transaction.user_country
      }
      
      // Priority 3: Fallback to raw_payload
      let country = countryCode || transaction.user_country || 'Unknown'
      let city = null
      
      if (country === 'Unknown' || !countryCode) {
        try {
          const payload = typeof transaction.raw_payload === 'string' 
            ? JSON.parse(transaction.raw_payload) 
            : transaction.raw_payload
          const payloadCountry = payload?.billing_details?.address?.country
          if (payloadCountry) {
            if (payloadCountry.length === 2) {
              // Already a code
              countryCode = payloadCountry.toUpperCase()
              country = countryCode
            } else {
              // It's a country name, convert it to code
              const convertedCode = getCountryCode(payloadCountry)
              if (convertedCode) {
                countryCode = convertedCode
                country = countryCode
              } else {
                country = payloadCountry
              }
            }
          }
          city = payload?.billing_details?.address?.city || null
        } catch (e) {
          // Ignore parse errors
        }
      } else {
        country = countryCode
      }

      // Ensure we always use a country code, not a country name
      let finalLocation: string | null = countryCode
      
      // If we still don't have a code, try to convert from country name
      if (!finalLocation || finalLocation === 'Unknown') {
        if (country && country !== 'Unknown') {
          // First check if country is already a 2-letter code
          if (country.length === 2 && /^[A-Z]{2}$/i.test(country)) {
            finalLocation = country.toUpperCase()
          } else {
            // Convert country name to code
            const convertedCode = getCountryCode(country)
            if (convertedCode) {
              finalLocation = convertedCode
            } else {
              // If conversion fails, return Unknown (don't use country name)
              finalLocation = 'Unknown'
            }
          }
        } else {
          finalLocation = 'Unknown'
        }
      }
      
      activities.push({
        id: `transaction-${transaction.id}`,
        type: 'payment',
        title: `Payment ${transaction.status}`,
        description: `$${transaction.amount_usd?.toFixed(2) || '0.00'}`,
        location: finalLocation, // Always use country code for flag
        city: city,
        amount: transaction.amount_usd,
        timestamp: transaction.created_at,
        icon: 'solar:dollar-bold-duotone',
        color: transaction.status === 'succeeded' ? 'green' : 'orange'
      })
    })

    // Sort by timestamp (most recent first)
    activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

    // Get live stats
    const now = new Date()
    const last5Minutes = new Date(now.getTime() - 5 * 60 * 1000)
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const [liveVisitors, activeCountries, todayStats, paidClientsCount] = await Promise.all([
      prisma.clicks.count({
        where: {
          created_at: {
            gte: last5Minutes
          }
        }
      }),

      prisma.clicks.groupBy({
        by: ['country'],
        where: {
          created_at: {
            gte: last24Hours
          },
          country: {
            not: null
          }
        },
        _count: {
          country: true
        },
        orderBy: {
          _count: {
            country: 'desc'
          }
        },
        take: 10
      }),

      Promise.all([
        prisma.clicks.count({
          where: {
            created_at: {
              gte: todayStart
            }
          }
        }),
        prisma.conversions.count({
          where: {
            created_at: {
              gte: todayStart
            }
          }
        }),
        (async () => {
          const result = await prisma.stripe_transactions.aggregate({
            where: {
              created_at: { gte: todayStart },
              status: { in: ['succeeded', 'paid'] }
            },
            _sum: { net_amount_usd: true }
          })
          return result._sum.net_amount_usd || 0
        })()
      ]),

      (async () => {
        const result = await prisma.stripe_transactions.findMany({
          where: {
            status: { in: ['succeeded', 'paid'] },
            amount_usd: { gt: 0 },
            user_email: { not: null },
          },
          select: { user_email: true },
          distinct: ['user_email'],
        })
        return result.length
      })()
    ])

    const [todayClicks, todayConversions, todayRevenue] = todayStats as [number, number, number]

    // Format active countries
    const formattedCountries = activeCountries.map(c => ({
      country: c.country,
      count: c._count.country
    }))

    return NextResponse.json({
      success: true,
      activities: activities.slice(0, limit),
      stats: {
        liveVisitors: liveVisitors,
        paidClients: paidClientsCount,
        activeCountries: formattedCountries,
        today: {
          clicks: todayClicks,
          conversions: todayConversions,
          revenue: todayRevenue
        }
      }
    })
  } catch (error) {
    console.error('Error fetching global activity:', error)
    
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch activity data',
      activities: [],
      stats: {
        liveVisitors: 0,
        activeCountries: [],
        today: {
          clicks: 0,
          conversions: 0,
          revenue: 0
        }
      }
    }, { status: 500 })
  }
}
