/**
 * IP Geolocation utilities
 * Uses ip-api.com for free IP to location lookup
 */

interface GeoLocation {
  country: string | null      // 2-letter country code (e.g., "MA", "US")
  countryName: string | null  // Full country name (e.g., "Morocco", "United States")
  region: string | null
  city: string | null
}

/**
 * Get country from IP address using ip-api.com
 * Free tier: 45 requests per minute
 */
export async function getLocationFromIP(ipAddress: string): Promise<GeoLocation> {
  // Default return value
  const defaultLocation: GeoLocation = {
    country: null,
    countryName: null,
    region: null,
    city: null
  }

  if (!ipAddress || ipAddress === '127.0.0.1' || ipAddress === '::1') {
    return defaultLocation
  }

  try {
    // Use ip-api.com free API - request countryCode for flag emojis
    const response = await fetch(`http://ip-api.com/json/${ipAddress}?fields=status,countryCode,country,regionName,city`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      },
      // Add timeout
      signal: AbortSignal.timeout(3000)
    })

    if (!response.ok) {
      console.warn('GeoIP lookup failed:', response.status)
      return defaultLocation
    }

    const data = await response.json()

    if (data.status === 'success') {
      return {
        country: data.countryCode || null,  // 2-letter code for flags
        countryName: data.country || null,  // Full name for display
        region: data.regionName || null,
        city: data.city || null
      }
    }

    return defaultLocation

  } catch (error) {
    console.warn('GeoIP lookup error:', error)
    return defaultLocation
  }
}

/**
 * Extract real IP from request headers
 * Handles proxy headers like x-forwarded-for, x-real-ip
 */
export function extractIPFromRequest(request: Request): string | null {
  // Check common proxy headers
  const xForwardedFor = request.headers.get('x-forwarded-for')
  const xRealIp = request.headers.get('x-real-ip')
  const cfConnectingIp = request.headers.get('cf-connecting-ip') // Cloudflare

  // x-forwarded-for can contain multiple IPs, use the first one
  if (xForwardedFor) {
    const ips = xForwardedFor.split(',')
    return ips[0].trim()
  }

  if (xRealIp) {
    return xRealIp.trim()
  }

  if (cfConnectingIp) {
    return cfConnectingIp.trim()
  }

  return null
}


