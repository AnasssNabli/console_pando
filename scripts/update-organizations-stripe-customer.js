const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

const prisma = new PrismaClient()

// Parse SQL INSERT statement for subscriptions
function parseSubscriptionInsert(line) {
  // Extract VALUES part
  const valuesMatch = line.match(/VALUES\s*\(([^)]+)\)/)
  if (!valuesMatch) return null

  const valuesStr = valuesMatch[1]
  
  // Parse values - field order: autoTopupAmount, autoTopupEnabled, autoTopupThreshold, billingCycle, campaignMessages, cancelAtPeriodEnd, createdAt, currentPeriodEnd, currentPeriodStart, id, monthlyTopupLimit, monthlyTopupSpent, orderConfirmations, organizationId, planType, status, stripeCustomerId, stripePriceId, stripeSubscriptionId, teamMembers, updatedAt, whatsappProfiles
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

  // Map to field order
  return {
    organizationId: values[13], // organizationId is at index 13
    stripeCustomerId: values[16] || null // stripeCustomerId is at index 16
  }
}

async function main() {
  try {
    console.log('📊 Starting stripe_customer_id update from subscriptions...')

    const sqlPath = path.join(__dirname, '../.cursor/commands/core-tables.sql')
    
    if (!fs.existsSync(sqlPath)) {
      console.error('❌ Error: core-tables.sql not found')
      process.exit(1)
    }

    console.log('📖 Reading SQL file...')
    const sqlContent = fs.readFileSync(sqlPath, 'utf-8')
    const lines = sqlContent.split('\n')

    // Extract subscription INSERT statements
    const subLines = lines.filter(line => line.startsWith('INSERT INTO "subscriptions"'))
    console.log(`📋 Found ${subLines.length} subscription records`)

    let updated = 0
    let skipped = 0
    let errors = 0

    for (const line of subLines) {
      try {
        const subData = parseSubscriptionInsert(line)
        if (!subData || !subData.organizationId || !subData.stripeCustomerId) {
          skipped++
          continue
        }

        // Update organization with stripe_customer_id
        const result = await prisma.organizations.updateMany({
          where: { id: subData.organizationId },
          data: { stripe_customer_id: subData.stripeCustomerId }
        })

        if (result.count > 0) {
          updated++
          if (updated % 50 === 0) {
            console.log(`  ✅ Updated ${updated} organizations...`)
          }
        } else {
          skipped++
        }
      } catch (err) {
        errors++
        if (errors <= 5) {
          console.error(`  ⚠️  Error: ${err.message}`)
        }
      }
    }

    console.log(`\n✅ Update completed!`)
    console.log(`   📊 Updated: ${updated} organizations`)
    console.log(`   ⏭️  Skipped: ${skipped} (no stripeCustomerId or organization not found)`)
    console.log(`   ⚠️  Errors: ${errors}`)
    
    // Verify
    const countWithStripe = await prisma.organizations.count({
      where: { stripe_customer_id: { not: null } }
    })
    console.log(`   📈 Organizations with stripe_customer_id: ${countWithStripe}`)

  } catch (error) {
    console.error('❌ Update failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()




