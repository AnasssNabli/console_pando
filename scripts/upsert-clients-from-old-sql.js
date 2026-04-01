const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')
const { randomUUID } = require('crypto')

const prisma = new PrismaClient()

// Country name to ISO code mapping (same as lib/countryCode.ts)
const COUNTRY_NAME_TO_CODE = {
  'morocco': 'MA', 'algeria': 'DZ', 'france': 'FR', 'united states': 'US',
  'united kingdom': 'GB', 'germany': 'DE', 'spain': 'ES', 'italy': 'IT',
  'canada': 'CA', 'belgium': 'BE', 'netherlands': 'NL', 'switzerland': 'CH',
  'saudi arabia': 'SA', 'uae': 'AE', 'qatar': 'QA', 'kuwait': 'KW',
  'egypt': 'EG', 'tunisia': 'TN', 'lebanon': 'LB', 'jordan': 'JO',
  'sweden': 'SE', 'norway': 'NO', 'denmark': 'DK', 'finland': 'FI',
  'portugal': 'PT', 'poland': 'PL', 'turkey': 'TR', 'india': 'IN',
  'brazil': 'BR', 'mexico': 'MX', 'argentina': 'AR', 'colombia': 'CO',
  'bahrain': 'BH', 'oman': 'OM', 'libya': 'LY', 'sudan': 'SD',
  'iraq': 'IQ', 'syria': 'SY', 'yemen': 'YE', 'palestine': 'PS',
  'hong kong': 'HK', 'singapore': 'SG', 'malaysia': 'MY', 'indonesia': 'ID'
}

function getCountryCode(country) {
  if (!country) return null
  if (/^[A-Z]{2}$/.test(country.trim())) {
    return country.trim().toUpperCase()
  }
  return COUNTRY_NAME_TO_CODE[country.toLowerCase()] || null
}

// Parse multi-line INSERT statement for users table from Old_clients.sql
function parseUserInsert(statement) {
  try {
    // Extract column list
    const columnMatch = statement.match(/INSERT INTO\s+users\s*\(([^)]+)\)/is)
    if (!columnMatch) return null

    const columns = columnMatch[1]
      .split(',')
      .map(c => c.trim().replace(/`/g, '').replace(/"/g, ''))
      .filter(c => c)

    // Extract VALUES part (everything after VALUES)
    const valuesMatch = statement.match(/VALUES\s*\(([^;]+)\)/is)
    if (!valuesMatch) return null

    const valuesStr = valuesMatch[1].trim()

    // Parse values carefully (handling quotes, NULL, nested JSON, multi-line)
    const values = []
    let current = ''
    let inQuotes = false
    let quoteChar = null
    let parenDepth = 0
    let i = 0

    while (i < valuesStr.length) {
      const char = valuesStr[i]

      // Handle NULL
      if (!inQuotes && valuesStr.substr(i, 4) === 'NULL') {
        values.push(null)
        i += 4
        // Skip whitespace and comma
        while (i < valuesStr.length && (valuesStr[i] === ',' || valuesStr[i].trim() === '')) i++
        continue
      }

      // Handle TRUE/FALSE
      if (!inQuotes) {
        if (valuesStr.substr(i, 4) === 'TRUE') {
          values.push(true)
          i += 4
          while (i < valuesStr.length && (valuesStr[i] === ',' || valuesStr[i].trim() === '')) i++
          continue
        }
        if (valuesStr.substr(i, 5) === 'FALSE') {
          values.push(false)
          i += 5
          while (i < valuesStr.length && (valuesStr[i] === ',' || valuesStr[i].trim() === '')) i++
          continue
        }
      }

      // Handle quotes
      if ((char === "'" || char === '"') && (i === 0 || valuesStr[i - 1] !== '\\')) {
        if (!inQuotes) {
          inQuotes = true
          quoteChar = char
        } else if (char === quoteChar) {
          inQuotes = false
          quoteChar = null
          // Check if it's JSON
          const trimmed = current.trim()
          if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
            try {
              values.push(JSON.parse(current))
            } catch (e) {
              values.push(current)
            }
          } else {
            values.push(current)
          }
          current = ''
          // Skip whitespace and comma
          while (i + 1 < valuesStr.length && (valuesStr[i + 1] === ',' || valuesStr[i + 1].trim() === '')) i++
        } else {
          current += char
        }
        i++
        continue
      }

      // Handle comma (end of value)
      if (!inQuotes && char === ',' && parenDepth === 0) {
        if (current.trim()) {
          const trimmed = current.trim()
          if (trimmed === 'true') values.push(true)
          else if (trimmed === 'false') values.push(false)
          else if (/^-?\d+$/.test(trimmed)) values.push(parseInt(trimmed, 10))
          else if (/^-?\d+\.\d+$/.test(trimmed)) values.push(parseFloat(trimmed))
          else values.push(trimmed)
        }
        current = ''
        i++
        continue
      }

      current += char
      i++
    }

    // Handle last value
    if (current.trim()) {
      const trimmed = current.trim()
      if (trimmed === 'true') values.push(true)
      else if (trimmed === 'false') values.push(false)
      else if (/^-?\d+$/.test(trimmed)) values.push(parseInt(trimmed, 10))
      else if (/^-?\d+\.\d+$/.test(trimmed)) values.push(parseFloat(trimmed))
      else values.push(trimmed)
    }

    // Map columns to data object
    // Columns: id, username, email, password, phone, role, email_verified, email_verification_token, 
    //          email_verification_expires, password_reset_token, password_reset_expires, ip_address, 
    //          country, referral_code, referred_by, metadata, created, modified, ai_tokens, ...
    const data = {}
    columns.forEach((col, idx) => {
      if (idx < values.length) {
        data[col] = values[idx]
      }
    })

    // Extract metadata qunvert_click_id
    const metadata = data.metadata || {}
    const qunvertClickId = metadata && typeof metadata === 'object' ? metadata.qunvert_click_id : null

    // Extract name from metadata or username
    const name = metadata && typeof metadata === 'object' ? metadata.fullName : null

    return {
      email: data.email,
      name: name || data.username || null,
      username: data.username,
      phone: data.phone,
      country: data.country,
      click_id: qunvertClickId,
      createdAt: data.created ? new Date(data.created) : null,
      updatedAt: data.modified ? new Date(data.modified) : null,
      metadata: metadata
    }
  } catch (err) {
    console.error('Error parsing INSERT:', err.message)
    return null
  }
}

async function main() {
  try {
    console.log('📊 Starting client upsert from Old_clients.sql...\n')

    const sqlFilePath = path.join(__dirname, '../.cursor/commands/Old_clients.sql')
    
    if (!fs.existsSync(sqlFilePath)) {
      console.error('❌ File not found:', sqlFilePath)
      process.exit(1)
    }

    console.log('📖 Reading SQL file...')
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf-8')

    // Split by INSERT statements (handling multi-line)
    const insertStatements = []
    const lines = sqlContent.split('\n')
    let currentStatement = ''
    let inStatement = false

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim()
      
      if (line.toUpperCase().startsWith('INSERT INTO') && line.toLowerCase().includes('users') && !line.toLowerCase().includes('user_organizations')) {
        if (currentStatement) {
          insertStatements.push(currentStatement)
        }
        currentStatement = line
        inStatement = true
      } else if (inStatement) {
        currentStatement += ' ' + line
        if (line.endsWith(';')) {
          insertStatements.push(currentStatement)
          currentStatement = ''
          inStatement = false
        }
      }
    }
    
    if (currentStatement) {
      insertStatements.push(currentStatement)
    }

    console.log(`📋 Found ${insertStatements.length} user INSERT statements\n`)

    let imported = 0
    let updated = 0
    let skipped = 0
    let errors = 0

    // Process in batches to avoid memory issues
    const BATCH_SIZE = 100
    for (let i = 0; i < insertStatements.length; i += BATCH_SIZE) {
      const batch = insertStatements.slice(i, i + BATCH_SIZE)
      
      for (const statement of batch) {
        try {
          const userData = parseUserInsert(statement)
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

          // Get country code from country
          const country = userData.country || null
          const countryCode = getCountryCode(country)

          if (existingClient) {
            // Update existing client (upsert)
            const updateData = {
              name: userData.name || existingClient.name,
              whatsapp: userData.phone || existingClient.whatsapp,
              country: country || existingClient.country,
              country_code: countryCode || existingClient.country_code,
              metadata: userData.metadata || existingClient.metadata
            }

            // Only update click_id if we have a valid one
            if (validClickId !== null) {
              updateData.click_id = validClickId
            }

            // Only set updated_at if it's a valid date
            if (userData.updatedAt && !isNaN(userData.updatedAt.getTime())) {
              updateData.updated_at = userData.updatedAt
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
            const createdAt = userData.createdAt && !isNaN(userData.createdAt.getTime()) 
              ? userData.createdAt 
              : new Date()
            
            const updatedAt = userData.updatedAt && !isNaN(userData.updatedAt.getTime())
              ? userData.updatedAt
              : new Date()

            await prisma.clients.create({
              data: {
                id: randomUUID(),
                email: userData.email.toLowerCase(),
                name: userData.name,
                whatsapp: userData.phone,
                country: country,
                country_code: countryCode,
                click_id: validClickId,
                install_date: createdAt,
                metadata: userData.metadata,
                created_at: createdAt,
                updated_at: updatedAt
              }
            })
            imported++
            if (imported % 50 === 0) {
              console.log(`  ✅ Imported ${imported} clients...`)
            }
          }
        } catch (err) {
          errors++
          if (errors <= 10) {
            console.error(`  ⚠️  Error processing user: ${err.message}`)
            if (errors === 10) {
              console.error('  ... (suppressing further errors)')
            }
          }
        }
      }

      if ((i + BATCH_SIZE) % 500 === 0) {
        console.log(`  📊 Processed ${Math.min(i + BATCH_SIZE, insertStatements.length)} / ${insertStatements.length} users...`)
      }
    }

    console.log(`\n✅ Upsert completed!`)
    console.log(`   📊 Imported: ${imported} clients`)
    console.log(`   🔄 Updated: ${updated} clients`)
    console.log(`   ⏭️  Skipped: ${skipped} (no email or invalid data)`)
    console.log(`   ⚠️  Errors: ${errors}`)

    const totalClients = await prisma.clients.count()
    console.log(`   📈 Total clients in database: ${totalClients}`)

  } catch (error) {
    console.error('❌ Upsert failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
