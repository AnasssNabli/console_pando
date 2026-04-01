import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { extractIPFromRequest, getLocationFromIP } from '@/lib/geoip'
import { getCountryCode } from '@/lib/countryCode'
import { randomUUID } from 'crypto'

const phoneToCountry: Record<string, string> = {
  '212': 'MA', '213': 'DZ', '216': 'TN', '218': 'LY', '20': 'EG',
  '966': 'SA', '971': 'AE', '974': 'QA', '965': 'KW', '973': 'BH', '968': 'OM',
  '33': 'FR', '1': 'US', '44': 'GB', '49': 'DE', '34': 'ES', '39': 'IT',
  '32': 'BE', '31': 'NL', '41': 'CH', '46': 'SE', '90': 'TR',
  '852': 'HK', '65': 'SG', '60': 'MY', '62': 'ID', '91': 'IN',
  '961': 'LB', '962': 'JO', '963': 'SY', '964': 'IQ', '967': 'YE', '970': 'PS'
}

function getCountryFromPhone(phone: string | null): string | null {
  if (!phone) return null
  const cleaned = phone.replace(/[^0-9]/g, '')
  for (const prefix of Object.keys(phoneToCountry).sort((a, b) => b.length - a.length)) {
    if (cleaned.startsWith(prefix)) return phoneToCountry[prefix]
  }
  return null
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
}

function jsonResponse(data: any, status: number = 200) {
  return NextResponse.json(data, { status, headers: corsHeaders })
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function resolveAffiliate(idOrSlug: string) {
  if (UUID_REGEX.test(idOrSlug)) {
    return prisma.affiliates.findUnique({ where: { id: idOrSlug } })
  }
  return prisma.affiliates.findFirst({
    where: { slug: { equals: idOrSlug, mode: 'insensitive' } }
  })
}

async function getAffiliatePixels(affiliateId: string | null) {
  if (!affiliateId) return null
  
  try {
    const pixels = await prisma.pixels.findMany({
      where: {
        affiliate_id: affiliateId,
        is_enabled: true
      },
      select: {
        platform: true,
        pixel_id: true
      }
    })
    
    if (pixels.length === 0) return null
    
    const pixelMap: Record<string, string> = {}
    for (const p of pixels) {
      pixelMap[p.platform] = p.pixel_id
    }
    return pixelMap
  } catch (error) {
    console.error('Error fetching affiliate pixels:', error)
    return null
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    const {
      type,
      affiliateId,
      clickId,
      deviceFingerprint,
      utmSource,
      utmMedium,
      utmCampaign,
      utmTerm,
      utmContent,
      userAgent,
      screenResolution,
      language,
      platform,
      referrerUrl,
      landingUrl,
      planName,
      revenue,
      userEmail,
      whatsapp
    } = body

    if (!type) {
      return jsonResponse({ error: 'Missing required field: type' }, 400)
    }

    if (!['visit', 'install', 'active_plan'].includes(type)) {
      console.error('Invalid event type received:', type, 'Full body:', JSON.stringify(body))
      return jsonResponse({ error: `Invalid event type "${type}". Must be: visit, install, or active_plan` }, 400)
    }

    let resolvedAffiliateId = affiliateId
    let affiliate = null
    let isOrganic = false

    if (type === 'install' || type === 'active_plan') {
      if (!resolvedAffiliateId && clickId) {
        const click = await prisma.clicks.findUnique({
          where: { click_id: clickId },
          select: { affiliate_id: true }
        })
        if (click) {
          resolvedAffiliateId = click.affiliate_id
        }
      }

      if (!resolvedAffiliateId) {
        isOrganic = true
      } else {
        affiliate = await resolveAffiliate(resolvedAffiliateId)
        if (!affiliate) {
          isOrganic = true
          resolvedAffiliateId = null
        } else {
          resolvedAffiliateId = affiliate.id
        }
      }
    } else {
      if (resolvedAffiliateId) {
        affiliate = await resolveAffiliate(resolvedAffiliateId)

        if (!affiliate) {
          console.log('Visit with unknown affiliateId, treating as organic:', resolvedAffiliateId)
          resolvedAffiliateId = null
          isOrganic = true
        } else {
          resolvedAffiliateId = affiliate.id
        }
      } else {
        isOrganic = true
      }
    }

    const ipAddress = extractIPFromRequest(request)
    const location = ipAddress ? await getLocationFromIP(ipAddress) : { country: null, region: null, city: null }

    if (type === 'visit') {
      if (clickId) {
        const existingClick = await prisma.clicks.findUnique({
          where: { click_id: clickId }
        })

        if (existingClick) {
          await prisma.clicks.update({
            where: { click_id: clickId },
            data: { created_at: new Date() }
          })
          
          const pixels = await getAffiliatePixels(existingClick.affiliate_id)
          
          return jsonResponse({
            success: true,
            message: 'Visit refreshed',
            clickId: existingClick.click_id,
            isOrganic: existingClick.is_organic,
            pixels
          })
        }
      }

      const newClickId = clickId || `click_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      console.log('Creating click:', { clickId: newClickId, isOrganic, affiliateId: resolvedAffiliateId, country: location.country })
      const click = await prisma.clicks.create({
        data: {
          id: randomUUID(),
          affiliate_id: resolvedAffiliateId || null,
          is_organic: isOrganic,
          click_id: newClickId,
          utm_source: utmSource,
          utm_medium: utmMedium,
          utm_campaign: utmCampaign,
          utm_term: utmTerm,
          utm_content: utmContent,
          device_fingerprint: deviceFingerprint,
          user_agent: userAgent,
          screen_resolution: screenResolution,
          language,
          platform,
          ip_address: ipAddress,
          country: location.country,
          region: location.region,
          city: location.city,
          referrer_url: referrerUrl,
          landing_url: landingUrl
        }
      })

      console.log('Click created successfully:', click.click_id)
      
      const pixels = await getAffiliatePixels(resolvedAffiliateId)
      
      return jsonResponse({
        success: true,
        message: 'Visit tracked successfully',
        clickId: click.click_id,
        isOrganic,
        pixels
      })
    }

    if (type === 'install' || type === 'active_plan') {
      let click = null
      if (clickId) {
        click = await prisma.clicks.findUnique({
          where: { click_id: clickId }
        })
      }

      let commission = 0
      if (type === 'active_plan' && revenue && affiliate) {
        commission = (revenue * affiliate.commission_rate) / 100
      }

      const conversion = await prisma.conversions.create({
        data: {
          id: randomUUID(),
          affiliate_id: resolvedAffiliateId || null,
          click_id: click ? clickId : null,
          type,
          plan_name: planName || null,
          plan_price: type === 'active_plan' ? revenue : null,
          revenue: revenue || 0,
          commission,
          user_email: userEmail || null,
          is_organic: isOrganic
        }
      })

      if (userEmail) {
        try {
          const existingClient = await prisma.users.findFirst({
            where: { email: userEmail.toLowerCase() }
          })

          if (existingClient) {
            const updateData: any = {}
            
            if (!existingClient.click_id && clickId) {
              updateData.click_id = clickId
            }
            
            if (!existingClient.country) {
              const newCountry = click?.country || getCountryFromPhone(whatsapp)
              if (newCountry) {
                updateData.country = newCountry
                updateData.country_code = getCountryCode(newCountry)
              }
            }
            
            if (Object.keys(updateData).length > 0) {
              await prisma.users.update({
                where: { id: existingClient.id },
                data: updateData
              })
            }
          }
        } catch (clientError) {
          console.error('Error updating client:', clientError)
        }
      }

      const pixels = await getAffiliatePixels(resolvedAffiliateId)
      
      return jsonResponse({
        success: true,
        message: `${type} tracked successfully`,
        conversionId: conversion.id,
        isOrganic,
        commission: type === 'active_plan' && !isOrganic ? commission : undefined,
        pixels
      })
    }

    return jsonResponse({ error: 'Invalid event type' }, 400)

  } catch (error) {
    console.error('Track API error:', error)
    return jsonResponse({ error: 'Internal server error' }, 500)
  }
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  })
}
