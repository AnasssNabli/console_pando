const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const { randomUUID } = require('crypto')

const prisma = new PrismaClient()

// USD conversion rates
const CONVERSION_RATES = {
  thb: 0.032,
  gbp: 1.35,
  usd: 1.0
}

function convertToUsd(amount, currency) {
  const rate = CONVERSION_RATES[currency?.toLowerCase()] || 1.0
  return parseFloat((amount * rate).toFixed(2))
}

function parseCSVLine(line) {
  const result = []
  let current = ''
  let inQuotes = false
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  result.push(current.trim())
  return result
}

function parseDate(dateStr) {
  if (!dateStr || dateStr.trim() === '') return new Date()
  // Format: "2026-01-11 21:55:22"
  return new Date(dateStr.replace(' ', 'T') + 'Z')
}

function mapStatus(status) {
  if (!status) return 'unknown'
  const lower = status.toLowerCase()
  if (lower === 'paid' || lower === 'succeeded') return 'succeeded'
  if (lower === 'failed') return 'failed'
  if (lower === 'pending' || lower === 'requires_action') return 'pending'
  if (lower === 'refunded') return 'refunded'
  return 'unknown'
}

function getTransactionType(id) {
  if (!id) return 'charge'
  if (id.startsWith('py_')) return 'payment_intent'
  if (id.startsWith('ch_')) return 'charge'
  return 'charge'
}

async function main() {
  try {
    console.log('📊 Starting CSV import...')
    
    // Step 1: Clear existing transactions
    console.log('🗑️  Clearing existing transactions...')
    const deleted = await prisma.stripe_transactions.deleteMany({})
    console.log(`✅ Deleted ${deleted.count} existing records`)
    
    // Step 2: Read and parse CSV
    console.log('📖 Reading CSV file...')
    const csvContent = fs.readFileSync('.cursor/commands/stripe_transactions.csv', 'utf8')
    const lines = csvContent.split('\n').filter(line => line.trim() !== '')
    
    if (lines.length < 2) {
      console.error('❌ CSV file is empty or has no data rows')
      return
    }
    
    // Parse header
    const header = parseCSVLine(lines[0])
    console.log(`📋 Found ${lines.length - 1} data rows`)
    
    // Step 3: Process each row
    let imported = 0
    let errors = 0
    const batchSize = 100
    let batch = []
    
    for (let i = 1; i < lines.length; i++) {
      try {
        const values = parseCSVLine(lines[i])
        if (values.length < header.length) {
          // Pad with empty strings
          while (values.length < header.length) {
            values.push('')
          }
        }
        
        const row = {}
        header.forEach((col, idx) => {
          row[col] = values[idx] || ''
        })
        
        // Skip rows with empty ID
        if (!row.id || row.id.trim() === '') {
          continue
        }
        
        // Map CSV to database fields
        const chargeId = row.id.trim()
        const amount = parseFloat(row.Amount || '0')
        const amountRefunded = parseFloat(row['Amount Refunded'] || '0')
        const currency = (row.Currency || 'usd').toLowerCase()
        const fee = parseFloat(row.Fee || '0')
        const convertedAmount = parseFloat(row['Converted Amount'] || amount.toString())
        const convertedCurrency = (row['Converted Currency'] || currency).toLowerCase()
        
        // Calculate USD amounts
        const amountUsd = convertedCurrency === 'usd' ? convertedAmount : convertToUsd(amount, currency)
        const feeUsd = convertToUsd(fee, currency)
        const netAmount = amount - fee - amountRefunded
        const netAmountUsd = amountUsd - feeUsd - convertToUsd(amountRefunded, currency)
        
        // Build metadata
        const metadata = {}
        if (row['tokensAdded (metadata)']) metadata.tokensAdded = row['tokensAdded (metadata)']
        if (row['type (metadata)']) metadata.type = row['type (metadata)']
        if (row['organizationId (metadata)']) metadata.organizationId = row['organizationId (metadata)']
        if (row['version (metadata)']) metadata.version = row['version (metadata)']
        
        // Build raw payload (simulate Stripe charge object)
        const rawPayload = {
          id: chargeId,
          amount: Math.round(amount * 100), // Convert to cents
          amount_refunded: Math.round(amountRefunded * 100),
          currency: currency,
          created: Math.floor(parseDate(row['Created date (UTC)']).getTime() / 1000),
          description: row.Description || null,
          status: mapStatus(row.Status),
          receipt_email: row['Customer Email'] || null,
          customer: row['Customer ID'] || null,
          invoice: row['Invoice ID'] || null,
          failure_code: row['Decline Reason'] || null,
          failure_message: row['Seller Message'] || null,
          captured: row.Captured === 'true',
          statement_descriptor: row['Statement Descriptor'] || null,
        }
        
        const transactionData = {
          id: randomUUID(),
          stripe_charge_id: chargeId,
          stripe_payment_intent: chargeId.startsWith('py_') ? chargeId : null,
          stripe_customer_id: row['Customer ID'] || null,
          stripe_invoice_id: row['Invoice ID'] || null,
          stripe_balance_tx_id: null,
          user_id: null,
          user_email: row['Customer Email'] || null,
          user_phone: null,
          user_country: null,
          country_code: null,
          amount: amount,
          fee: fee,
          net_amount: netAmount,
          amount_refunded: amountRefunded,
          currency: currency.toUpperCase(),
          fee_currency: currency.toUpperCase(),
          amount_usd: amountUsd,
          fee_usd: feeUsd,
          net_amount_usd: parseFloat(netAmountUsd.toFixed(2)),
          status: mapStatus(row.Status),
          type: getTransactionType(chargeId),
          description: row.Description || null,
          payment_method_type: row['Card ID'] ? 'card' : null,
          receipt_url: null,
          stripe_account_version: row['version (metadata)'] || 'v2',
          metadata: Object.keys(metadata).length > 0 ? metadata : null,
          customer_metadata: null,
          raw_payload: rawPayload,
          created_at: parseDate(row['Created date (UTC)']),
          updated_at: new Date(),
        }
        
        batch.push(transactionData)
        
        // Insert in batches
        if (batch.length >= batchSize) {
          await prisma.stripe_transactions.createMany({
            data: batch,
            skipDuplicates: true
          })
          imported += batch.length
          console.log(`  ✅ Imported ${imported} transactions...`)
          batch = []
        }
      } catch (err) {
        errors++
        console.error(`  ⚠️  Error processing row ${i + 1}:`, err.message)
      }
    }
    
    // Insert remaining batch
    if (batch.length > 0) {
      await prisma.stripe_transactions.createMany({
        data: batch,
        skipDuplicates: true
      })
      imported += batch.length
    }
    
    console.log(`\n✅ Import completed!`)
    console.log(`   📊 Imported: ${imported} transactions`)
    console.log(`   ⚠️  Errors: ${errors}`)
    
    // Verify
    const count = await prisma.stripe_transactions.count()
    console.log(`   📈 Total in database: ${count}`)
    
  } catch (error) {
    console.error('❌ Import failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()





