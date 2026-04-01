import prisma from '../lib/prisma'

const fakeActivityLogs = [
  {
    staffId: '', // Will be set to actual staff ID
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'topup_tokens',
    resource: 'clients',
    resourceId: 'client_001',
    details: {
      clientEmail: 'john.smith@gmail.com',
      clientName: 'John Smith',
      tokensAdded: 10000,
      previousBalance: 15000,
      newBalance: 25000
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) // 2 hours ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'cancel_subscription',
    resource: 'clients',
    resourceId: 'client_002',
    details: {
      clientEmail: 'william.moore@gmail.com',
      clientName: 'William Moore',
      previousPlan: 'pro',
      previousStatus: 'active'
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000) // 5 hours ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'create_charge',
    resource: 'charges',
    resourceId: 'charge_001',
    details: {
      category: 'servers',
      description: 'AWS EC2 Monthly Hosting',
      amount: 450.00,
      currency: 'USD'
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000) // 8 hours ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'topup_tokens',
    resource: 'clients',
    resourceId: 'client_003',
    details: {
      clientEmail: 'sarah.johnson@outlook.com',
      clientName: 'Sarah Johnson',
      tokensAdded: 5000,
      previousBalance: 5000,
      newBalance: 10000
    },
    ipAddress: '192.168.1.101',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',
    createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000) // 12 hours ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'update_charge',
    resource: 'charges',
    resourceId: 'charge_002',
    details: {
      oldData: {
        category: 'ai_spent',
        description: 'OpenAI API Usage',
        amount: 280.00
      },
      newData: {
        category: 'ai_spent',
        description: 'OpenAI API Usage - December',
        amount: 320.00
      }
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 18 * 60 * 60 * 1000) // 18 hours ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'topup_tokens',
    resource: 'clients',
    resourceId: 'client_004',
    details: {
      clientEmail: 'michael.chen@yahoo.com',
      clientName: 'Michael Chen',
      tokensAdded: 25000,
      previousBalance: 50000,
      newBalance: 75000
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) // 1 day ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'create_charge',
    resource: 'charges',
    resourceId: 'charge_003',
    details: {
      category: 'staff_payments',
      description: 'Customer Support Agent - December',
      amount: 2500.00,
      currency: 'USD'
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 36 * 60 * 60 * 1000) // 1.5 days ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'delete_charge',
    resource: 'charges',
    resourceId: 'charge_004',
    details: {
      category: 'tech_charge',
      description: 'Duplicate Entry - Test',
      amount: 50.00,
      currency: 'USD'
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000) // 2 days ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'topup_tokens',
    resource: 'clients',
    resourceId: 'client_005',
    details: {
      clientEmail: 'robert.taylor@corp.com',
      clientName: 'Robert Taylor',
      tokensAdded: 15000,
      previousBalance: 75000,
      newBalance: 90000
    },
    ipAddress: '10.0.0.45',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edge/120.0.0.0',
    createdAt: new Date(Date.now() - 60 * 60 * 60 * 1000) // 2.5 days ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'create_charge',
    resource: 'charges',
    resourceId: 'charge_005',
    details: {
      category: 'tech_charge',
      description: 'SendGrid Email Service',
      amount: 120.00,
      currency: 'USD'
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 72 * 60 * 60 * 1000) // 3 days ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'topup_tokens',
    resource: 'clients',
    resourceId: 'client_006',
    details: {
      clientEmail: 'david.brown@gmail.com',
      clientName: 'David Brown',
      tokensAdded: 8000,
      previousBalance: 25000,
      newBalance: 33000
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 84 * 60 * 60 * 1000) // 3.5 days ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'cancel_subscription',
    resource: 'clients',
    resourceId: 'client_007',
    details: {
      clientEmail: 'expired.user@test.com',
      clientName: 'Expired User',
      previousPlan: 'starter',
      previousStatus: 'active'
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 96 * 60 * 60 * 1000) // 4 days ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'create_charge',
    resource: 'charges',
    resourceId: 'charge_006',
    details: {
      category: 'ai_spent',
      description: 'Claude API Usage',
      amount: 180.00,
      currency: 'USD'
    },
    ipAddress: '192.168.1.101',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',
    createdAt: new Date(Date.now() - 108 * 60 * 60 * 1000) // 4.5 days ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'topup_tokens',
    resource: 'clients',
    resourceId: 'client_008',
    details: {
      clientEmail: 'christopher.martin@business.org',
      clientName: 'Christopher Martin',
      tokensAdded: 20000,
      previousBalance: 45000,
      newBalance: 65000
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 120 * 60 * 60 * 1000) // 5 days ago
  },
  {
    staffId: '',
    staffName: 'Achraf',
    staffEmail: 'admin@qunvert.com',
    action: 'update_charge',
    resource: 'charges',
    resourceId: 'charge_007',
    details: {
      oldData: {
        category: 'servers',
        description: 'DigitalOcean Droplet',
        amount: 150.00
      },
      newData: {
        category: 'servers',
        description: 'DigitalOcean Droplet + Storage',
        amount: 180.00
      }
    },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    createdAt: new Date(Date.now() - 144 * 60 * 60 * 1000) // 6 days ago
  }
]

async function seedActivityLogs() {
  console.log('🌱 Starting to seed activity logs...')

  try {
    // Get the staff member (admin)
    const staff = await prisma.staff.findUnique({
      where: { email: 'admin@qunvert.com' }
    })

    if (!staff) {
      console.error('❌ Staff member not found. Please create a staff account first.')
      return
    }

    console.log(`✅ Found staff: ${staff.name} (${staff.email})`)

    // Clear existing logs
    console.log('🗑️  Clearing existing activity logs...')
    await prisma.activity_logs.deleteMany({})

    // Insert fake logs
    console.log('📝 Inserting fake activity logs...')
    let count = 0
    for (const log of fakeActivityLogs) {
      await prisma.activity_logs.create({
        data: {
          ...log,
          staffId: staff.id
        }
      })
      count++
      const actionFormatted = log.action.replace(/_/g, ' ').toUpperCase()
      console.log(`   ✅ Logged: ${actionFormatted} on ${log.resource} (${new Date(log.createdAt).toLocaleString()})`)
    }

    console.log(`\n✨ Successfully seeded ${count} activity logs!`)
  } catch (error) {
    console.error('❌ Error seeding activity logs:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

seedActivityLogs()
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })

