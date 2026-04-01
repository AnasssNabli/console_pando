// Country name to ISO code mapping
const COUNTRY_NAME_TO_CODE: Record<string, string> = {
  'morocco': 'MA',
  'algeria': 'DZ',
  'tunisia': 'TN',
  'france': 'FR',
  'united states': 'US',
  'usa': 'US',
  'united kingdom': 'GB',
  'uk': 'GB',
  'germany': 'DE',
  'spain': 'ES',
  'italy': 'IT',
  'netherlands': 'NL',
  'belgium': 'BE',
  'canada': 'CA',
  'australia': 'AU',
  'united arab emirates': 'AE',
  'uae': 'AE',
  'saudi arabia': 'SA',
  'egypt': 'EG',
  'hong kong': 'HK',
  'singapore': 'SG',
  'japan': 'JP',
  'china': 'CN',
  'india': 'IN',
  'brazil': 'BR',
  'mexico': 'MX',
  'portugal': 'PT',
  'poland': 'PL',
  'sweden': 'SE',
  'norway': 'NO',
  'denmark': 'DK',
  'finland': 'FI',
  'switzerland': 'CH',
  'austria': 'AT',
  'ireland': 'IE',
  'new zealand': 'NZ',
  'south africa': 'ZA',
  'turkey': 'TR',
  'russia': 'RU',
  'ukraine': 'UA',
  'greece': 'GR',
  'czech republic': 'CZ',
  'romania': 'RO',
  'hungary': 'HU',
  'israel': 'IL',
  'jordan': 'JO',
  'lebanon': 'LB',
  'kuwait': 'KW',
  'qatar': 'QA',
  'bahrain': 'BH',
  'oman': 'OM',
  'pakistan': 'PK',
  'bangladesh': 'BD',
  'vietnam': 'VN',
  'thailand': 'TH',
  'malaysia': 'MY',
  'indonesia': 'ID',
  'philippines': 'PH',
  'south korea': 'KR',
  'korea': 'KR',
  'taiwan': 'TW',
  'argentina': 'AR',
  'chile': 'CL',
  'colombia': 'CO',
  'peru': 'PE',
  'nigeria': 'NG',
  'kenya': 'KE',
  'ghana': 'GH',
  'senegal': 'SN',
  'ivory coast': 'CI',
  'cameroon': 'CM',
  'libya': 'LY',
  'iraq': 'IQ',
  'syria': 'SY',
  'yemen': 'YE',
  'afghanistan': 'AF',
  'nepal': 'NP',
  'sri lanka': 'LK',
}

/**
 * Convert country name to ISO 3166-1 alpha-2 country code
 * @param country - Country name or code
 * @returns 2-letter country code or null
 */
export function getCountryCode(country: string | null): string | null {
  if (!country) return null
  
  // If it's already a 2-letter code (uppercase), return it
  if (/^[A-Z]{2}$/.test(country.trim())) {
    return country.trim().toUpperCase()
  }
  
  // Try to match country name (case-insensitive)
  const normalized = country.trim().toLowerCase()
  return COUNTRY_NAME_TO_CODE[normalized] || null
}




