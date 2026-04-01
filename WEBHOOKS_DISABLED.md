# Webhooks Disabled - Cron Jobs Only

## Status: ✅ Webhooks Disabled, Cron Jobs Active

**Date:** 2025-01-27  
**Reason:** Webhooks were conflicting with cron job sync, causing data inconsistencies over the last 3 days.

---

## Changes Made

### 1. Disabled Webhook Endpoints

The following webhook endpoints have been **DISABLED** to prevent conflicts:

- ❌ `POST /api/webhooks/stripe/direct` - Direct Stripe webhooks
- ❌ `POST /api/webhooks/stripe` - Pre-processed Stripe webhooks

**Note:** The `/api/webhooks/platform` endpoint remains active as it handles organization/user updates, not transaction sync.

### 2. Enabled Cron Jobs

All Stripe data synchronization is now handled **exclusively** by PM2 cron jobs:

| Cron Job | Script | Schedule | Purpose |
|----------|--------|----------|---------|
| `stripe-import` | `scripts/import-stripe-transactions.ts` | Every 5 minutes | Syncs charges and refunds from Stripe |
| `payments-sync` | `scripts/sync-stripe-payments.ts` | Every 5 minutes | Syncs to unified payments table |
| `payouts-sync` | `scripts/sync-stripe-payouts.ts` | Every 10 minutes | Syncs payouts from Stripe |

---

## PM2 Configuration

Cron jobs are configured in `ecosystem.config.js`:

```javascript
{
  name: 'stripe-import',
  script: 'npx',
  args: 'tsx scripts/import-stripe-transactions.ts',
  cron_restart: '*/5 * * * *',  // Every 5 minutes
  autorestart: false,
  watch: false
},
{
  name: 'payments-sync',
  script: 'npx',
  args: 'tsx scripts/sync-stripe-payments.ts',
  cron_restart: '*/5 * * * *',  // Every 5 minutes
  autorestart: false,
  watch: false
},
{
  name: 'payouts-sync',
  script: 'npx',
  args: 'tsx scripts/sync-stripe-payouts.ts',
  cron_restart: '*/10 * * * *',  // Every 10 minutes
  autorestart: false,
  watch: false
}
```

---

## Verification

### Check Cron Job Status

```bash
pm2 list
```

Expected output should show all three cron jobs as `online`:
- `stripe-import` - Status: online
- `payments-sync` - Status: online
- `payouts-sync` - Status: online

### Check Cron Job Logs

```bash
# View logs for stripe-import
pm2 logs stripe-import

# View logs for payments-sync
pm2 logs payments-sync

# View logs for payouts-sync
pm2 logs payouts-sync
```

### Restart Cron Jobs

```bash
# Restart all cron jobs
pm2 restart stripe-import payments-sync payouts-sync

# Or restart individually
pm2 restart stripe-import
pm2 restart payments-sync
pm2 restart payouts-sync
```

---

## Manual Sync (Admin Only)

If you need to manually sync data, use the admin API endpoints:

### Sync Transactions & Refunds
```bash
POST /api/admin/stripe/sync/transactions
```
Requires: Staff authentication  
Syncs: Last 200 charges + 100 refunds from Stripe

### Sync Payouts
```bash
POST /api/admin/stripe/sync/payouts
```
Requires: Staff authentication  
Syncs: All payouts from Stripe

---

## Important Notes

1. **Webhooks are DISABLED** - Do not re-enable webhooks in Stripe dashboard
2. **Cron jobs are the ONLY source** - All Stripe data sync happens via scheduled cron jobs
3. **Data consistency** - Using only cron jobs prevents race conditions and data conflicts
4. **Monitoring** - Monitor cron job logs regularly to ensure sync is working correctly

---

## Troubleshooting

### Cron Jobs Not Running

1. Check PM2 status:
   ```bash
   pm2 list
   ```

2. If jobs are stopped, start them:
   ```bash
   pm2 start ecosystem.config.js --only stripe-import,payments-sync,payouts-sync
   ```

3. Save PM2 configuration:
   ```bash
   pm2 save
   ```

### Data Not Syncing

1. Check cron job logs for errors:
   ```bash
   pm2 logs stripe-import --lines 50
   ```

2. Verify Stripe API key is set:
   ```bash
   echo $STRIPE_SECRET_KEY
   ```

3. Manually trigger sync via admin API to test

### Re-enabling Webhooks (NOT RECOMMENDED)

If you need to re-enable webhooks (not recommended due to conflicts):

1. Remove the early return statements in:
   - `app/api/webhooks/stripe/direct/route.ts`
   - `app/api/webhooks/stripe/route.ts`

2. Uncomment the disabled code blocks

3. **WARNING:** This will cause conflicts with cron jobs and data inconsistencies

---

## Migration Notes

- **Last 3 days of data** may have inconsistencies due to webhook/cron conflicts
- Consider re-syncing the last 3 days manually using the admin sync endpoint
- Monitor data quality after disabling webhooks

---

*Last updated: 2025-01-27*


