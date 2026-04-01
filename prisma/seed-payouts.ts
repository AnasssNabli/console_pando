import prisma from '../lib/prisma'

async function main() {
  console.log('🌱 Seeding payouts...')

  // Clear existing payouts
  await prisma.stripe_payouts.deleteMany({})

  // Get existing affiliates to link payouts to them
  const affiliates = await prisma.affiliates.findMany({
    where: { role: 'affiliate' },
    select: { id: true }
  })

  if (affiliates.length === 0) {
    console.log('⚠️  No affiliates found. Please seed affiliates first.')
    return
  }

  const payoutStatuses = ['paid', 'pending', 'in_transit', 'failed']
  
  const samplePayouts = [
    {
      stripePayoutId: 'po_1234567890ABCDEF',
      affiliateId: affiliates[0]?.id,
      amount: 1250.00,
      fees: 25.00,
      net: 1225.00,
      currency: 'USD',
      arrivalDate: new Date('2024-01-15'),
      status: 'paid',
      description: 'Payout for December 2023',
      metadata: { period: '2023-12', type: 'monthly' }
    },
    {
      stripePayoutId: 'po_2234567890ABCDEF',
      affiliateId: affiliates[1]?.id || affiliates[0]?.id,
      amount: 890.50,
      fees: 17.81,
      net: 872.69,
      currency: 'USD',
      arrivalDate: new Date('2024-01-20'),
      status: 'paid',
      description: 'Payout for December 2023',
      metadata: { period: '2023-12', type: 'monthly' }
    },
    {
      stripePayoutId: 'po_3234567890ABCDEF',
      affiliateId: affiliates[2]?.id || affiliates[0]?.id,
      amount: 2100.00,
      fees: 42.00,
      net: 2058.00,
      currency: 'USD',
      arrivalDate: new Date('2024-02-01'),
      status: 'pending',
      description: 'Payout for January 2024',
      metadata: { period: '2024-01', type: 'monthly' }
    },
    {
      stripePayoutId: 'po_4234567890ABCDEF',
      affiliateId: affiliates[0]?.id,
      amount: 1450.75,
      fees: 29.02,
      net: 1421.73,
      currency: 'USD',
      arrivalDate: new Date('2024-02-15'),
      status: 'paid',
      description: 'Payout for January 2024',
      metadata: { period: '2024-01', type: 'monthly' }
    },
    {
      stripePayoutId: 'po_5234567890ABCDEF',
      affiliateId: affiliates[1]?.id || affiliates[0]?.id,
      amount: 750.00,
      fees: 15.00,
      net: 735.00,
      currency: 'USD',
      arrivalDate: new Date('2024-02-20'),
      status: 'in_transit',
      description: 'Payout for January 2024',
      metadata: { period: '2024-01', type: 'monthly' }
    },
    {
      stripePayoutId: 'po_6234567890ABCDEF',
      affiliateId: affiliates[2]?.id || affiliates[0]?.id,
      amount: 3200.00,
      fees: 64.00,
      net: 3136.00,
      currency: 'USD',
      arrivalDate: new Date('2024-03-01'),
      status: 'pending',
      description: 'Payout for February 2024',
      metadata: { period: '2024-02', type: 'monthly' }
    },
    {
      stripePayoutId: 'po_7234567890ABCDEF',
      affiliateId: affiliates[0]?.id,
      amount: 1680.25,
      fees: 33.61,
      net: 1646.64,
      currency: 'USD',
      arrivalDate: new Date('2024-03-15'),
      status: 'paid',
      description: 'Payout for February 2024',
      metadata: { period: '2024-02', type: 'monthly' }
    },
    {
      stripePayoutId: 'po_8234567890ABCDEF',
      affiliateId: affiliates[1]?.id || affiliates[0]?.id,
      amount: 950.00,
      fees: 19.00,
      net: 931.00,
      currency: 'USD',
      arrivalDate: new Date('2024-03-20'),
      status: 'failed',
      description: 'Payout for February 2024 - Bank account issue',
      metadata: { period: '2024-02', type: 'monthly', failureReason: 'invalid_bank_account' }
    },
    {
      stripePayoutId: 'po_9234567890ABCDEF',
      affiliateId: affiliates[2]?.id || affiliates[0]?.id,
      amount: 2850.50,
      fees: 57.01,
      net: 2793.49,
      currency: 'USD',
      arrivalDate: new Date('2024-04-01'),
      status: 'in_transit',
      description: 'Payout for March 2024',
      metadata: { period: '2024-03', type: 'monthly' }
    },
    {
      stripePayoutId: 'po_0234567890ABCDEF',
      affiliateId: affiliates[0]?.id,
      amount: 1920.00,
      fees: 38.40,
      net: 1881.60,
      currency: 'USD',
      arrivalDate: new Date('2024-04-15'),
      status: 'pending',
      description: 'Payout for March 2024',
      metadata: { period: '2024-03', type: 'monthly' }
    }
  ]

  // Insert payouts
  for (const payout of samplePayouts) {
    await prisma.stripe_payouts.create({ data: payout })
  }

  console.log(`✅ Successfully seeded ${samplePayouts.length} payouts`)
}

main()
  .catch((e) => {
    console.error('❌ Error seeding payouts:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

