/**
 * Script to backfill client countries from their associated clicks
 * Run with: node scripts/backfill-client-countries.js
 */

const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function backfillClientCountries() {
  console.log('Starting client country backfill...')
  
  // Get all clients without country
  const clientsWithoutCountry = await prisma.clients.findMany({
    where: {
      country: null
    },
    select: {
      id: true,
      email: true
    }
  })
  
  console.log(`Found ${clientsWithoutCountry.length} clients without country`)
  
  let updated = 0
  let notFound = 0
  
  for (const client of clientsWithoutCountry) {
    // Find the most recent conversion for this client
    const conversion = await prisma.conversions.findFirst({
      where: {
        userEmail: client.email
      },
      orderBy: {
        timestamp: 'desc'
      },
      select: {
        clickId: true
      }
    })
    
    if (conversion?.clickId) {
      // Get the click to find country
      const click = await prisma.clicks.findUnique({
        where: { clickId: conversion.clickId },
        select: { country: true }
      })
      
      if (click?.country) {
        await prisma.clients.update({
          where: { id: client.id },
          data: { country: click.country }
        })
        console.log(`✓ Updated ${client.email} with country: ${click.country}`)
        updated++
      } else {
        notFound++
      }
    } else {
      // Try to find a click directly by looking at conversions linked to this email
      const anyClick = await prisma.clicks.findFirst({
        where: {
          conversions: {
            some: {
              userEmail: client.email
            }
          }
        },
        orderBy: {
          timestamp: 'desc'
        },
        select: { country: true }
      })
      
      if (anyClick?.country) {
        await prisma.clients.update({
          where: { id: client.id },
          data: { country: anyClick.country }
        })
        console.log(`✓ Updated ${client.email} with country: ${anyClick.country}`)
        updated++
      } else {
        notFound++
      }
    }
  }
  
  console.log('\n=== Summary ===')
  console.log(`Total clients without country: ${clientsWithoutCountry.length}`)
  console.log(`Updated: ${updated}`)
  console.log(`No click/country found: ${notFound}`)
  
  await prisma.$disconnect()
}

backfillClientCountries()
  .catch(console.error)
  .finally(() => process.exit())

