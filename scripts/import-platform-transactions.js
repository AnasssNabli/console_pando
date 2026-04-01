const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function main() {
  const filePath = path.join(__dirname, '..', 'Platform_Old_Transactions-01-01-2026.json');
  
  console.log('Reading JSON file...');
  const rawData = fs.readFileSync(filePath, 'utf8');
  const transactions = JSON.parse(rawData);
  
  console.log(`Found ${transactions.length} transactions to import`);
  
  let inserted = 0;
  let skipped = 0;
  let errors = 0;
  
  for (const tx of transactions) {
    try {
      // Check for duplicate by stripe_charge_id
      if (tx.stripe_charge_id) {
        const existing = await prisma.stripe_transactions.findFirst({
          where: { stripe_charge_id: tx.stripe_charge_id }
        });
        
        if (existing) {
          skipped++;
          continue;
        }
      }
      
      // Insert the transaction
      await prisma.stripe_transactions.create({
        data: {
          stripe_charge_id: tx.stripe_charge_id || `import_${tx.id}_${Date.now()}`,
          stripe_payment_intent: tx.stripe_payment_intent || '',
          stripe_customer_id: tx.stripe_customer_id || '',
          stripe_invoice_id: tx.stripe_invoice_id || null,
          stripe_balance_tx_id: tx.stripe_balance_tx_id || null,
          user_id: tx.userId || null,
          amount: tx.amount || 0,
          fee: tx.fee || 0,
          net_amount: tx.net_amount || tx.amount || 0,
          amount_refunded: tx.amount_refunded || 0,
          currency: (tx.currency || 'USD').toUpperCase(),
          fee_currency: (tx.fee_currency || tx.currency || 'USD').toUpperCase(),
          amount_usd: tx.amount_usd || tx.amount || 0,
          fee_usd: tx.fee_usd || 0,
          net_amount_usd: tx.net_amount_usd || tx.amount_usd || tx.amount || 0,
          status: tx.status || 'unknown',
          type: tx.type || 'charge',
          description: tx.description || null,
          payment_method_type: tx.payment_method_type || 'card',
          receipt_url: tx.receipt_url || null,
          stripe_account_version: tx.stripe_account_version || 'v1',
          metadata: tx.metadata || null,
          raw_payload: tx.raw_payload || tx,
          created_at: tx.createdAt ? new Date(tx.createdAt) : new Date(),
          updated_at: new Date()
        }
      });
      
      inserted++;
      
      if (inserted % 100 === 0) {
        console.log(`Progress: ${inserted} inserted, ${skipped} skipped, ${errors} errors`);
      }
    } catch (error) {
      errors++;
      console.error(`Error inserting tx ${tx.id || tx.stripe_charge_id}:`, error.message);
    }
  }
  
  console.log('\n=== Import Complete ===');
  console.log(`Inserted: ${inserted}`);
  console.log(`Skipped (duplicates): ${skipped}`);
  console.log(`Errors: ${errors}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });

