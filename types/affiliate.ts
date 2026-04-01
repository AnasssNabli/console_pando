export interface Affiliate {
  id: string
  email: string
  name: string
  role?: 'affiliate' | 'admin'
  commissionRate: number
  status: 'active' | 'inactive' | 'suspended'
  createdAt: Date | string
  updatedAt?: Date | string
  profileImage?: string | null // For staff members
  isAdmin?: boolean
}

export interface AffiliateStats {
  totalVisitors: number
  uniqueVisitors: number
  totalInstalls: number
  totalActivePlans: number
  totalRevenue: number
  totalCommission: number
  installConversionRate: number
  activePlanConversionRate: number
  clicksToday: number
  clicksThisWeek: number
  clicksThisMonth: number
  installsThisMonth: number
  activePlansThisMonth: number
  revenueThisMonth: number
  commissionThisMonth: number
  clicksChange: number
  installsChange: number
  activePlansChange: number
  revenueChange: number
  commissionChange: number
}

export interface Click {
  id: string
  clickId: string
  utmSource?: string | null
  utmMedium?: string | null
  utmCampaign?: string | null
  utmTerm?: string | null
  utmContent?: string | null
  country?: string | null
  region?: string | null
  city?: string | null
  ipAddress?: string | null
  userAgent?: string | null
  referrerUrl?: string | null
  landingUrl?: string | null
  timestamp: Date | string
}

export interface Conversion {
  id: string
  type: 'install' | 'active_plan'
  planName?: string | null
  planPrice?: number | null
  revenue: number
  commission: number
  timestamp: Date | string
  clickId?: string | null
  click?: {
    utmSource?: string | null
    utmMedium?: string | null
    utmCampaign?: string | null
    country?: string | null
    referrerUrl?: string | null
  } | null
}

export interface ActivityItem {
  id: string
  type: 'install' | 'active_plan' | 'click'
  title: string
  description?: string
  planName?: string | null
  planPrice?: number | null
  revenue?: number
  commission?: number
  timestamp: Date | string
  clickId?: string | null
  timeAgo: string
  // Click-specific fields
  location?: string
  utmSource?: string | null
  utmMedium?: string | null
  utmCampaign?: string | null
}

export interface TrackingLink {
  url: string
  affiliateId: string
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
}


