# Qunvert Conversion Tracking API

## Overview
Send conversion events (signups & subscriptions) to Qunvert Console.  
Supports both **affiliated** users (from affiliate links) and **organic** users.

**API Endpoint:** `https://console.qunvert.com/api/track`

---

## Quick Start

### Step 1: Get the Click ID (Frontend)

When a user visits from qunvert.com with an affiliate link, a cookie is set.  
Read this cookie when user signs up:

```javascript
function getClickId() {
  const match = document.cookie.match(/qunvert_click_id=([^;]+)/);
  return match ? match[1] : null;  // null = organic user
}
```

**Important:** Store this `clickId` in your database when user signs up.

---

### Step 2: Track Signup (Install)

Call this when a new user creates an account:

```javascript
const clickId = getClickId();

const response = await fetch('https://console.qunvert.com/api/track', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    type: 'install',
    clickId: clickId,      // null if organic
    userEmail: user.email
  })
});

const data = await response.json();

// Fire affiliate's pixels if available
if (data.pixels) {
  fireCompleteRegistrationPixels(data.pixels);
}
```

---

### Step 3: Track Subscription (Active Plan)

Call this when a user subscribes to a paid plan:

```javascript
const response = await fetch('https://console.qunvert.com/api/track', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    type: 'active_plan',
    clickId: user.storedClickId,  // From your DB (saved at signup)
    userEmail: user.email,
    planName: 'Pro',
    revenue: 49.99
  })
});

const data = await response.json();

// Fire affiliate's pixels if available
if (data.pixels) {
  firePurchasePixels(data.pixels, { revenue: 49.99, planName: 'Pro' });
}
```

---

## API Reference

### Event Types

| Type | Description | When to Call | Pixel Event Fired |
|------|-------------|--------------|-------------------|
| `visit` | Page visit | Automatically by tracker script | **PageView** |
| `install` | User signup | When user creates an account | **CompleteRegistration** |
| `active_plan` | Subscription | When user subscribes to paid plan | **Purchase** |

### Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `type` | string | ✅ | `visit`, `install`, or `active_plan` |
| `clickId` | string | ❌ | Cookie value (null = organic user) |
| `affiliateId` | string | ❌ | Affiliate ID (for visit events) |
| `userEmail` | string | ❌ | User's email (recommended) |
| `planName` | string | ❌ | Plan name (for active_plan) |
| `revenue` | number | ❌ | Amount in USD (for active_plan) |

### Response Format

**Success - With Affiliate Pixels:**
```json
{
  "success": true,
  "message": "visit tracked successfully",
  "clickId": "abc123",
  "isOrganic": false,
  "pixels": {
    "facebook": "123456789012345",
    "tiktok": "ABCDEFG123456789",
    "google": "G-XXXXXXXXXX"
  }
}
```

**Success - Organic User (no pixels):**
```json
{
  "success": true,
  "message": "install tracked successfully",
  "conversionId": "abc123",
  "isOrganic": true,
  "pixels": null
}
```

**Success - Subscription with Commission:**
```json
{
  "success": true,
  "message": "active_plan tracked successfully",
  "conversionId": "def456",
  "isOrganic": false,
  "commission": 9.99,
  "pixels": {
    "facebook": "123456789012345"
  }
}
```

**Error:**
```json
{
  "error": "Missing required field: type"
}
```

---

## Pixel Tracking Integration

Affiliates can configure their own tracking pixels (Facebook, TikTok, Google Analytics) in the Qunvert Console. When tracking events are fired, the API returns the affiliate's pixel IDs so your site can fire the corresponding events.

### Supported Platforms

| Platform | PageView Event | Registration Event | Purchase Event |
|----------|----------------|-------------------|----------------|
| **Facebook** | `fbq('track', 'PageView')` | `fbq('track', 'CompleteRegistration')` | `fbq('track', 'Purchase', {...})` |
| **TikTok** | `ttq.page()` | `ttq.track('CompleteRegistration')` | `ttq.track('CompletePayment', {...})` |
| **Google Analytics** | `gtag('event', 'page_view')` | `gtag('event', 'sign_up')` | `gtag('event', 'purchase', {...})` |

### Pixel Firing Implementation

Here's how to fire pixels on your site after receiving them from the API:

```javascript
// Helper to load Facebook Pixel
function loadFacebookPixel(pixelId) {
  if (!window.fbq) {
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
    (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  }
  fbq('init', pixelId);
}

// Helper to load TikTok Pixel  
function loadTikTokPixel(pixelId) {
  if (!window.ttq) {
    !function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];
    ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];
    ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};
    for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);
    ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};
    ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";
    ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;
    ttq._o=ttq._o||{};ttq._o[e]=n||{};
    var o=document.createElement("script");o.type="text/javascript";o.async=!0;
    o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];
    a.parentNode.insertBefore(o,a)};}(window,document,'ttq');
  }
  ttq.load(pixelId);
}

// Helper to load Google Analytics
function loadGoogleAnalytics(measurementId) {
  if (!window.gtag) {
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function() { dataLayer.push(arguments); };
    gtag('js', new Date());
  }
  gtag('config', measurementId);
}

// Fire PageView pixels
function firePageViewPixels(pixels) {
  if (!pixels) return;
  
  if (pixels.facebook) {
    loadFacebookPixel(pixels.facebook);
    fbq('track', 'PageView');
  }
  
  if (pixels.tiktok) {
    loadTikTokPixel(pixels.tiktok);
    ttq.page();
  }
  
  if (pixels.google) {
    loadGoogleAnalytics(pixels.google);
    gtag('event', 'page_view');
  }
}

// Fire CompleteRegistration pixels
function fireCompleteRegistrationPixels(pixels) {
  if (!pixels) return;
  
  if (pixels.facebook) {
    loadFacebookPixel(pixels.facebook);
    fbq('track', 'CompleteRegistration');
  }
  
  if (pixels.tiktok) {
    loadTikTokPixel(pixels.tiktok);
    ttq.track('CompleteRegistration');
  }
  
  if (pixels.google) {
    loadGoogleAnalytics(pixels.google);
    gtag('event', 'sign_up');
  }
}

// Fire Purchase pixels
function firePurchasePixels(pixels, data) {
  if (!pixels) return;
  
  if (pixels.facebook) {
    loadFacebookPixel(pixels.facebook);
    fbq('track', 'Purchase', {
      value: data.revenue,
      currency: 'USD',
      content_name: data.planName
    });
  }
  
  if (pixels.tiktok) {
    loadTikTokPixel(pixels.tiktok);
    ttq.track('CompletePayment', {
      value: data.revenue,
      currency: 'USD'
    });
  }
  
  if (pixels.google) {
    loadGoogleAnalytics(pixels.google);
    gtag('event', 'purchase', {
      value: data.revenue,
      currency: 'USD',
      transaction_id: 'sub_' + Date.now()
    });
  }
}
```

---

## Using the Tracker Script (Recommended)

For qunvert.com, include the tracker script which handles everything automatically:

```html
<script src="https://console.qunvert.com/affiliate-tracker.js"></script>
```

The script will:
1. ✅ Track visits automatically on page load
2. ✅ Fire affiliate's PageView pixels
3. ✅ Set the `qunvert_click_id` cookie for attribution

### Manual Tracking (for platform.qunvert.com)

```javascript
// Track user signup
AffiliateTracker.trackInstall('user@example.com')
  .then(response => {
    // Pixels are fired automatically by the tracker
    console.log('Signup tracked:', response);
  });

// Track subscription
AffiliateTracker.trackActivePlan('Pro', 49.99, 'user@example.com')
  .then(response => {
    // Pixels are fired automatically by the tracker
    console.log('Subscription tracked:', response);
  });
```

---

## User Journey Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER JOURNEY                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  [1] User clicks affiliate link                                 │
│      https://qunvert.com?aff=ABC123                             │
│              │                                                  │
│              ▼                                                  │
│  [2] qunvert.com loads affiliate-tracker.js                     │
│      → POST /api/track { type: "visit" }                        │
│      → Response includes affiliate's pixels                     │
│      → 🔥 Fire PageView pixels (FB, TikTok, GA)                 │
│      → Cookie: qunvert_click_id=uuid-xxx-xxx                    │
│              │                                                  │
│              ▼                                                  │
│  [3] User clicks "Get Started" → platform.qunvert.com           │
│              │                                                  │
│              ▼                                                  │
│  [4] User signs up on platform.qunvert.com                      │
│      → Read cookie: qunvert_click_id                            │
│      → POST /api/track { type: "install", clickId: "..." }      │
│      → Response includes affiliate's pixels                     │
│      → 🔥 Fire CompleteRegistration pixels                      │
│              │                                                  │
│              ▼                                                  │
│  [5] User subscribes to paid plan                               │
│      → POST /api/track { type: "active_plan", revenue: 49.99 }  │
│      → Response includes affiliate's pixels                     │
│      → 🔥 Fire Purchase pixels with revenue data                │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Organic vs Affiliated Users

| Scenario | clickId | isOrganic | Pixels | Commission |
|----------|---------|-----------|--------|------------|
| User from affiliate link | `uuid-xxx` | `false` | ✅ Returned | Calculated |
| User direct visit | `null` | `true` | ❌ null | $0 |
| Unknown affiliate | `null` | `true` | ❌ null | $0 |

---

## Testing

### Test Visit with Pixels
```bash
curl -X POST https://console.qunvert.com/api/track \
  -H "Content-Type: application/json" \
  -d '{
    "type": "visit",
    "affiliateId": "AFF_123456"
  }'
```

### Test Signup
```bash
curl -X POST https://console.qunvert.com/api/track \
  -H "Content-Type: application/json" \
  -d '{
    "type": "install",
    "clickId": "test-click-123",
    "userEmail": "test@example.com"
  }'
```

### Test Subscription
```bash
curl -X POST https://console.qunvert.com/api/track \
  -H "Content-Type: application/json" \
  -d '{
    "type": "active_plan",
    "clickId": "test-click-123",
    "userEmail": "test@example.com",
    "planName": "Pro",
    "revenue": 49.99
  }'
```

---

## CORS

The API supports CORS from any origin:
- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Methods: POST, OPTIONS`
- `Access-Control-Allow-Headers: Content-Type`

---

## Affiliate Pixel Management

Affiliates can configure their tracking pixels in the Qunvert Console dashboard under **Tracking & Attribution > Tracking Pixels**.

### Supported Platforms:
- **Meta Pixel** (Facebook/Instagram)
- **TikTok Pixel**
- **Google Analytics** (GA4)

Each pixel can be enabled/disabled independently. When disabled, that platform's pixel won't be returned in API responses.

---

## Questions?

Contact: admin@qunvert.com
