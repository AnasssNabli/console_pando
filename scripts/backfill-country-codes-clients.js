const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

// Country name to ISO code mapping
const COUNTRY_NAME_TO_CODE = {
  'morocco': 'MA',
  'algeria': 'DZ',
  'france': 'FR',
  'united states': 'US',
  'united kingdom': 'GB',
  'germany': 'DE',
  'spain': 'ES',
  'italy': 'IT',
  'canada': 'CA',
  'belgium': 'BE',
  'netherlands': 'NL',
  'switzerland': 'CH',
  'saudi arabia': 'SA',
  'uae': 'AE',
  'qatar': 'QA',
  'kuwait': 'KW',
  'egypt': 'EG',
  'tunisia': 'TN',
  'lebanon': 'LB',
  'jordan': 'JO',
  'sweden': 'SE',
  'norway': 'NO',
  'denmark': 'DK',
  'finland': 'FI',
  'portugal': 'PT',
  'poland': 'PL',
  'turkey': 'TR',
  'india': 'IN',
  'brazil': 'BR',
  'mexico': 'MX',
  'argentina': 'AR',
  'colombia': 'CO',
  'bahrain': 'BH',
  'oman': 'OM',
  'libya': 'LY',
  'sudan': 'SD',
  'iraq': 'IQ',
  'syria': 'SY',
  'yemen': 'YE',
  'palestine': 'PS',
  'hong kong': 'HK',
  'singapore': 'SG',
  'malaysia': 'MY',
  'indonesia': 'ID'
}

function getCountryCode(country) {
  if (!country) return null
  
  // If it's already a 2-letter code (uppercase), return it
  if (/^[A-Z]{2}$/.test(country.trim())) {
    return country.trim().toUpperCase()
  }
  
  // Try to match country name (case-insensitive)
  const normalized = country.trim().toLowerCase()
  return COUNTRY_NAME_TO_CODE[normalized] || null
}

async function main() {
  try {
    console.log('📊 Starting country code backfill for clients...')
    
    // Get all clients
    const clients = await prisma.clients.findMany({
      where: {
        OR: [
          { country_code: null },
          { country: { not: null }, country_code: null }
        ]
      },
      select: {
        id: true,
        country: true,
        country_code: true
      }
    })
    
    console.log(`📋 Found ${clients.length} clients to process`)
    
    let updated = 0
    let skipped = 0
    let errors = 0
    
    for (const client of clients) {
      try {
        // Skip if already has country_code and no country
        if (client.country_code && !client.country) {
          skipped++
          continue
        }
        
        // If no country, skip
        if (!client.country) {
          skipped++
          continue
        }
        
        // Convert country to country_code
        const countryCode = getCountryCode(client.country)
        
        // Only update if we got a country code
        if (countryCode) {
          await prisma.clients.update({
            where: { id: client.id },
            data: { country_code: countryCode }
          })
          updated++
          
          if (updated % 100 === 0) {
            console.log(`  ✅ Updated ${updated} clients...`)
          }
        } else {
          skipped++
        }
      } catch (err) {
        errors++
        if (errors <= 5) {
          console.error(`  ⚠️  Error updating client ${client.id}:`, err.message)
        }
      }
    }
    
    console.log(`\n✅ Backfill completed!`)
    console.log(`   📊 Updated: ${updated} clients`)
    console.log(`   ⏭️  Skipped: ${skipped} (no country or already has code)`)
    console.log(`   ⚠️  Errors: ${errors}`)
    
    // Verify
    const totalWithCode = await prisma.clients.count({
      where: { country_code: { not: null } }
    })
    const totalWithCountry = await prisma.clients.count({
      where: { country: { not: null } }
    })
    console.log(`   📈 Total clients with country_code: ${totalWithCode}`)
    console.log(`   📈 Total clients with country: ${totalWithCountry}`)
    
  } catch (error) {
    console.error('❌ Backfill failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()

