# Qunvert Console

A comprehensive backoffice/admin application for managing affiliates, clients, transactions, payouts, and operational charges. Built with Next.js 14, TypeScript, Prisma, and PostgreSQL.

## 🚀 Features

### Dashboard
- **Live Stats Ticker**: Visitors online, conversions, revenue, active countries
- **Revenue consistency** - Dashboard "Revenue Today" matches Payments page "Total Revenue" (using same calculation formula)
  - Formula: Sum of (Total success (gross) - fees - total refunds) for each payment method
  - Includes all succeeded transactions, even those refunded later
  - Same calculation approach as Total Revenue card on Payments page
- **Interactive 3D Globe**: Real-time global activity visualization
- **Live Activity Feed**: Recent clicks, conversions, and transactions
  - Country flags based on `country_code` from clients table
  - Automatic country name to code conversion for proper flag display
- **Real-time Updates**: Auto-refreshing every 5-30 seconds
- **Responsive Design**: Optimized for desktop and mobile devices
- **Animated Branding**: "Qunvert" text with animated gradient using primary color

### Analytics
- Traffic and conversion analytics with interactive charts
- **Default date: Today** for immediate daily insights
- Date range filters matching Payments page
- Geographic breakdown of visitors and conversions

### Clients Management
- View all clients with detailed information
- **Search** by name, email, or WhatsApp number
- Track install dates, current plans, and status
- Monitor connected profiles and AI token usage
- **Country flags** displayed next to client emails (auto-detected from IP or phone)
- **Top Countries Modal** - View top 5 countries by installs & revenue with date filters
- **Auto country detection** from phone number prefix (+213→DZ, +212→MA, etc.)
- **Real billing history** from unified `payments` table (all payment methods)
  - Displays charges, refunds with proper status indicators
  - Refunds show with orange "Refunded" badge and negative amounts
  - Includes console payment records (topups and subscriptions) with payment method tracking
- **WhatsApp contact modal** - choose between wa.me (mobile) or web.whatsapp.com
- **WhatsApp contact tracking** - "Contacted" badge appears after clicking WhatsApp, logs who contacted which client
- **Login as Client** - Admin can impersonate clients on platform.qunvert.com
- **Platform Settings Modal** - Manage platform users directly from console
  - View user information and organizations
  - Create subscriptions with payment method tracking (CIH Bank, RedotPay, Binance, Staff Access)
  - Topup tokens with payment method tracking and balance display
  - All payment information logged to activity_logs for audit
- **Right-side drawer** for client details with single scrollable view:
  - Client header with country flag and status
  - Info grid (Install date, Plan, Tokens, Profiles)
  - Affiliate information if applicable
  - Complete billing history
- **Page jump navigation** - Jump directly to any page number
- Responsive table and card views

### Affiliates Management
- Complete affiliate directory with **country flags**
- Track **clicks**, installs, revenue, and pending payments
- **Revenue calculation** from unified `payments` table (not transactions)
- **Clicks column** - Shows total click count for each affiliate's referral links
- Filter by status (All/Active/Suspended)
- **Login as affiliate** - Admin can impersonate any affiliate to see their view
- Summary cards with key metrics (excluding system/admin accounts)
- **System email exclusion** - Admin emails automatically excluded from list and calculations
- Merged Name/Email column for cleaner layout
- Detailed affiliate information

### Payments (Unified)
- **Unified payment view** - All transactions from Stripe, RedotPay (HK), Binance, PayPal, CIH Bank
- **Payment method cards** - Individual stats per provider showing succeeded transaction count and **net revenue**
  - Each card displays: Number of succeeded transactions (excluding refunds)
  - **Card revenue calculation**: Total success (ALL succeeded, including refunded) - fees - total refunds
  - Formula: `Total Success (gross) - Fees - Total Refunds` for each payment method
  - Example: Stripe card shows net revenue after deducting fees and refunds
- **Total Revenue card** - Shows net revenue (sum of all payment method revenues) across all payment methods
  - Displays the sum of all payment method card revenues
  - Shows count of succeeded transactions (excluding refunds)
  - **Matches Dashboard "Revenue Today"** - Uses same calculation formula for consistency
- **Revenue calculation** - Accurate net per payment method using explicit formula
- **Transaction recovery** - Script available to recover missing transactions from activity logs (`scripts/recover-cih-transactions.ts`)
- **Payment method icons** - Visual indicators for each payment provider
- **RedotPay indicator** - HK payments show RedotPay icon in Amount column
- **Customer information** - Name, email, country with flags (client flag prioritized over Stripe flag)
  - **Automatic client association** - Payments are automatically linked to clients by email matching
  - If a payment has an email but no client_id, the system searches for a matching client and associates them
  - This prevents "Unknown" customer display in payment details
- **WhatsApp icon** for quick contact with "Contacted" tracking
- **Amount display** - USD with original currency on hover, fees in red
- **Transaction badges** - Subscription, Top-up based on transaction type and metadata
- **Card details** - Brand icons (Visa, Mastercard, Amex), last 4 digits
- **Status indicators** - Succeeded, Failed, Pending, Refunded
- **Left-side detail modal** with comprehensive information:
  - Amount breakdown (Gross, Fees, Net)
  - Customer details with country flags (client flag prioritized)
  - **WhatsApp button** with popup to choose Mobile App (wa.me) or WhatsApp Web
  - Payment method details (card expiry, country, network, funding type)
  - Failure reasons for failed payments
  - Risk analysis (risk level, score, network status)
  - Organization/Client references
  - Full metadata display
  - Collapsible raw payload viewer
- **Advanced filters**:
  - Payment method (Stripe, Redot/HK, CIH Bank, PayPal, Binance)
  - Status (All, Succeeded, Failed, Refunded, Pending)
  - Country filter with flags (normalized - MA/Morocco shown as single entry)
  - Date range (Today, Yesterday, This week, Last week, Last 7 days, This month, Last month, Last 30 days, Last 90 days, This year, All time)
  - **Default date: Today** for immediate daily insights
- **Search** - Search by email or customer name
- **Stripe-style pagination**
- **Toggleable right sidebar** (hide/show on small screens) with:
  - Status breakdown chart with amounts
    - **Succeeded**: Total amount of ALL succeeded transactions (including those refunded later)
    - **Refunded**: Total refunded amount (both status='refunded' and type='refund')
    - **Failed**: Total failed transaction amounts
  - Fees total (from all succeeded transactions)
  - **Net Profit** - Calculated as: Total succeed (gross) - fees - total refund
    - Formula: `Total Success (ALL succeeded) - Fees - Total Refunds`
    - Includes all succeeded transactions, even those refunded later
    - Matches the calculation used in payment method cards
  - Refunded amount display (for transparency)
  - Income chart with dynamic intervals (hours/days/weeks based on date range)
  - **Failed Payments by Country** - Top 15 countries with highest failure counts:
    - Country flags with normalized names (MA/Morocco as one)
    - **Income per country** - Shows total revenue generated per country
    - Failed/Total transaction counts
    - Failure rate percentage with color-coded badges
    - Total income from listed countries at bottom
- **Manual sync button** - Sync transactions using shared sync function (last 24 hours + historical)
- **Cron job sync** - Automatic sync every 5 minutes using shared sync function
  - Always fetches last 24 hours to ensure no recent transactions are missed
  - Uses same logic as manual sync button for consistency
  - Shared function in `lib/stripeSync.ts` ensures single source of truth

### Payouts
- Track Stripe payout information with USD conversion
- **Manual sync from Stripe** - Sync all payouts via Stripe SDK
- **Cron job sync** - Automatic sync every 10 minutes
- **Interactive analytics charts** with payout trends
- **Redesigned UI** matching Payments page style:
  - **Summary cards**: Paid (total paid), Upcoming (pending balance), Total Revenue (paid + upcoming)
  - Conditional In Transit / Pending cards when applicable
  - Stripe icons on each row
  - Amount display with original currency and USD conversion
- View payout ID, amount, fees, net (all in USD), arrival date, and status
- Filter by status (All, Paid, In Transit, Pending)
- **Live Stripe balance integration** - Fetches pending/available balance for accurate upcoming amounts
- Historical data stored for reporting and analysis

### Charges Management
- Track operational expenses:
  - Servers
  - AI (OpenAI) expenses
  - Staff payments
  - Tech charges
  - Freelance
  - Advertising
  - Office Rent
  - Other
- Full CRUD operations (Create, Read, Update, Delete)
- Category-based filtering
- **Export PDF by month** - generates professional PDF report for accounting
- Summary cards:
  - Net Balance (income vs expenses)
  - Total Expenses
  - Funds Received
  - Last Month Expenses
  - Per-category breakdown
- Sortable columns (Date, Category, Amount)
- Beautiful modal for adding/editing charges

### Tickets
- Team error tracking with professional dashboard UI
- Assign tickets to staff members (only users with "can be assigned" enabled)
- **Right-side drawer** for full ticket details on row click
- **Image uploads** via Supabase Storage (tickets bucket)
  - Multi-image upload
  - Paste images directly from clipboard
  - Clickable gallery lightbox in ticket drawer
- Status & priority tracking with filters and stats cards

### Staff Settings & Profile
- Personal profile management
- Update name and email
- **Profile image upload** via Supabase Storage
- Secure password change
- Account information display:
  - Staff ID
  - Role (Admin/Agent)
  - Account status
  - Member since date
- Real-time profile updates across the app

## 🛠️ Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: PostgreSQL (Supabase)
- **ORM**: Prisma
- **Storage**: Supabase Storage (profile images, ticket images)
- **Styling**: Tailwind CSS
- **Icons**: Solar Icons (Iconify)
- **State Management**: Zustand
- **Data Fetching**: SWR
- **Authentication**: JWT
- **UI Components**: Headless UI
- **Internationalization**: Custom i18n with Zustand (5 languages)

## 📋 Prerequisites

- Node.js 18+ 
- PostgreSQL database (Supabase recommended)
- npm or yarn

## 🔧 Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Qunvert_backoffice
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   
   Create a `.env.local` file in the root directory:
   ```env
   # Database
   DATABASE_URL="postgresql://user:password@host:port/database"
   
   # JWT Authentication
   JWT_SECRET="your-secret-key-here"
   
   # Supabase Storage (for profile images)
   NEXT_PUBLIC_SUPABASE_URL="https://your-project-id.supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="your-supabase-anon-key"
   
   # Stripe Integration
   STRIPE_SECRET_KEY="sk_live_..."
   STRIPE_WEBHOOK_SECRET="whsec_..."
   
   # Platform API Integration
   PLATFORM_API_URL="https://api.qunvert.com"
   ADMIN_KEY="your-admin-api-key-here"
   
   # Environment
   NODE_ENV="development"
   ```
   
   > 📘 **Note**: For detailed environment variable setup, see [ENV_SETUP.md](./ENV_SETUP.md)
   > 📘 **Note**: For detailed Supabase Storage setup, see [SUPABASE_STORAGE_SETUP.md](./SUPABASE_STORAGE_SETUP.md)

4. **Set up the database**
   ```bash
   # Generate Prisma Client
   npx prisma generate
   
   # Push schema to database
   npx prisma db push
   
   # (Optional) Seed initial data
   npm run seed
   ```

5. **Create the first staff account**
   
   The application uses staff authentication. Create your first admin account:
   ```bash
   npx tsx scripts/create-staff-direct.ts
   ```
   
   Or use the setup API endpoint (only works when no staff exists):
   ```bash
   POST http://localhost:3000/api/setup/staff
   Content-Type: application/json
   
   {
     "email": "admin@qunvert.com",
     "name": "Admin Name",
     "password": "YourSecurePassword",
     "role": "admin"
   }
   ```

6. **Run the development server**
   ```bash
   npm run dev
   ```

   The application will be available at `http://localhost:3000`

## 🔐 Authentication

### Staff Authentication

The application uses a dedicated staff authentication system:

- **Login**: `/auth` - Staff sign-in page
- **API Endpoint**: `/api/staff/auth/signin`
- **Token-based**: JWT tokens for API authentication

### Access Control

- All admin routes require staff authentication
- Staff accounts are managed separately from affiliate accounts
- Role-based access control (admin, support, manager)

## 📁 Project Structure

```
Qunvert_backoffice/
├── app/                    # Next.js app directory
│   ├── api/                # API routes
│   │   ├── admin/          # Admin endpoints
│   │   ├── affiliate/      # Affiliate endpoints
│   │   ├── auth/           # Authentication
│   │   └── staff/          # Staff authentication
│   ├── auth/               # Auth pages
│   ├── charges/            # Charges management
│   ├── clients/             # Clients page
│   ├── affiliates/          # Affiliates page
│   ├── payments/            # Unified payments page
│   ├── payouts/             # Payouts page
│   └── dashboard/           # Dashboard pages
├── components/              # React components
│   ├── layout/              # Layout components
│   ├── ui/                  # UI components
│   └── charges/             # Charge-specific components
├── lib/                      # Utility libraries
│   ├── prisma.ts            # Prisma client singleton
│   ├── auth.ts              # Authentication helpers
│   └── staffAuth.ts         # Staff authentication
├── prisma/                   # Prisma schema and migrations
│   └── schema.prisma        # Database schema
├── scripts/                  # Utility scripts
│   ├── import-stripe-transactions.ts  # Cron job for syncing Stripe transactions (every 5 min)
│   │   - Uses shared sync function from `lib/stripeSync.ts`
│   │   - Always fetches last 24 hours to ensure no missed transactions
│   ├── sync-stripe-payouts.ts   # Cron job for syncing Stripe payouts (every 10 min)
│   ├── sync-payments-manual.ts  # Manual sync script for payments table
│   └── recover-cih-transactions.ts  # Script to recover missing CIH Bank transactions from activity logs
│       - Finds CIH Bank transactions in activity_logs and recreates them in payments table
│       - Useful for recovering transactions lost during data cleanup
└── store/                    # Zustand stores
```

## 🗄️ Database Schema

Key models:
- **staff**: Staff/admin users
- **affiliates**: Affiliate accounts
- **clients**: Client accounts (with country detection from phone/IP)
- **organizations**: Organization accounts with Stripe customer IDs
- **client_organizations**: Many-to-many relationship between clients and organizations
- **payments**: Unified payments table (Stripe, RedotPay, Binance, PayPal, CIH Bank)
- **stripe_transactions**: Stripe payment transactions (linked to organizations via `stripe_customer_id`)
- **stripe_payouts**: Stripe payout records with USD conversion
- **app_charges**: Operational charges/expenses
- **activity_logs**: Activity logging including payment method tracking for subscriptions and topups
- **clicks**: Click tracking (with GeoIP country detection)
- **conversions**: Conversion tracking

## 🎨 UI/UX Features

- **Glass Morphism**: Modern glass card design
- **Dark Mode**: Full dark mode support
- **Responsive**: Mobile-first responsive design
- **Animations**: Smooth transitions and hover effects
- **Loading States**: Skeleton loaders and loading indicators
- **Icons**: Beautiful Solar icons throughout

## 🌍 Internationalization (i18n)

The application supports multiple languages with a built-in translation system.

### Supported Languages

| Language | Code | Flag |
|----------|------|------|
| English | `en` | 🇬🇧 |
| French | `fr` | 🇫🇷 |
| Spanish | `es` | 🇪🇸 |
| Italian | `it` | 🇮🇹 |
| Dutch | `nl` | 🇳🇱 |

### Language Selector

A language selector is available in the top navigation bar. Users can switch languages at any time, and the preference is persisted in localStorage.

### Translation Files

Translation files are stored in the `/messages` directory:

```
messages/
├── en.json    # English (default)
├── fr.json    # French
├── es.json    # Spanish
├── it.json    # Italian
└── nl.json    # Dutch
```

### Using Translations in Components

```typescript
import { useTranslations } from '@/lib/useTranslations'

export default function MyComponent() {
  const { t } = useTranslations('nav')
  
  return <h1>{t('dashboard')}</h1>
}
```

### Translation Structure

Translations are organized by namespace:

- `common` - Common words (save, cancel, delete, loading states, date filters, etc.)
- `nav` - Navigation menu items
- `auth` - Authentication (login, logout, password, etc.)
- `dashboard` - Dashboard-specific text
- `activity` - Activity feed text (live updates, connection status)
- `clients` - Clients page (search, modals, top countries, WhatsApp)
- `affiliates` - Affiliates page (stats, impersonation)
- `payments` - Payments page (filters, stats, modal)
- `payouts` - Payouts page (stats, table headers)
- `withdrawals` - Withdrawals page (requests, approvals)
- `charges` - Charges page (categories, PDF export)
- `users` - Users page (team members, roles)
- `logs` - Logs page (audit trail)
- `settings` - Settings page (profile, password)
- `userMenu` - User menu items
- `analytics` - Analytics page
- `globe` - Globe component
- `errors` - Error messages (failed actions)
- `messages` - Success/notification messages
- `notifications` - Notification center

### Adding a New Language

1. Create a new JSON file in `/messages` (e.g., `de.json` for German)
2. Copy the structure from `en.json`
3. Translate all strings
4. Add the language to `/store/languageStore.ts`:

```typescript
export const languages: LanguageInfo[] = [
  // ... existing languages
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪' },
]
```

5. Import the file in `/lib/i18n.ts`:

```typescript
import de from '@/messages/de.json'

const messages: Record<Locale, Messages> = {
  // ... existing
  de,
}
```

## 📝 API Routes

### Admin Routes
- `GET /api/admin/stats` - Global statistics
- `GET /api/admin/clients` - Client list with search
- `GET /api/admin/clients/[id]/billing` - Client billing history (charges, refunds, and console payments)
- `GET /api/admin/clients/[id]/organizations` - Get client organizations from console DB
- `GET /api/admin/clients/[id]/payment-history` - Get payment history from activity_logs
- `POST /api/admin/clients/impersonate` - Login as client (admin only)
- `GET /api/admin/clients/whatsapp-contact` - Get contacted clients list
- `POST /api/admin/clients/whatsapp-contact` - Log WhatsApp contact (tracks who contacted which client)
- `GET /api/admin/affiliates` - Affiliate list
- `POST /api/admin/affiliates/impersonate` - Login as affiliate (admin only)
- `GET /api/admin/dashboard-stats` - Top countries by installs/revenue
- `GET /api/admin/payouts` - Payout list with USD values
- `GET /api/admin/charges` - Charges list with month filter
- `POST /api/admin/charges` - Create charge
- `PUT /api/admin/charges/[id]` - Update charge
- `DELETE /api/admin/charges/[id]` - Delete charge
- `GET /api/admin/global-activity` - Live activity feed with deduplicated revenue
  - Country flags based on `country_code` from clients table
  - Automatic country name to code conversion for transactions, clicks, and conversions

### Payments Routes
- `GET /api/admin/payments` - Unified payments list with filters, revenue stats per payment method
- `GET /api/admin/payments/[id]` - Single payment details with Stripe PaymentMethod expansion and client data
- `POST /api/admin/payments/sync` - Manual sync Stripe transactions to payments table (200 at a time)
- `GET /api/admin/payments/chart` - Income chart data with dynamic time intervals
- `GET /api/admin/payments/failure-by-country` - Failed payment statistics by country (top 15)

### Platform API Proxy Routes
- `GET /api/admin/platform/user/email/[email]` - Get user by email from platform API
- `GET /api/admin/platform/user/[userId]/organizations` - Get user organizations from platform API
- `GET /api/admin/platform/plans` - List available subscription plans
- `POST /api/admin/platform/subscription` - Create subscription (logs payment method)
- `POST /api/admin/platform/tokens/topup` - Topup tokens (logs payment method)
- `GET /api/admin/platform/tokens/balance/[organizationId]` - Get token balance

### Stripe Integration Routes
- `POST /api/admin/stripe/sync/transactions` - Manual sync transactions and refunds from Stripe
  - Uses shared sync function (`lib/stripeSync.ts`)
  - Always fetches last 24 hours + historical (up to 200 charges, 100 refunds)
  - Same logic as cron job for consistency
- `POST /api/admin/stripe/sync/payouts` - Manual sync payouts from Stripe
- `GET /api/admin/stripe/charts/transactions` - Transaction chart data (hourly/daily/weekly)
- `GET /api/admin/stripe/charts/payouts` - Payout chart data
- `GET /api/admin/stripe/test` - Test Stripe connection

### Staff Authentication
- `POST /api/staff/auth/signin` - Staff login
- `GET /api/staff/auth/me` - Get current staff user
- `POST /api/setup/staff` - Create first staff account (one-time)

### Tracking API
- `POST /api/track` - Track visits and conversions (see Tracking System below)

---

## 📊 Tracking System

The Qunvert Console includes a comprehensive tracking system for monitoring visitors and conversions across your marketing site and app.

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  qunvert.com (Marketing Site)                                   │
│  ─────────────────────────────                                  │
│  Include: <script src="https://console.qunvert.com/affiliate-tracker.js">
│                                                                 │
│  • Tracks ALL visitors (organic + affiliated)                   │
│  • Sets cross-subdomain cookie: qunvert_click_id                │
│  • Sends POST to /api/track on each visit                       │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  console.qunvert.com (This Server)                              │
│  ─────────────────────────────────                              │
│  • Receives tracking events                                     │
│  • Records clicks in database                                   │
│  • Performs GeoIP lookup for country/city                       │
│  • Dashboard shows "Visitors Online Now"                        │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  app.qunvert.com (External App)                                 │
│  ─────────────────────────────                                  │
│  • Reads cookie: qunvert_click_id                               │
│  • On signup: POST /api/track { type: "install" }               │
│  • On subscription: POST /api/track { type: "active_plan" }     │
└─────────────────────────────────────────────────────────────────┘
```

### Installing the Tracker

Add this script to your marketing site (qunvert.com):

```html
<script src="https://console.qunvert.com/affiliate-tracker.js"></script>
```

The tracker will automatically:
- Track all page visits (organic and affiliated)
- Capture affiliate IDs from URL parameters (`?aff=AFFILIATE_ID`)
- Set cross-subdomain cookies for attribution
- Send tracking data to the console

### Tracking API Endpoint

**Endpoint:** `POST https://console.qunvert.com/api/track`

#### Track a Visit
```json
{
  "type": "visit",
  "affiliateId": "affiliate-123",  // null for organic
  "clickId": "click_abc123",
  "utmSource": "facebook",
  "utmMedium": "social",
  "utmCampaign": "summer-sale"
}
```

#### Track a Signup (Install)
```json
{
  "type": "install",
  "clickId": "click_abc123",  // null for organic
  "userEmail": "user@example.com"
}
```

#### Track a Subscription (Active Plan)
```json
{
  "type": "active_plan",
  "clickId": "click_abc123",
  "userEmail": "user@example.com",
  "planName": "Pro",
  "revenue": 49.99
}
```

### Response Format

**Success:**
```json
{
  "success": true,
  "message": "Visit tracked successfully",
  "clickId": "click_abc123",
  "isOrganic": false
}
```

**With Commission (for active_plan):**
```json
{
  "success": true,
  "message": "active_plan tracked successfully",
  "conversionId": "conv_xyz789",
  "isOrganic": false,
  "commission": 9.99
}
```

### Integration for External Apps

If you have an external app (e.g., app.qunvert.com) that needs to track signups:

```javascript
// 1. Get clickId from cookie (set by qunvert.com)
function getClickId() {
  const match = document.cookie.match(/qunvert_click_id=([^;]+)/);
  return match ? match[1] : null;
}

// 2. On user signup
async function trackSignup(userEmail) {
  await fetch('https://console.qunvert.com/api/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'install',
      clickId: getClickId(),
      userEmail: userEmail
    })
  });
}

// 3. On subscription
async function trackSubscription(userEmail, planName, amount) {
  await fetch('https://console.qunvert.com/api/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'active_plan',
      clickId: getClickId(),
      userEmail: userEmail,
      planName: planName,
      revenue: amount
    })
  });
}
```

### Database Tables

**clicks** - Stores all visitor clicks
| Column | Type | Description |
|--------|------|-------------|
| id | String | Primary key |
| affiliateId | String? | Affiliate ID (null for organic) |
| clickId | String | Unique click identifier |
| isOrganic | Boolean | True if no affiliate attribution |
| country | String? | 2-letter country code (e.g., "MA") |
| city | String? | City name |
| ipAddress | String? | Visitor IP |
| utmSource | String? | UTM source parameter |
| timestamp | DateTime | When the click occurred |

**conversions** - Stores signups and subscriptions
| Column | Type | Description |
|--------|------|-------------|
| id | String | Primary key |
| affiliateId | String? | Affiliate ID (null for organic) |
| clickId | String? | Associated click ID |
| type | String | "install" or "active_plan" |
| isOrganic | Boolean | True if no affiliate attribution |
| revenue | Float | Revenue amount (for active_plan) |
| commission | Float | Calculated commission |
| userEmail | String? | User's email |

### Dashboard Metrics

- **Visitors Online Now**: Clicks in the last 5 minutes
- **Conversions Today**: Installs + active plans today
- **Revenue Today**: Sum of active_plan revenue today
- **Active Countries**: Unique countries in last 24 hours

### Debugging

Check browser console for tracker logs:
```
🚀 Qunvert Tracker: Initializing...
🔍 Affiliate Tracker: affiliateId = test-affiliate-001
📤 Qunvert Tracker: Sending visit event...
✅ Affiliate Tracker: Visit tracked {success: true}
```

Clear localStorage to reset tracking:
```javascript
localStorage.removeItem('qunvert_aff_last_visit');
location.reload();
```

---

## 💳 Stripe Integration

The Console integrates with Stripe for comprehensive payment analytics, transaction tracking, and payout management.

### Stripe SDK Integration

The application uses the official Stripe Node.js SDK for direct API access:

- **Manual Sync**: Sync transactions, refunds, and payouts directly from Stripe
- **Real-time Webhooks**: Receive events directly from Stripe or via pre-processed backend
- **USD Conversion**: Automatic currency conversion (THB, GBP → USD) for unified reporting
- **Chart Analytics**: Visualize revenue, fees, and net amounts with interactive charts

### Required Environment Variables

```env
# Stripe Secret Key (for API access)
STRIPE_SECRET_KEY=sk_live_...

# Direct Stripe Webhook Secret (for /api/webhooks/stripe/direct)
STRIPE_WEBHOOK_SECRET=whsec_...

# Admin Key (for pre-processed webhook endpoint)
ADMIN_KEY=your-admin-key-here
```

### Manual Sync

**Transactions & Refunds Sync** (`POST /api/admin/stripe/sync/transactions`):
- Fetches the last 200 charges from Stripe (to prevent timeouts)
- Fetches the last 100 refunds from Stripe
- Updates or creates transaction records in the database
- Calculates USD equivalents for all currencies
- Includes fee details from balance transactions
- Refunds are stored with `type: 'refund'` and linked to original charges via customer info
- **Automatic email recovery**: If customer email is missing, fetches it from Stripe customer object

**Payouts Sync** (`POST /api/admin/stripe/sync/payouts`):
- Fetches all payouts from Stripe
- Updates or creates payout records
- Calculates USD equivalents for all currencies
- Includes arrival dates and status

### Webhook Integration

The Console supports two webhook integration methods:

#### 1. Direct Stripe Webhooks

| Endpoint | Purpose | Auth |
|----------|---------|------|
| `POST /api/webhooks/stripe/direct` | Receive events directly from Stripe | `stripe-signature` header |

**Events Processed:**
- `charge.succeeded`, `charge.failed`, `charge.refunded`, `charge.updated`
- `payout.paid`, `payout.failed`, `payout.canceled`, `payout.created`, `payout.updated`

**Features:**
- HMAC signature verification using `STRIPE_WEBHOOK_SECRET`
- Automatic USD conversion
- Idempotent processing (upsert by charge/payout ID)

**Webhook URL**: `https://console.qunvert.com/api/webhooks/stripe/direct`

#### 2. Pre-processed Webhooks (External Backend)

| Endpoint | Purpose | Auth Header |
|----------|---------|-------------|
| `POST /api/webhooks/stripe` | Receive pre-processed transactions | `X-admin-key` |
| `POST /api/webhooks/platform` | Receive organization/user updates | `x-admin-key` |

**Stripe Transactions Endpoint** (`/api/webhooks/stripe`):
This endpoint accepts pre-processed transaction data from an external Qunvert backend.

**Required Headers:**
```
Content-Type: application/json
X-admin-key: <your-admin-key>
X-Webhook-Source: qunvert-stripe (optional)
X-Stripe-Version: v1 or v2 (optional)
```

**Platform Integration Endpoint** (`/api/webhooks/platform`):
This endpoint accepts organization and user (client) updates from the platform database to keep the backoffice in sync.

**Required Headers:**
```
Content-Type: application/json
x-admin-key: <your-admin-key>
```

**Supported Events:**
- `organization.upsert` - Organization created or updated
- `user.upsert` - User/client created or updated
- `organization_user.link` - User linked to organization

**Payload Structure:**
```json
{
  "event": "organization.upsert",
  "data": {
    "id": 123,
    "name": "Organization Name",
    "stripeCustomerId": "cus_..." // Optional, only after plan activation
  }
}
```

See `.cursor/commands/WEBHOOK_INTEGRATION.md` for complete documentation.

**Payload Structure:**

| Field | Type | Description |
|-------|------|-------------|
| `stripe_charge_id` | string | Unique Stripe charge ID (required) |
| `stripe_payment_intent` | string? | Associated payment intent ID |
| `stripe_customer_id` | string? | Stripe customer ID |
| `user_email` | string? | User email address |
| `user_phone` | string? | User phone number |
| `user_country` | string? | Full country name (e.g., "Morocco") |
| `country_code` | string? | ISO 3166-1 alpha-2 code (e.g., "MA") - auto-derived if not provided |
| `amount` | number | Gross transaction amount |
| `amount_usd` | number | Amount converted to USD |
| `fee` | number | Stripe processing fee |
| `fee_usd` | number | Fee converted to USD |
| `status` | string | Charge status (succeeded, failed, pending) |
| `type` | string | Transaction type (charge or refund) |
| `metadata` | object? | Charge-level metadata |
| `customer_metadata` | object? | Customer-level metadata |
| `raw_payload` | object | Complete Stripe charge object |

### Chart Analytics

The application provides interactive charts for transaction and payout analytics:

- **Transaction Charts**: Revenue, Fees, and Net amounts over time
  - Hourly view for single-day ranges (Today, Yesterday, Last 24H)
  - Daily view for 1-14 days
  - Weekly view for 15-60 days
  - Monthly view for longer periods
- **Stacked Bar Visualization**: Fees (red) at bottom, Net (primary color) on top
- **Date Range Integration**: Charts automatically adjust based on selected date filter
- **USD Display**: All amounts displayed in USD for unified reporting

### Features

- **Dual Integration**: Supports both direct Stripe webhooks and pre-processed data
- **Currency Conversion**: Automatic USD conversion with fixed rates (THB, GBP, USD)
- **Idempotency**: Uses upsert on stripe_charge_id/stripe_payout_id for duplicate handling
- **Historical Safety**: All data stored in database for reporting and analysis
- **Real-time Updates**: Webhooks provide instant updates when events occur
- **Manual Sync**: On-demand sync for catching up or verifying data

---

## 🚀 Deployment

1. **Build the application**
   ```bash
   npm run build
   ```

2. **Start production server**
   ```bash
   npm start
   ```

3. **Environment Variables**
   - Ensure all environment variables are set in your production environment
   - Use secure JWT secrets
   - Configure database connection string

## 🔐 Cross-Domain Impersonation

The console supports secure admin impersonation for external applications:

### Affiliate Impersonation (partners.qunvert.com)
- Admin can "Login as" any affiliate from the Affiliates page
- Uses signed JWT tokens with 30-second expiry
- Implements HMAC-SHA256 signature verification
- See `docs/IMPERSONATION_SETUP.md` for integration guide

### Client Impersonation (platform.qunvert.com)
- Admin can "Login as" any client from the Clients page
- Separate secret from affiliate impersonation for security
- See `docs/CLIENT_IMPERSONATION_SETUP.md` for integration guide

### Security Features
- Time-limited tokens (30 seconds)
- Nonce for replay protection
- Timing-safe signature comparison
- Admin action logging

## 📚 Additional Documentation

- **API Documentation**: Integrated Swagger UI at `/documentation` (admin only)
- `.cursor/commands/WEBHOOK_INTEGRATION.md` - Platform webhook integration guide
- `.cursor/commands/PLATFORM_SETTINGS_MODAL_IMPLEMENTATION.md` - Platform Settings Modal implementation details
- `.cursor/commands/ADMIN_API_DOCUMENTATION.md` - Platform Admin API reference
- `STAFF_SETUP.md` - Staff account setup guide
- `TRANSACTIONS_SETUP.md` - Transactions feature documentation
- `ENV_SETUP.md` - Environment variables setup
- `docs/IMPERSONATION_SETUP.md` - Affiliate impersonation integration
- `docs/CLIENT_IMPERSONATION_SETUP.md` - Client impersonation integration

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## 📄 License

Private - All rights reserved

## 🆘 Support

For support, contact: support@qunvert.com

---

**Built with ❤️ for Qunvert**
