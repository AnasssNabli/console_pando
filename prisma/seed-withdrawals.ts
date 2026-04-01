import prisma from '../lib/prisma'

async function main() {
  console.log('🌱 Seeding withdrawal requests...')

  // Clear existing withdrawal requests
  await prisma.withdrawal_requests.deleteMany({})

  // Get existing affiliates
  const affiliates = await prisma.affiliates.findMany({
    where: { role: 'affiliate' },
    select: { id: true, name: true }
  })

  if (affiliates.length === 0) {
    console.log('⚠️  No affiliates found. Please seed affiliates first.')
    return
  }

  const methods = ['bank', 'paypal', 'stripe', 'wise']
  const statuses = ['pending', 'approved', 'rejected', 'completed']
  
  const sampleWithdrawals = [
    {
      id: 'wd_1234567890abcdef',
      affiliateId: affiliates[0]?.id,
      amount: 500.00,
      method: 'paypal',
      status: 'pending',
      notes: 'Requested by affiliate',
      createdAt: new Date('2024-04-10T10:00:00Z'),
      updatedAt: new Date('2024-04-10T10:00:00Z'),
      processedAt: null,
      transactionId: null
    },
    {
      id: 'wd_2234567890abcdef',
      affiliateId: affiliates[1]?.id || affiliates[0]?.id,
      amount: 750.50,
      method: 'bank',
      status: 'approved',
      notes: 'Approved for processing',
      createdAt: new Date('2024-04-08T14:30:00Z'),
      updatedAt: new Date('2024-04-09T09:15:00Z'),
      processedAt: new Date('2024-04-09T09:15:00Z'),
      transactionId: 'TXN_001'
    },
    {
      id: 'wd_3234567890abcdef',
      affiliateId: affiliates[2]?.id || affiliates[0]?.id,
      amount: 1200.00,
      method: 'stripe',
      status: 'pending',
      notes: null,
      createdAt: new Date('2024-04-12T08:45:00Z'),
      updatedAt: new Date('2024-04-12T08:45:00Z'),
      processedAt: null,
      transactionId: null
    },
    {
      id: 'wd_4234567890abcdef',
      affiliateId: affiliates[0]?.id,
      amount: 300.00,
      method: 'paypal',
      status: 'completed',
      notes: 'Payment sent successfully',
      createdAt: new Date('2024-04-05T11:20:00Z'),
      updatedAt: new Date('2024-04-06T16:30:00Z'),
      processedAt: new Date('2024-04-06T16:30:00Z'),
      transactionId: 'PP_12345'
    },
    {
      id: 'wd_5234567890abcdef',
      affiliateId: affiliates[1]?.id || affiliates[0]?.id,
      amount: 450.75,
      method: 'wise',
      status: 'rejected',
      notes: 'Insufficient balance in affiliate account',
      createdAt: new Date('2024-04-07T13:10:00Z'),
      updatedAt: new Date('2024-04-08T10:20:00Z'),
      processedAt: new Date('2024-04-08T10:20:00Z'),
      transactionId: null
    },
    {
      id: 'wd_6234567890abcdef',
      affiliateId: affiliates[2]?.id || affiliates[0]?.id,
      amount: 890.00,
      method: 'bank',
      status: 'pending',
      notes: 'Waiting for bank details verification',
      createdAt: new Date('2024-04-11T15:40:00Z'),
      updatedAt: new Date('2024-04-11T15:40:00Z'),
      processedAt: null,
      transactionId: null
    },
    {
      id: 'wd_7234567890abcdef',
      affiliateId: affiliates[0]?.id,
      amount: 1500.00,
      method: 'stripe',
      status: 'approved',
      notes: 'Approved - processing payout',
      createdAt: new Date('2024-04-03T09:00:00Z'),
      updatedAt: new Date('2024-04-04T11:30:00Z'),
      processedAt: new Date('2024-04-04T11:30:00Z'),
      transactionId: 'ST_789'
    },
    {
      id: 'wd_8234567890abcdef',
      affiliateId: affiliates[1]?.id || affiliates[0]?.id,
      amount: 625.25,
      method: 'paypal',
      status: 'completed',
      notes: 'Payment completed',
      createdAt: new Date('2024-04-01T12:15:00Z'),
      updatedAt: new Date('2024-04-02T14:20:00Z'),
      processedAt: new Date('2024-04-02T14:20:00Z'),
      transactionId: 'PP_67890'
    },
    {
      id: 'wd_9234567890abcdef',
      affiliateId: affiliates[2]?.id || affiliates[0]?.id,
      amount: 950.00,
      method: 'wise',
      status: 'pending',
      notes: null,
      createdAt: new Date('2024-04-13T16:25:00Z'),
      updatedAt: new Date('2024-04-13T16:25:00Z'),
      processedAt: null,
      transactionId: null
    },
    {
      id: 'wd_0234567890abcdef',
      affiliateId: affiliates[0]?.id,
      amount: 2100.50,
      method: 'bank',
      status: 'approved',
      notes: 'Large withdrawal - approved by manager',
      createdAt: new Date('2024-04-09T10:30:00Z'),
      updatedAt: new Date('2024-04-10T13:45:00Z'),
      processedAt: new Date('2024-04-10T13:45:00Z'),
      transactionId: 'BANK_456'
    }
  ]

  // Insert withdrawal requests
  for (const withdrawal of sampleWithdrawals) {
    await prisma.withdrawal_requests.create({ data: withdrawal })
  }

  console.log(`✅ Successfully seeded ${sampleWithdrawals.length} withdrawal requests`)
}

main()
  .catch((e) => {
    console.error('❌ Error seeding withdrawal requests:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

