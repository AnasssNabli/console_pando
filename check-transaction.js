const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function checkTransaction() {
  try {
    const stripeCustomerId = 'cus_TmGMtXKLQ8wXX0'
    
    const transaction = await prisma.stripe_transactions.findFirst({
      where: {
        stripe_customer_id: stripeCustomerId
      }
    })
    
    if (transaction) {
      console.log('Transaction Details:')
      console.log('ID:', transaction.id)
      console.log('Stripe Charge ID:', transaction.stripe_charge_id)
      console.log('Stripe Customer ID:', transaction.stripe_customer_id)
      console.log('User Email (direct):', transaction.user_email || 'NULL')
      console.log('User Phone:', transaction.user_phone || 'NULL')
      console.log('Status:', transaction.status)
      console.log('Amount:', transaction.amount, transaction.currency)
      console.log('Created:', transaction.created_at)
      
      // Check metadata
      if (transaction.metadata) {
        console.log('\nMetadata:')
        console.log(JSON.stringify(transaction.metadata, null, 2))
      }
      
      // Check raw_payload for email
      if (transaction.raw_payload) {
        const payload = typeof transaction.raw_payload === 'string' 
          ? JSON.parse(transaction.raw_payload) 
          : transaction.raw_payload
        
        console.log('\nRaw Payload Email Sources:')
        console.log('receipt_email:', payload?.receipt_email || 'NULL')
        console.log('billing_details.email:', payload?.billing_details?.email || 'NULL')
        console.log('customer.email:', payload?.customer?.email || 'NULL')
        console.log('customer (type):', typeof payload?.customer)
        
        if (payload?.data?.object) {
          const eventData = payload.data.object
          console.log('\nEvent Data Email Sources:')
          console.log('receipt_email:', eventData?.receipt_email || 'NULL')
          console.log('billing_details.email:', eventData?.billing_details?.email || 'NULL')
          console.log('customer.email:', eventData?.customer?.email || 'NULL')
        }
      }
    } else {
      console.log('No transaction found')
    }
    
  } catch (error) {
    console.error('Error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

checkTransaction()

