#!/bin/bash
# Cron job to sync Stripe payouts every 10 minutes
# Add to crontab: */10 * * * * /var/www/qunvert/scripts/cron-sync-payouts.sh >> /var/log/qunvert-payouts-sync.log 2>&1

cd /var/www/qunvert

# Run the sync script
npx tsx scripts/sync-stripe-payouts.ts

echo "Payouts sync completed at $(date)"

