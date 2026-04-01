const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

const prisma = new PrismaClient()

// Reuse parseUserInsert from import-users-to-clients
function parseUserInsert(line) {
  const valuesMatch = line.match(/VALUES\s*\(([^)]+)\)/)
  if (!valuesMatch) return null

  const valuesStr = valuesMatch[1]
  const values = []
  let current = ''
  let inQuotes = false
  let quoteChar = null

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
  return {
    email: values[2],
    userId: values[7], // userId is at index 7
    name: metadata?.fullName || values[17] || null,
    phone: values[14] || null,
    country: values[0] || null
  }
}

// Parse SQL INSERT statement for user_organizations
function parseUserOrgInsert(line) {
  // Extract VALUES part
  const valuesMatch = line.match(/VALUES\s*\(([^)]+)\)/)
  if (!valuesMatch) return null

  const valuesStr = valuesMatch[1]
  
  // Parse values - field order: createdAt, id, organizationId, role, userId
  const values = []
  let current = ''
  let inQuotes = false
  let quoteChar = null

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
      values.push(current)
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

  // Map to field order: createdAt, id, organizationId, role, userId
  return {
    userId: values[4], // SQL userId (users.id)
    organizationId: values[2], // SQL organizationId (organizations.id)
    role: values[3] || 'member',
    createdAt: values[0] ? new Date(values[0]) : new Date()
  }
}

async function main() {
  try {
    console.log('📊 Starting client_organizations import...')

    const sqlPath = path.join(__dirname, '../.cursor/commands/core-tables.sql')
    
    if (!fs.existsSync(sqlPath)) {
      console.error('❌ Error: core-tables.sql not found')
      process.exit(1)
    }

    console.log('📖 Reading SQL file...')
    const sqlContent = fs.readFileSync(sqlPath, 'utf-8')
    const lines = sqlContent.split('\n')

    // Extract user_organizations INSERT statements (from SQL file, but importing to client_organizations)
    const userOrgLines = lines.filter(line => line.startsWith('INSERT INTO "user_organizations"'))
    console.log(`📋 Found ${userOrgLines.length} user_organizations records`)

    // First, we need to map SQL userId (users.id) to clients.id (by email from users table)
    console.log('📖 Building user ID to client ID mapping...')
    const userLines = lines.filter(line => line.startsWith('INSERT INTO "users"'))
    
    // Build email -> userId map from users
    const emailToUserIdMap = new Map()
    for (const userLine of userLines) {
      try {
        const userData = parseUserInsert(userLine)
        if (userData && userData.email && userData.userId) {
          emailToUserIdMap.set(userData.email.toLowerCase(), userData.userId)
        }
      } catch (e) {
        // Skip
      }
    }

    console.log(`✅ Mapped ${emailToUserIdMap.size} emails to user IDs`)

    // Now map userId -> client_id
    const userIdToClientIdMap = new Map()
    for (const [email, sqlUserId] of emailToUserIdMap.entries()) {
      const client = await prisma.clients.findFirst({
        where: { email: email.toLowerCase() },
        select: { id: true }
      })
      if (client) {
        userIdToClientIdMap.set(sqlUserId, client.id)
      }
    }

    console.log(`✅ Mapped ${userIdToClientIdMap.size} user IDs to client IDs`)

    let imported = 0
    let skipped = 0
    let errors = 0

    for (const line of userOrgLines) {
      try {
        const userOrgData = parseUserOrgInsert(line)
        if (!userOrgData || !userOrgData.userId || !userOrgData.organizationId) {
          skipped++
          continue
        }

        // Map SQL userId to client_id
        const clientId = userIdToClientIdMap.get(userOrgData.userId)
        if (!clientId) {
          skipped++
          continue
        }

        // Check if organization exists
        const orgExists = await prisma.organizations.findUnique({
          where: { id: userOrgData.organizationId },
          select: { id: true }
        })

        if (!orgExists) {
          skipped++
          continue
        }

        // Check if relationship already exists
        const existing = await prisma.client_organizations.findFirst({
          where: {
            client_id: clientId,
            organizationId: userOrgData.organizationId
          }
        })

        if (existing) {
          // Update existing
          await prisma.client_organizations.update({
            where: { id: existing.id },
            data: { role: userOrgData.role }
          })
        } else {
          // Create new
          await prisma.client_organizations.create({
            data: {
              client_id: clientId,
              organizationId: userOrgData.organizationId,
              role: userOrgData.role,
              createdAt: userOrgData.createdAt
            }
          })
        }

        imported++
        if (imported % 50 === 0) {
          console.log(`  ✅ Imported ${imported} relationships...`)
        }
      } catch (err) {
        errors++
        if (errors <= 5) {
          console.error(`  ⚠️  Error: ${err.message}`)
        }
      }
    }

    console.log(`\n✅ Import completed!`)
    console.log(`   📊 Imported: ${imported} client_organizations`)
    console.log(`   ⏭️  Skipped: ${skipped} (no mapping or org not found)`)
    console.log(`   ⚠️  Errors: ${errors}`)
    
    // Verify
    const count = await prisma.client_organizations.count()
    console.log(`   📈 Total client_organizations: ${count}`)

  } catch (error) {
    console.error('❌ Import failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
