const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function findOrg() {
  try {
    const stripeCustomerId = 'cus_TmGMtXKLQ8wXX0'
    
    const org = await prisma.organizations.findFirst({
      where: { 
        stripe_customer_id: stripeCustomerId
      },
      include: {
        client_organizations: {
          include: {
            clients: {
              include: {
                affiliates: true
              }
            }
          }
        }
      }
    })
    
    if (org) {
      console.log('Organization found:')
      console.log(JSON.stringify({
        id: org.id,
        name: org.name,
        contactEmail: org.contactEmail,
        phoneNumber: org.phoneNumber,
        stripe_customer_id: org.stripe_customer_id,
        industry: org.industry,
        teamSize: org.teamSize,
        aiTokens: org.aiTokens,
        createdAt: org.createdAt,
        updatedAt: org.updatedAt,
        clients: org.client_organizations.map(co => ({
          clientId: co.clients.id,
          email: co.clients.email,
          name: co.clients.name,
          whatsapp: co.clients.whatsapp,
          country: co.clients.country,
          country_code: co.clients.country_code,
          role: co.role,
          affiliate: co.clients.affiliates ? {
            id: co.clients.affiliates.id,
            name: co.clients.affiliates.name,
            email: co.clients.affiliates.email
          } : null
        }))
      }, null, 2))
    } else {
      console.log(`No organization found with stripe_customer_id: ${stripeCustomerId}`)
      
      // Check if there are any transactions with this customer ID
      const transactions = await prisma.stripe_transactions.findMany({
        where: {
          stripe_customer_id: stripeCustomerId
        },
        select: {
          id: true,
          stripe_charge_id: true,
          user_email: true,
          created_at: true
        },
        take: 5
      })
      
      if (transactions.length > 0) {
        console.log(`\nFound ${transactions.length} transaction(s) with this stripe_customer_id:`)
        transactions.forEach((tx, i) => {
          console.log(`${i + 1}. Transaction ID: ${tx.id}`)
          console.log(`   Charge ID: ${tx.stripe_charge_id}`)
          console.log(`   User Email: ${tx.user_email || 'null'}`)
          console.log(`   Created: ${tx.created_at}`)
        })
      }
    }
    
  } catch (error) {
    console.error('Error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

findOrg()

