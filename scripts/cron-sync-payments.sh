#!/bin/bash
# Cron job to sync Stripe payments every 5 minutes
# Add to crontab: */5 * * * * /var/www/qunvert/scripts/cron-sync-payments.sh >> /var/log/qunvert-sync.log 2>&1

cd /var/www/qunvert

# Get a valid staff token for API auth (use the sync endpoint without auth for cron)
# Or call the script directly with ts-node

# Run the sync script
npx tsx scripts/sync-stripe-payments.ts

echo "Sync completed at $(date)"

