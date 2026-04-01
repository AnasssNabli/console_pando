import prisma from '../lib/prisma'

const fakeClients = [
  {
    userId: 'user_1',
    email: 'john.smith@gmail.com',
    name: 'John Smith',
    currentPlan: 'pro',
    planStatus: 'active',
    connectedProfiles: 5,
    aiTokensUsage: 15000,
    nextPaymentDate: new Date('2025-01-15'),
    installDate: new Date('2024-06-10')
  },
  {
    userId: 'user_2',
    email: 'sarah.johnson@outlook.com',
    name: 'Sarah Johnson',
    currentPlan: 'starter',
    planStatus: 'active',
    connectedProfiles: 2,
    aiTokensUsage: 5000,
    nextPaymentDate: new Date('2025-01-20'),
    installDate: new Date('2024-08-15')
  },
  {
    userId: 'user_3',
    email: 'michael.chen@yahoo.com',
    name: 'Michael Chen',
    currentPlan: 'enterprise',
    planStatus: 'active',
    connectedProfiles: 15,
    aiTokensUsage: 50000,
    nextPaymentDate: new Date('2025-01-25'),
    installDate: new Date('2024-03-20')
  },
  {
    userId: 'user_4',
    email: 'emma.wilson@hotmail.com',
    name: 'Emma Wilson',
    currentPlan: 'free',
    planStatus: 'trial',
    connectedProfiles: 1,
    aiTokensUsage: 500,
    nextPaymentDate: new Date('2025-01-10'),
    installDate: new Date('2024-12-01')
  },
  {
    userId: 'user_5',
    email: 'david.brown@gmail.com',
    name: 'David Brown',
    currentPlan: 'pro',
    planStatus: 'active',
    connectedProfiles: 8,
    aiTokensUsage: 25000,
    nextPaymentDate: new Date('2025-01-18'),
    installDate: new Date('2024-05-12')
  },
  {
    userId: 'user_6',
    email: 'lisa.garcia@company.com',
    name: 'Lisa Garcia',
    currentPlan: 'starter',
    planStatus: 'active',
    connectedProfiles: 3,
    aiTokensUsage: 8000,
    nextPaymentDate: new Date('2025-01-22'),
    installDate: new Date('2024-09-05')
  },
  {
    userId: 'user_7',
    email: 'james.martinez@business.com',
    name: 'James Martinez',
    currentPlan: 'pro',
    planStatus: 'active',
    connectedProfiles: 6,
    aiTokensUsage: 18000,
    nextPaymentDate: new Date('2025-01-16'),
    installDate: new Date('2024-07-20')
  },
  {
    userId: 'user_8',
    email: 'sophia.anderson@email.com',
    name: 'Sophia Anderson',
    currentPlan: 'free',
    planStatus: 'trial',
    connectedProfiles: 1,
    aiTokensUsage: 300,
    nextPaymentDate: new Date('2025-01-08'),
    installDate: new Date('2024-12-15')
  },
  {
    userId: 'user_9',
    email: 'robert.taylor@corp.com',
    name: 'Robert Taylor',
    currentPlan: 'enterprise',
    planStatus: 'active',
    connectedProfiles: 20,
    aiTokensUsage: 75000,
    nextPaymentDate: new Date('2025-02-01'),
    installDate: new Date('2024-02-10')
  },
  {
    userId: 'user_10',
    email: 'olivia.thomas@startup.io',
    name: 'Olivia Thomas',
    currentPlan: 'starter',
    planStatus: 'active',
    connectedProfiles: 4,
    aiTokensUsage: 10000,
    nextPaymentDate: new Date('2025-01-12'),
    installDate: new Date('2024-10-08')
  },
  {
    userId: 'user_11',
    email: 'william.moore@gmail.com',
    name: 'William Moore',
    currentPlan: 'pro',
    planStatus: 'canceled',
    connectedProfiles: 7,
    aiTokensUsage: 20000,
    nextPaymentDate: null,
    installDate: new Date('2024-04-15')
  },
  {
    userId: 'user_12',
    email: 'emily.jackson@outlook.com',
    name: 'Emily Jackson',
    currentPlan: 'starter',
    planStatus: 'active',
    connectedProfiles: 2,
    aiTokensUsage: 6000,
    nextPaymentDate: new Date('2025-01-14'),
    installDate: new Date('2024-11-01')
  },
  {
    userId: 'user_13',
    email: 'daniel.white@yahoo.com',
    name: 'Daniel White',
    currentPlan: 'pro',
    planStatus: 'active',
    connectedProfiles: 9,
    aiTokensUsage: 28000,
    nextPaymentDate: new Date('2025-01-19'),
    installDate: new Date('2024-06-25')
  },
  {
    userId: 'user_14',
    email: 'ava.harris@company.net',
    name: 'Ava Harris',
    currentPlan: 'free',
    planStatus: 'trial',
    connectedProfiles: 1,
    aiTokensUsage: 200,
    nextPaymentDate: new Date('2025-01-05'),
    installDate: new Date('2024-12-20')
  },
  {
    userId: 'user_15',
    email: 'christopher.martin@business.org',
    name: 'Christopher Martin',
    currentPlan: 'enterprise',
    planStatus: 'active',
    connectedProfiles: 12,
    aiTokensUsage: 45000,
    nextPaymentDate: new Date('2025-01-28'),
    installDate: new Date('2024-04-05')
  }
]

async function seedClients() {
  console.log('🌱 Starting to seed clients...')

  try {
    // Clear existing clients
    console.log('🗑️  Clearing existing clients...')
    await prisma.clients.deleteMany({})

    // Insert fake clients
    console.log('📝 Inserting fake clients...')
    let count = 0
    for (const client of fakeClients) {
      await prisma.clients.create({
        data: client
      })
      count++
      console.log(`   ✅ Created client: ${client.name} (${client.email})`)
    }

    console.log(`\n✨ Successfully seeded ${count} clients!`)
  } catch (error) {
    console.error('❌ Error seeding clients:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

seedClients()
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })

