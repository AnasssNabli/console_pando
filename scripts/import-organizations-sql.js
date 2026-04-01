const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

const prisma = new PrismaClient()

// Parse SQL INSERT statement
function parseInsertStatement(line) {
  // Extract VALUES part
  const valuesMatch = line.match(/VALUES\s*\(([^)]+)\)/)
  if (!valuesMatch) return null

  const valuesStr = valuesMatch[1]
  
  // Parse values (handling NULL, strings, numbers, JSON)
  const values = []
  let current = ''
  let inQuotes = false
  let quoteChar = null
  let inJson = false
  let jsonDepth = 0

  for (let i = 0; i < valuesStr.length; i++) {
    const char = valuesStr[i]
    const nextChar = valuesStr[i + 1]

    if (!inQuotes && char === 'N' && valuesStr.substr(i, 4) === 'NULL') {
      values.push(null)
      i += 3
      // Skip comma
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
      values.push(current)
      current = ''
      // Skip comma
      if (valuesStr[i + 1] === ',') i++
      continue
    }

    if (inQuotes) {
      current += char
      continue
    }

    if (char === '{') {
      inJson = true
      jsonDepth++
      current += char
      continue
    }

    if (char === '}') {
      jsonDepth--
      current += char
      if (jsonDepth === 0) {
        inJson = false
        try {
          values.push(JSON.parse(current))
        } catch (e) {
          values.push(current)
        }
        current = ''
        // Skip comma
        if (valuesStr[i + 1] === ',') i++
      }
      continue
    }

    if (inJson) {
      current += char
      continue
    }

    if (char === ',') {
      if (current.trim()) {
        const trimmed = current.trim()
        // Try to parse as number
        if (/^-?\d+$/.test(trimmed)) {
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
    if (/^-?\d+$/.test(trimmed)) {
      values.push(parseInt(trimmed, 10))
    } else if (/^-?\d+\.\d+$/.test(trimmed)) {
      values.push(parseFloat(trimmed))
    } else {
      values.push(trimmed)
    }
  }

  // Parse preferences JSON if it's a string
  let preferences = values[9] || null
  if (preferences && typeof preferences === 'string') {
    try {
      preferences = JSON.parse(preferences)
    } catch (e) {
      // If parsing fails, keep as string (will be handled by PostgreSQL)
      preferences = null
    }
  }

  // Map to field order: aiTokens, contactEmail, createdAt, description, id, industry, logoUrl, name, phoneNumber, preferences, teamSize, updatedAt, website
  return {
    aiTokens: values[0],
    contactEmail: values[1] || null,
    createdAt: values[2] ? new Date(values[2]) : new Date(),
    description: values[3] || null,
    id: values[4],
    industry: values[5] || null,
    logoUrl: values[6] || null,
    name: values[7] || 'My Organization',
    phoneNumber: values[8] || null,
    preferences: preferences,
    teamSize: values[10] || null,
    updatedAt: values[11] ? new Date(values[11]) : new Date(),
    website: values[12] || null
  }
}

async function main() {
  try {
    console.log('📊 Starting organizations import from SQL file...')

    const sqlPath = path.join(__dirname, '../.cursor/commands/core-tables.sql')
    
    if (!fs.existsSync(sqlPath)) {
      console.error('❌ Error: core-tables.sql not found')
      process.exit(1)
    }

    console.log('📖 Reading SQL file...')
    const sqlContent = fs.readFileSync(sqlPath, 'utf-8')
    const lines = sqlContent.split('\n')

    // Extract organization INSERT statements
    const orgLines = lines.filter(line => line.startsWith('INSERT INTO "organizations"'))
    console.log(`📋 Found ${orgLines.length} organization records`)

    // Clear existing organizations
    console.log('🗑️  Clearing existing organizations...')
    await prisma.organizations.deleteMany({})

    // Parse and import
    const BATCH_SIZE = 100
    let imported = 0
    let errors = 0
    const batch = []

    for (const line of orgLines) {
      try {
        const orgData = parseInsertStatement(line)
        if (!orgData) {
          errors++
          continue
        }

        // Use Prisma create with raw ID - pass JSON object directly, Prisma will handle JSONB conversion
        const prefsJson = orgData.preferences ? JSON.stringify(orgData.preferences) : null
        await prisma.$executeRaw`
          INSERT INTO organizations (id, name, "contactEmail", "phoneNumber", description, website, "logoUrl", industry, "teamSize", "aiTokens", preferences, "createdAt", "updatedAt")
          VALUES (${orgData.id}, ${orgData.name}, ${orgData.contactEmail}, ${orgData.phoneNumber}, ${orgData.description}, ${orgData.website}, ${orgData.logoUrl}, ${orgData.industry}, ${orgData.teamSize}, ${orgData.aiTokens}, ${prefsJson}::jsonb, ${orgData.createdAt}, ${orgData.updatedAt})
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            "contactEmail" = EXCLUDED."contactEmail",
            "phoneNumber" = EXCLUDED."phoneNumber",
            description = EXCLUDED.description,
            website = EXCLUDED.website,
            "logoUrl" = EXCLUDED."logoUrl",
            industry = EXCLUDED.industry,
            "teamSize" = EXCLUDED."teamSize",
            "aiTokens" = EXCLUDED."aiTokens",
            preferences = EXCLUDED.preferences::jsonb,
            "updatedAt" = EXCLUDED."updatedAt"
        `

        imported++
        if (imported % 100 === 0) {
          console.log(`  ✅ Imported ${imported} organizations...`)
        }
      } catch (err) {
        errors++
        if (errors <= 5) {
          console.error(`  ⚠️  Error importing: ${err.message}`)
        }
      }
    }

    console.log(`\n✅ Import completed!`)
    console.log(`   📊 Imported: ${imported} organizations`)
    console.log(`   ⚠️  Errors: ${errors}`)
    
    // Verify
    const count = await prisma.organizations.count()
    console.log(`   📈 Total in database: ${count}`)

  } catch (error) {
    console.error('❌ Import failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()

