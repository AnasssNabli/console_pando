import { PrismaClient } from '@prisma/client'
import { hash } from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Hash the password
  const hashedPassword = await hash('password123', 12)

  // Create test affiliate
  const affiliate = await prisma.affiliate.upsert({
    where: { email: 'test@example.com' },
    update: {},
    create: {
      email: 'test@example.com',
      password: hashedPassword,
      name: 'John Doe',
      commissionRate: 20.0,
      status: 'active'
    }
  })

  console.log('✅ Created affiliate:', affiliate.email)
  console.log('   Name:', affiliate.name)
  console.log('   Commission Rate:', affiliate.commissionRate + '%')

  // Clear existing demo data for this affiliate
  await prisma.conversion.deleteMany({
    where: { affiliateId: affiliate.id }
  })
  await prisma.click.deleteMany({
    where: { affiliateId: affiliate.id }
  })
  console.log('🗑️  Cleared existing demo data')

  // Realistic data arrays with weighted distribution
  const utmSourcesWeighted = [
    ...Array(20).fill('google'),      // 20 items (most popular)
    ...Array(15).fill('facebook'),    // 15 items
    ...Array(10).fill('instagram'),   // 10 items
    ...Array(8).fill('twitter'),      // 8 items
    ...Array(5).fill('linkedin'),     // 5 items
    ...Array(3).fill('youtube'),      // 3 items
    ...Array(2).fill('tiktok'),       // 2 items
    'email', 'reddit', 'pinterest'    // 1 each
  ]
  
  const utmMediums = ['social', 'cpc', 'email', 'organic', 'referral', 'display']
  
  const campaignsWeighted = [
    ...Array(12).fill('summer-sale'),
    ...Array(10).fill('black-friday'),
    ...Array(8).fill('product-launch'),
    ...Array(6).fill('retargeting'),
    ...Array(4).fill('new-year'),
    ...Array(2).fill('brand-awareness')
  ]
  
  const countriesWeighted = [
    ...Array(25).fill('United States'),
    ...Array(10).fill('United Kingdom'),
    ...Array(8).fill('Canada'),
    ...Array(5).fill('Germany'),
    ...Array(4).fill('France'),
    ...Array(3).fill('Australia'),
    'Spain', 'Italy', 'Netherlands', 'Sweden'
  ]
  
  const cities = ['New York', 'London', 'Toronto', 'Berlin', 'Paris', 'Madrid', 'Rome', 'Sydney', 'Amsterdam', 'Stockholm']
  const firstNames = ['john', 'sarah', 'michael', 'emma', 'david', 'olivia', 'james', 'sophia', 'robert', 'isabella', 'william', 'mia', 'thomas', 'charlotte', 'daniel', 'amelia', 'matthew', 'harper', 'christopher', 'evelyn', 'andrew', 'abigail', 'joshua', 'emily', 'ryan', 'madison', 'brian', 'elizabeth', 'kevin', 'avery', 'jason', 'ella', 'anthony', 'scarlett', 'mark', 'grace', 'steven', 'chloe', 'paul', 'victoria', 'alex', 'riley', 'nathan', 'aria', 'benjamin', 'lily', 'samuel', 'hannah', 'lucas', 'zoe']
  const lastNames = ['smith', 'johnson', 'williams', 'brown', 'jones', 'garcia', 'miller', 'davis', 'rodriguez', 'martinez', 'anderson', 'taylor', 'thomas', 'moore', 'jackson', 'martin', 'lee', 'thompson', 'white', 'harris', 'clark', 'lewis', 'robinson', 'walker', 'hall', 'allen', 'young', 'king', 'wright', 'lopez', 'hill', 'scott', 'green', 'adams', 'baker', 'nelson', 'carter', 'mitchell', 'perez', 'roberts', 'turner', 'phillips', 'campbell', 'parker', 'evans', 'edwards', 'collins', 'stewart', 'morris', 'murphy']
  const emailDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'proton.me', 'mail.com', 'aol.com']
  const planNames = ['Starter', 'Professional', 'Business', 'Enterprise']
  const planPrices = [19.00, 49.00, 99.00, 199.00]

  // Helper to get random item
  const random = (arr: any[]) => arr[Math.floor(Math.random() * arr.length)]
  
  // Helper to get date in the past
  const randomPastDate = (daysAgo: number) => {
    const date = new Date()
    date.setDate(date.getDate() - Math.floor(Math.random() * daysAgo))
    return date
  }

  // Create 50 sample clicks with realistic weighted distribution
  console.log('Creating 50 clicks...')
  for (let i = 1; i <= 50; i++) {
    await prisma.click.create({
      data: {
        affiliateId: affiliate.id,
        clickId: `click-${Date.now()}-${i}`,
        utmSource: random(utmSourcesWeighted),
        utmMedium: random(utmMediums),
        utmCampaign: random(campaignsWeighted),
        utmTerm: `keyword-${i}`,
        utmContent: `ad-${i}`,
        country: random(countriesWeighted),
        city: random(cities),
        ipAddress: `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        referrerUrl: `https://${random(['facebook.com', 'google.com', 'twitter.com', 'instagram.com'])}/referrer`,
        timestamp: randomPastDate(30)
      }
    })
  }
  console.log('✅ Created 50 sample clicks with weighted distribution')

  // Get all click IDs
  const clicks = await prisma.click.findMany({
    where: { affiliateId: affiliate.id },
    select: { clickId: true }
  })

  // Create 25 install conversions
  console.log('Creating 25 install conversions...')
  for (let i = 0; i < 25; i++) {
    const firstName = random(firstNames)
    const lastName = random(lastNames)
    const email = `${firstName}.${lastName}${Math.floor(Math.random() * 999)}@${random(emailDomains)}`
    
    await prisma.conversion.create({
      data: {
        affiliateId: affiliate.id,
        clickId: i < clicks.length ? clicks[i].clickId : null,
        type: 'install',
        userEmail: email,
        revenue: 0,
        commission: 0,
        timestamp: randomPastDate(25)
      }
    })
  }
  console.log('✅ Created 25 install conversions')

  // Create 25 active plan conversions
  console.log('Creating 25 active plan conversions...')
  for (let i = 25; i < 50; i++) {
    const firstName = random(firstNames)
    const lastName = random(lastNames)
    const email = `${firstName}-${lastName}${Math.floor(Math.random() * 999)}@${random(emailDomains)}`
    const planIndex = Math.floor(Math.random() * planNames.length)
    const planName = planNames[planIndex]
    const planPrice = planPrices[planIndex]
    const commission = planPrice * 0.20 // 20% commission
    
    await prisma.conversion.create({
      data: {
        affiliateId: affiliate.id,
        clickId: i < clicks.length ? clicks[i].clickId : null,
        type: 'active_plan',
        planName,
        planPrice,
        revenue: planPrice,
        commission,
        userEmail: email,
        timestamp: randomPastDate(20)
      }
    })
  }
  console.log('✅ Created 25 active plan conversions')

  // Clear existing payment methods and withdrawal requests for this affiliate
  await prisma.withdrawalRequest.deleteMany({
    where: { affiliateId: affiliate.id }
  })
  await prisma.paymentMethod.deleteMany({
    where: { affiliateId: affiliate.id }
  })
  console.log('🗑️  Cleared existing payment methods and withdrawal requests')

  // Create sample payment methods
  console.log('Creating sample payment methods...')
  
  // Bank Transfer (Active)
  await prisma.paymentMethod.create({
    data: {
      affiliateId: affiliate.id,
      type: 'bank',
      accountHolder: 'Achraf',
      accountNumber: '****1212',
      routingNumber: '021000021',
      bankName: 'Mercury',
      isActive: true
    }
  })

  // PayPal (Configured but not active)
  await prisma.paymentMethod.create({
    data: {
      affiliateId: affiliate.id,
      type: 'paypal',
      paypalEmail: 'achraf-d-k@hotmail.fr',
      isActive: false
    }
  })

  console.log('✅ Created sample payment methods (Bank: Active, PayPal: Configured)')

  // Create 10 sample withdrawal requests
  console.log('Creating 10 sample withdrawal requests...')
  
  // Note: Total commissions from 25 plans ~ $870 (average $34.80 per conversion)
  // So withdrawals should be less than $870 to have positive balance
  const withdrawalStatuses = ['completed', 'completed', 'completed', 'pending', 'failed', 'completed', 'completed', 'processing', 'completed', 'completed']
  const withdrawalMethods = ['bank', 'paypal', 'bank', 'paypal', 'bank', 'bank', 'paypal', 'bank', 'usdt', 'bank']
  const withdrawalAmounts = [50.00, 75.00, 100.00, 150.00, 80.00, 60.00, 90.00, 120.00, 45.00, 85.00]
  const withdrawalNotes = [
    'Payment sent successfully',
    'Transfer completed',
    'Payment sent successfully',
    null,
    'Insufficient balance',
    'Transfer completed',
    'PayPal transfer completed',
    'Processing payment',
    'Payment sent successfully',
    'Transfer completed'
  ]

  for (let i = 0; i < 10; i++) {
    const status = withdrawalStatuses[i]
    const requestedDate = randomPastDate(60)
    const processedDate = status === 'completed' || status === 'failed' 
      ? new Date(requestedDate.getTime() + Math.random() * 3 * 24 * 60 * 60 * 1000) // 1-3 days after request
      : null

    await prisma.withdrawalRequest.create({
      data: {
        affiliateId: affiliate.id,
        amount: withdrawalAmounts[i],
        method: withdrawalMethods[i],
        status,
        transactionId: `WD-2024-${String(100000 + i).slice(1)}`,
        notes: withdrawalNotes[i],
        createdAt: requestedDate,
        processedAt: processedDate
      }
    })
  }

  console.log('✅ Created 10 sample withdrawal requests')

  console.log('\n🎉 Database seeded successfully!')
  console.log('\nYou can now sign in with:')
  console.log('Email: test@example.com')
  console.log('Password: password123')
  console.log('\nSample Data:')
  console.log('- 50 clicks')
  console.log('- 25 install conversions')
  console.log('- 25 active plan conversions')
  console.log('- 2 payment methods (Bank: Active, PayPal: Configured)')
  console.log('- 10 withdrawal requests')
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

