import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding sample data...')

  // Find or create test affiliate
  let affiliate = await prisma.affiliate.findUnique({
    where: { email: 'test@example.com' }
  })

  if (!affiliate) {
    const hashedPassword = await bcrypt.hash('password123', 10)
    affiliate = await prisma.affiliate.create({
      data: {
        email: 'test@example.com',
        password: hashedPassword,
        name: 'Test Affiliate',
        commissionRate: 20.0,
        status: 'active'
      }
    })
    console.log('✅ Created test affiliate')
  } else {
    console.log('✅ Found existing test affiliate')
  }

  // Sample countries
  const countries = ['United States', 'United Kingdom', 'Canada', 'Germany', 'France', 'Australia', 'Spain', 'Italy']
  
  // Sample UTM sources
  const utmSources = ['facebook', 'twitter', 'instagram', 'google', 'email', 'linkedin', 'tiktok', 'youtube']
  
  // Sample UTM campaigns
  const campaigns = ['summer_sale', 'spring_promo', 'black_friday', 'new_year', 'product_launch', 'webinar_2024', 'holiday_special']
  
  // Sample UTM mediums
  const mediums = ['social', 'cpc', 'email', 'organic', 'referral', 'display']

  console.log('📊 Creating sample clicks...')
  
  // Create clicks from the last 30 days
  const clicksToCreate = []
  const now = new Date()
  
  for (let i = 0; i < 150; i++) {
    const daysAgo = Math.floor(Math.random() * 30)
    const hoursAgo = Math.floor(Math.random() * 24)
    const timestamp = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000 - hoursAgo * 60 * 60 * 1000)
    
    clicksToCreate.push({
      affiliateId: affiliate.id,
      clickId: `click_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
      utmSource: utmSources[Math.floor(Math.random() * utmSources.length)],
      utmMedium: mediums[Math.floor(Math.random() * mediums.length)],
      utmCampaign: campaigns[Math.floor(Math.random() * campaigns.length)],
      utmTerm: Math.random() > 0.7 ? 'keyword_' + Math.floor(Math.random() * 100) : null,
      utmContent: Math.random() > 0.6 ? 'ad_' + Math.floor(Math.random() * 20) : null,
      country: countries[Math.floor(Math.random() * countries.length)],
      region: 'Region ' + Math.floor(Math.random() * 10),
      city: 'City ' + Math.floor(Math.random() * 50),
      ipAddress: `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      referrerUrl: Math.random() > 0.5 ? 'https://google.com' : 'https://facebook.com',
      landingUrl: 'https://yourapp.com',
      timestamp
    })
  }

  await prisma.click.createMany({
    data: clicksToCreate
  })
  console.log(`✅ Created ${clicksToCreate.length} sample clicks`)

  // Create some conversions (installs and active plans)
  console.log('💰 Creating sample conversions...')
  
  const clicks = await prisma.click.findMany({
    where: { affiliateId: affiliate.id },
    take: 50,
    orderBy: { timestamp: 'desc' }
  })

  const conversionsToCreate = []
  
  // Create 30 installs
  for (let i = 0; i < 30 && i < clicks.length; i++) {
    const click = clicks[i]
    conversionsToCreate.push({
      affiliateId: affiliate.id,
      clickId: click.clickId,
      type: 'install',
      revenue: 0,
      commission: 0,
      userEmail: `user${i}@example.com`,
      timestamp: new Date(click.timestamp.getTime() + Math.random() * 60 * 60 * 1000) // within 1 hour of click
    })
  }

  // Create 15 active plans
  const plans = [
    { name: 'Starter', price: 29 },
    { name: 'Professional', price: 79 },
    { name: 'Business', price: 149 },
    { name: 'Enterprise', price: 299 }
  ]

  for (let i = 0; i < 15 && i < clicks.length; i++) {
    const click = clicks[i]
    const plan = plans[Math.floor(Math.random() * plans.length)]
    const commission = plan.price * (affiliate.commissionRate / 100)
    
    conversionsToCreate.push({
      affiliateId: affiliate.id,
      clickId: click.clickId,
      type: 'active_plan',
      planName: plan.name,
      planPrice: plan.price,
      revenue: plan.price,
      commission: commission,
      userEmail: `user${i + 30}@example.com`,
      timestamp: new Date(click.timestamp.getTime() + Math.random() * 2 * 60 * 60 * 1000) // within 2 hours
    })
  }

  await prisma.conversion.createMany({
    data: conversionsToCreate
  })
  console.log(`✅ Created ${conversionsToCreate.length} sample conversions (${30} installs, ${15} active plans)`)

  console.log('🎉 Sample data seeding complete!')
  console.log(`
📊 Summary:
- Affiliate: test@example.com (password: password123)
- Clicks: ${clicksToCreate.length}
- Installs: 30
- Active Plans: 15
- Countries: ${countries.length}
- UTM Sources: ${utmSources.length}
- Campaigns: ${campaigns.length}
  `)
}

main()
  .catch((e) => {
    console.error('❌ Error seeding data:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
