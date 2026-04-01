#!/usr/bin/env node
/**
 * Backfill client country from stripe_transactions when client.country is null.
 * Clients who paid from a country (e.g. Hong Kong) but have no country set will get it from their payments.
 */

const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

const COUNTRY_NAME_TO_CODE = {
  'morocco': 'MA', 'algeria': 'DZ', 'france': 'FR', 'united states': 'US',
  'united kingdom': 'GB', 'germany': 'DE', 'spain': 'ES', 'italy': 'IT',
  'canada': 'CA', 'hong kong': 'HK', 'singapore': 'SG', 'china': 'CN',
  'japan': 'JP', 'india': 'IN', 'brazil': 'BR', 'tunisia': 'TN',
  'uae': 'AE', 'united arab emirates': 'AE', 'saudi arabia': 'SA',
}

function getCountryCode(country) {
  if (!country) return null
  if (/^[A-Z]{2}$/.test(country.trim())) return country.trim().toUpperCase()
  const n = country.trim().toLowerCase()
  return COUNTRY_NAME_TO_CODE[n] || null
}

// HK from payments = RedotPay (bank country). Actual client location = Algeria
function toClientCountry(cardCountry) {
  if (!cardCountry) return null
  const u = cardCountry.trim().toUpperCase()
  if (u === 'HK' || cardCountry.toLowerCase().includes('hong kong')) return 'DZ'
  return cardCountry
}

async function main() {
  try {
    console.log('📊 Backfilling client country from payments (stripe_transactions)...')

    const clientsWithoutCountry = await prisma.clients.findMany({
      where: { country: null },
      select: { id: true, email: true },
    })

    if (clientsWithoutCountry.length === 0) {
      console.log('✅ No clients with missing country found.')
      return
    }

    const emails = clientsWithoutCountry.map((c) => c.email.toLowerCase())
    const clientByEmail = new Map(clientsWithoutCountry.map((c) => [c.email.toLowerCase(), c]))

    const txByEmail = await prisma.stripe_transactions.findMany({
      where: {
        status: 'succeeded',
        user_email: { in: emails },
        OR: [
          { user_country: { not: null } },
          { country_code: { not: null } },
        ],
      },
      select: { user_email: true, user_country: true, country_code: true },
      orderBy: { created_at: 'desc' },
    })

    const countryByEmail = new Map()
    for (const tx of txByEmail) {
      const email = tx.user_email?.toLowerCase()
      if (!email || countryByEmail.has(email)) continue
      const country = tx.user_country || tx.country_code
      if (country) countryByEmail.set(email, country)
    }

    let updated = 0
    for (const [email, country] of countryByEmail) {
      const client = clientByEmail.get(email)
      if (!client) continue

      const countryValue = toClientCountry(country)
      const countryCode = getCountryCode(countryValue)

      await prisma.clients.update({
        where: { id: client.id },
        data: {
          country: countryValue,
          country_code: countryCode,
          updated_at: new Date(),
        },
      })
      updated++
      console.log(`  Updated ${client.email}: country=${countryCode || country}`)
    }

    console.log(`\n✅ Backfill complete. Updated ${updated} clients.`)
  } catch (err) {
    console.error('❌ Error:', err)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
