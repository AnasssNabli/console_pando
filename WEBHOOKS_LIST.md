# Current Payment Webhooks Configuration

## Overview
This document lists all payment webhooks currently configured in the Qunvert Console.

---

## 1. Direct Stripe Webhooks
**Endpoint:** `POST /api/webhooks/stripe/direct`  
**URL:** `https://console.qunvert.com/api/webhooks/stripe/direct`  
**Authentication:** `stripe-signature` header (HMAC verification using `STRIPE_WEBHOOK_SECRET`)

### Supported Events

#### Charge/Transaction Events
- ✅ `charge.succeeded` - Payment successfully completed
- ✅ `charge.failed` - Payment failed
- ✅ `charge.refunded` - Charge was refunded
- ✅ `charge.updated` - Charge details updated
- ✅ `charge.dispute.created` - Dispute created for a charge
- ✅ `charge.dispute.updated` - Dispute updated
- ✅ `payment_intent.succeeded` - Payment intent succeeded
- ✅ `payment_intent.payment_failed` - Payment intent failed
- ✅ `payment_intent.canceled` - Payment intent canceled

#### Payout Events
- ✅ `payout.paid` - Payout completed
- ✅ `payout.failed` - Payout failed
- ✅ `payout.canceled` - Payout canceled
- ✅ `payout.created` - Payout created
- ✅ `payout.updated` - Payout updated

**Total: 14 event types**

---

## 2. Pre-processed Stripe Webhooks (External Backend)
**Endpoint:** `POST /api/webhooks/stripe`  
**URL:** `https://console.qunvert.com/api/webhooks/stripe`  
**Authentication:** `X-admin-key` header (must match `ADMIN_KEY` env variable)

### Supported Events
This endpoint accepts pre-processed transaction data from an external Qunvert backend. The event type is determined by the payload's `type` field:

- ✅ `charge` - Standard payment charge
- ✅ `refund` - Refund transaction
- ✅ `subscription` - Subscription payment (when `stripe_invoice_id` is present)
- ✅ `token_topup` - Token top-up (when `metadata.type === 'token_topup'`)

**Note:** This endpoint accepts any transaction type as long as it includes `stripe_charge_id` in the payload.

**Required Headers:**
```
Content-Type: application/json
X-admin-key: <your-admin-key>
X-Webhook-Source: qunvert-stripe (optional)
X-Stripe-Version: v1 or v2 (optional)
```

---

## 3. Platform Integration Webhooks
**Endpoint:** `POST /api/webhooks/platform`  
**URL:** `https://console.qunvert.com/api/webhooks/platform`  
**Authentication:** `x-admin-key` or `admin-key` header (must match `ADMIN_KEY` env variable)

### Supported Events
This endpoint receives pre-processed transaction data from the platform database:

- ✅ `charge.succeeded` - Payment succeeded (creates/updates transaction and links to affiliate)
- ✅ `charge.failed` - Payment failed
- ✅ `charge.refunded` - Charge refunded
- ✅ Other charge events - Any event type is accepted

**Features:**
- Automatic affiliate linking via `qunvert_click_id` in metadata
- Conversion tracking and commission calculation
- Client record creation/update
- Organization linking

**Required Headers:**
```
Content-Type: application/json
x-admin-key: <your-admin-key>
```

**Payload Structure:**
```json
{
  "event": "charge.succeeded",
  "version": "v1" | "v2",
  "data": {
    "stripeChargeId": "ch_...",
    "amount": 100.00,
    "fee": 2.90,
    "netAmount": 97.10,
    "currency": "USD",
    "status": "succeeded",
    "metadata": {
      "qunvert_click_id": "...",
      "userEmail": "...",
      "planName": "..."
    }
  }
}
```

---

## Summary

| Endpoint | Event Types | Authentication | Source |
|----------|------------|----------------|--------|
| `/api/webhooks/stripe/direct` | 14 Stripe events | `stripe-signature` header | Stripe directly |
| `/api/webhooks/stripe` | Any (charge/refund/subscription) | `X-admin-key` header | External backend |
| `/api/webhooks/platform` | Any charge event | `x-admin-key` header | Platform database |

**Total Webhook Endpoints: 3**  
**Total Event Types Handled: 14+ (direct Stripe) + unlimited (pre-processed)**

---

## Environment Variables Required

- `STRIPE_SECRET_KEY` - Stripe API secret key
- `STRIPE_WEBHOOK_SECRET` - Webhook signing secret (for direct Stripe webhooks)
- `ADMIN_KEY` - Admin key for pre-processed webhook authentication

---

## Notes

1. **Direct Stripe Webhooks** (`/api/webhooks/stripe/direct`):
   - Receives events directly from Stripe
   - Uses HMAC signature verification
   - Automatically creates/updates organizations for new customers
   - Processes both charges and payouts

2. **Pre-processed Stripe Webhooks** (`/api/webhooks/stripe`):
   - Receives pre-processed data from external backend
   - Simpler payload structure
   - Supports both v1 and v2 Stripe account versions
   - Currently syncs to `stripe_transactions` table only (payments table sync is temporarily disabled)

3. **Platform Webhooks** (`/api/webhooks/platform`):
   - Receives transaction data from platform database
   - Includes affiliate linking and conversion tracking
   - Automatically creates/updates client records
   - Supports CORS for cross-origin requests

---

*Last updated: Based on current codebase analysis*


