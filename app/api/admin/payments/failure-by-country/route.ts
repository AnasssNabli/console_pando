import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireStaff } from '@/lib/staffAuth'

// Normalize country names (fix inconsistent data)
const COUNTRY_NAME_NORMALIZE: Record<string, string> = {
  'MA': 'Morocco',
  'DZ': 'Algeria',
  'TN': 'Tunisia',
  'EG': 'Egypt',
  'FR': 'France',
  'ES': 'Spain',
  'US': 'United States',
  'USA': 'United States',
  'UK': 'United Kingdom',
  'GB': 'United Kingdom',
  'DE': 'Germany',
  'IT': 'Italy',
  'BE': 'Belgium',
  'NL': 'Netherlands',
  'CH': 'Switzerland',
  'CA': 'Canada',
  'AE': 'UAE',
  'SA': 'Saudi Arabia',
  'QA': 'Qatar',
  'KW': 'Kuwait',
  'BH': 'Bahrain',
  'OM': 'Oman',
  'JO': 'Jordan',
  'LB': 'Lebanon',
  'SY': 'Syria',
  'IQ': 'Iraq',
  'PS': 'Palestine',
  'LY': 'Libya',
  'SD': 'Sudan',
  'MR': 'Mauritania',
  'SN': 'Senegal',
  'ML': 'Mali',
  'CI': 'Ivory Coast',
  'CM': 'Cameroon',
  'NG': 'Nigeria',
  'GH': 'Ghana',
  'BF': 'Burkina Faso',
  'NE': 'Niger',
  'TG': 'Togo',
  'BJ': 'Benin',
  'GN': 'Guinea',
  'GA': 'Gabon',
  'CG': 'Congo',
  'ZA': 'South Africa',
  'KE': 'Kenya',
  'MX': 'Mexico',
  'BR': 'Brazil',
  'AR': 'Argentina',
  'CO': 'Colombia',
  'CL': 'Chile',
  'PE': 'Peru',
  'IN': 'India',
  'PK': 'Pakistan',
  'BD': 'Bangladesh',
  'ID': 'Indonesia',
  'MY': 'Malaysia',
  'SG': 'Singapore',
  'TH': 'Thailand',
  'VN': 'Vietnam',
  'PH': 'Philippines',
  'JP': 'Japan',
  'KR': 'South Korea',
  'CN': 'China',
  'AU': 'Australia',
  'NZ': 'New Zealand',
  'RU': 'Russia',
  'UA': 'Ukraine',
  'PL': 'Poland',
  'TR': 'Turkey',
  'GR': 'Greece',
  'PT': 'Portugal',
}

// Fallback country code mapping for common countries
const COUNTRY_CODE_MAP: Record<string, string> = {
  'Morocco': 'ma',
  'France': 'fr',
  'United States': 'us',
  'USA': 'us',
  'United Kingdom': 'gb',
  'UK': 'gb',
  'Germany': 'de',
  'Spain': 'es',
  'Italy': 'it',
  'Canada': 'ca',
  'Belgium': 'be',
  'Netherlands': 'nl',
  'Switzerland': 'ch',
  'Algeria': 'dz',
  'Tunisia': 'tn',
  'Egypt': 'eg',
  'Saudi Arabia': 'sa',
  'UAE': 'ae',
  'United Arab Emirates': 'ae',
  'Qatar': 'qa',
  'Kuwait': 'kw',
  'Bahrain': 'bh',
  'Oman': 'om',
  'Jordan': 'jo',
  'Lebanon': 'lb',
  'Iraq': 'iq',
  'Syria': 'sy',
  'Palestine': 'ps',
  'Libya': 'ly',
  'Sudan': 'sd',
  'Mauritania': 'mr',
  'Senegal': 'sn',
  'Mali': 'ml',
  'Ivory Coast': 'ci',
  'Côte d\'Ivoire': 'ci',
  'Cameroon': 'cm',
  'Nigeria': 'ng',
  'Ghana': 'gh',
  'Burkina Faso': 'bf',
  'Niger': 'ne',
  'Togo': 'tg',
  'Benin': 'bj',
  'Guinea': 'gn',
  'Gabon': 'ga',
  'Congo': 'cg',
  'South Africa': 'za',
  'Kenya': 'ke',
  'Tanzania': 'tz',
  'Ethiopia': 'et',
  'Mexico': 'mx',
  'Brazil': 'br',
  'Argentina': 'ar',
  'Colombia': 'co',
  'Chile': 'cl',
  'Peru': 'pe',
  'Venezuela': 've',
  'India': 'in',
  'Pakistan': 'pk',
  'Bangladesh': 'bd',
  'Indonesia': 'id',
  'Malaysia': 'my',
  'Singapore': 'sg',
  'Thailand': 'th',
  'Vietnam': 'vn',
  'Philippines': 'ph',
  'Japan': 'jp',
  'South Korea': 'kr',
  'China': 'cn',
  'Taiwan': 'tw',
  'Hong Kong': 'hk',
  'Australia': 'au',
  'New Zealand': 'nz',
  'Russia': 'ru',
  'Ukraine': 'ua',
  'Poland': 'pl',
  'Turkey': 'tr',
  'Greece': 'gr',
  'Portugal': 'pt',
  'Sweden': 'se',
  'Norway': 'no',
  'Denmark': 'dk',
  'Finland': 'fi',
  'Austria': 'at',
  'Ireland': 'ie',
  'Czech Republic': 'cz',
  'Romania': 'ro',
  'Hungary': 'hu',
}

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireStaff(request)
    if (error) return error

    const { searchParams } = new URL(request.url)
    const range = searchParams.get('range') || '30d'

    // Calculate date range
    const now = new Date()
    let dateFrom: Date | null = null
    let dateTo: Date | null = null

    switch (range) {
      case 'today':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        break
      case 'yesterday':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        break
      case 'this_week': {
        const dayOfWeek = now.getDay()
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday)
        break
      }
      case 'last_week': {
        const dayOfWeek = now.getDay()
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday - 7)
        dateTo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday)
        break
      }
      case '7d':
        dateFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case 'this_month':
        dateFrom = new Date(now.getFullYear(), now.getMonth(), 1)
        break
      case 'last_month':
        dateFrom = new Date(now.getFullYear(), now.getMonth() - 1, 1)
        dateTo = new Date(now.getFullYear(), now.getMonth(), 1)
        break
      case '30d':
        dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        break
      case '90d':
        dateFrom = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
        break
      case 'this_year':
        dateFrom = new Date(now.getFullYear(), 0, 1)
        break
      case 'all':
        dateFrom = null
        break
      default:
        dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    }

    // Build date filter
    const dateFilter: any = {}
    if (dateFrom) dateFilter.gte = dateFrom
    if (dateTo) dateFilter.lte = dateTo

    const payments = await prisma.billing_payments.findMany({
      where: {
        ...(dateFrom || dateTo ? { created_at: dateFilter } : {}),
      },
      select: {
        user_id: true,
        entry_type: true,
        status: true,
        amount_cents: true,
        metadata: true,
      },
    })

    const userIds = [...new Set(payments.map((payment) => payment.user_id))]
    const users = userIds.length > 0
      ? await prisma.users.findMany({
          where: { id: { in: userIds } },
          select: {
            id: true,
            country: true,
            country_code: true,
          },
        })
      : []

    const userMap = new Map(users.map((user) => [user.id, user]))

    // Aggregate by country
    const countryStats: Record<string, { total: number; failed: number; income: number; country_code: string | null }> = {}

    payments.forEach(payment => {
      const user = userMap.get(payment.user_id)
      let country = user?.country || user?.country_code || 'Unknown'
      const countryCode = user?.country_code || null
      const normalizedStatus =
        payment.entry_type === 'refund'
          ? 'refunded'
          : payment.status === 'paid'
            ? 'succeeded'
            : payment.status

      // Normalize country name (fix MA -> Morocco, etc.)
      country = COUNTRY_NAME_NORMALIZE[country] || country

      if (!countryStats[country]) {
        countryStats[country] = { total: 0, failed: 0, income: 0, country_code: countryCode }
      }
      countryStats[country].total++
      if (normalizedStatus === 'failed') {
        countryStats[country].failed++
      } else if (normalizedStatus === 'succeeded' && payment.entry_type !== 'refund') {
        const netCents = payment.metadata?.net_cents ?? payment.metadata?.net_received_cents
        const netAmount =
          typeof netCents === 'number'
            ? Math.abs(netCents) / 100
            : Math.abs(payment.amount_cents || 0) / 100
        countryStats[country].income += netAmount
      }
    })

    // Convert to array and calculate percentage
    // Sort by number of failed transactions (volume) - shows where we're losing most money
    const result = Object.entries(countryStats)
      .map(([country, stats]) => {
        // Use database country_code, or fallback to our mapping
        let code = stats.country_code?.toLowerCase() || COUNTRY_CODE_MAP[country] || null
        return {
          country,
          country_code: code,
          total: stats.total,
          failed: stats.failed,
          succeeded: stats.total - stats.failed,
          income: Math.round(stats.income * 100) / 100, // Round to 2 decimals
          failureRate: stats.total > 0 ? Math.round((stats.failed / stats.total) * 100 * 10) / 10 : 0,
        }
      })
      .filter(item => item.failed >= 3) // Only show countries with at least 3 failed transactions
      .sort((a, b) => b.failed - a.failed) // Sort by number of failed transactions
      .slice(0, 15) // Top 15 countries

    return NextResponse.json({
      success: true,
      data: result,
    })
  } catch (err) {
    console.error('Failure by country API error:', err)
    return NextResponse.json({ success: false, error: 'Failed to load data' }, { status: 500 })
  }
}

