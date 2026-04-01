const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')
const { randomUUID } = require('crypto')

const prisma = new PrismaClient()

// Country name to ISO code mapping (same as lib/countryCode.ts)
const COUNTRY_NAME_TO_CODE = {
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
  'sri lanka': 'LK'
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

// Parse SQL INSERT statement for users
function parseUserInsert(line) {
  // Extract VALUES part
  const valuesMatch = line.match(/VALUES\s*\(([^)]+)\)/)
  if (!valuesMatch) return null

  const valuesStr = valuesMatch[1]
  
  // Parse values - field order: country, createdAt, email, email_verification_expires, email_verification_token, email_verified, failed_login_attempts, id, ip_address, locked_until, metadata, password, password_reset_expires, password_reset_token, phone, role, updatedAt, username
  const values = []
  let current = ''
  let inQuotes = false
  let quoteChar = null
  let inJson = false
  let jsonDepth = 0

  for (let i = 0; i < valuesStr.length; i++) {
    const char = valuesStr[i]

    if (!inQuotes && char === 'N' && valuesStr.substr(i, 4) === 'NULL') {
      values.push(null)
      i += 3
      if (valuesStr[i + 1] === ',') i++
      continue
    }

    if ((char === '"' || char === "'") && !inQuotes) {
      inQuotes = true
      quoteChar = char
      continue
    }

    if (inQuotes && char === quoteChar && (i === 0 || valuesStr[i - 1] !== '\\')) {
      inQuotes = false
      quoteChar = null
      
      // Check if this is JSON metadata
      if (current.trim().startsWith('{') && current.trim().endsWith('}')) {
        try {
          values.push(JSON.parse(current))
        } catch (e) {
          values.push(current)
        }
      } else {
        values.push(current)
      }
      current = ''
      if (valuesStr[i + 1] === ',') i++
      continue
    }

    if (inQuotes) {
      current += char
      continue
    }

    if (char === ',') {
      if (current.trim()) {
        const trimmed = current.trim()
        if (trimmed === 'true') {
          values.push(true)
        } else if (trimmed === 'false') {
          values.push(false)
        } else if (/^-?\d+$/.test(trimmed)) {
          values.push(parseInt(trimmed, 10))
        } else if (/^-?\d+\.\d+$/.test(trimmed)) {
          values.push(parseFloat(trimmed))
        } else {
          values.push(trimmed)
        }
      }
      current = ''
      continue
    }

    if (char !== ' ' || current.trim()) {
      current += char
    }
  }

  if (current.trim()) {
    const trimmed = current.trim()
    if (trimmed === 'true') {
      values.push(true)
    } else if (trimmed === 'false') {
      values.push(false)
    } else if (/^-?\d+$/.test(trimmed)) {
      values.push(parseInt(trimmed, 10))
    } else if (/^-?\d+\.\d+$/.test(trimmed)) {
      values.push(parseFloat(trimmed))
    } else {
      values.push(trimmed)
    }
  }

  // Map to field order: country, createdAt, email, email_verification_expires, email_verification_token, email_verified, failed_login_attempts, id, ip_address, locked_until, metadata, password, password_reset_expires, password_reset_token, phone, role, updatedAt, username
  const metadata = values[10] || {}
  const qunvertClickId = metadata && typeof metadata === 'object' ? metadata.qunvert_click_id : null

  return {
    email: values[2],
    name: metadata?.fullName || values[17] || null, // username as fallback
    phone: values[14] || null,
    country: values[0] || null,
    click_id: qunvertClickId || null,
    createdAt: values[1] ? new Date(values[1]) : new Date(),
    updatedAt: values[16] ? new Date(values[16]) : new Date(),
    metadata: metadata
  }
}

async function main() {
  try {
    console.log('📊 Starting users to clients import...')

    const sqlPath = path.join(__dirname, '../.cursor/commands/core-tables.sql')
    
    if (!fs.existsSync(sqlPath)) {
      console.error('❌ Error: core-tables.sql not found')
      process.exit(1)
    }

    console.log('📖 Reading SQL file...')
    const sqlContent = fs.readFileSync(sqlPath, 'utf-8')
    const lines = sqlContent.split('\n')

    // Extract user INSERT statements
    const userLines = lines.filter(line => line.startsWith('INSERT INTO "users"'))
    console.log(`📋 Found ${userLines.length} user records`)

    let imported = 0
    let updated = 0
    let skipped = 0
    let errors = 0

    for (const line of userLines) {
      try {
        const userData = parseUserInsert(line)
        if (!userData || !userData.email) {
          skipped++
          continue
        }

        // Find existing client by email
        const existingClient = await prisma.clients.findFirst({
          where: { email: userData.email.toLowerCase() }
        })

        // Check if click_id exists in clicks table
        let validClickId = null
        if (userData.click_id) {
          const clickExists = await prisma.clicks.findUnique({
            where: { clickId: userData.click_id },
            select: { clickId: true }
          })
          if (clickExists) {
            validClickId = userData.click_id
          }
        }

        if (existingClient) {
          // Update existing client
          const updateCountry = userData.country || existingClient.country
          const updateData = {
            name: userData.name || existingClient.name,
            whatsapp: userData.phone || existingClient.whatsapp,
            country: updateCountry,
            country_code: getCountryCode(updateCountry),
            metadata: userData.metadata || existingClient.metadata
          }
          
          // Only set updated_at if it's a valid date
          if (userData.updatedAt && !isNaN(userData.updatedAt.getTime())) {
            updateData.updated_at = userData.updatedAt
          }
          
          // Only update click_id if we have a valid one
          if (validClickId !== null) {
            updateData.click_id = validClickId
          } else if (userData.click_id && !existingClient.click_id) {
            // Try to keep existing click_id if userData doesn't have a valid one
            // Don't set click_id if it doesn't exist in clicks table
          }
          
          await prisma.clients.update({
            where: { id: existingClient.id },
            data: updateData
          })
          updated++
          if (updated % 50 === 0) {
            console.log(`  ✅ Updated ${updated} clients...`)
          }
        } else {
          // Create new client
          await prisma.clients.create({
            data: {
              id: randomUUID(),
              email: userData.email.toLowerCase(),
              name: userData.name,
              whatsapp: userData.phone,
              country: userData.country,
              country_code: getCountryCode(userData.country),
              click_id: validClickId,
              install_date: userData.createdAt,
              metadata: userData.metadata,
              created_at: userData.createdAt,
              updated_at: userData.updatedAt
            }
          })
          imported++
          if (imported % 50 === 0) {
            console.log(`  ✅ Imported ${imported} clients...`)
          }
        }
      } catch (err) {
        errors++
        if (errors <= 5) {
          console.error(`  ⚠️  Error: ${err.message}`)
        }
      }
    }

    console.log(`\n✅ Import completed!`)
    console.log(`   📊 Imported: ${imported} new clients`)
    console.log(`   🔄 Updated: ${updated} existing clients`)
    console.log(`   ⏭️  Skipped: ${skipped}`)
    console.log(`   ⚠️  Errors: ${errors}`)
    
    // Verify
    const totalCount = await prisma.clients.count()
    const withClickId = await prisma.clients.count({
      where: { click_id: { not: null } }
    })
    console.log(`   📈 Total clients: ${totalCount}`)
    console.log(`   📈 Clients with click_id: ${withClickId}`)

  } catch (error) {
    console.error('❌ Import failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()

