'use client'

import { Icon } from '@iconify/react'
import useSWR from 'swr'
import { useAffiliateStore } from '@/store/affiliateStore'
import { useTranslations } from '@/lib/useTranslations'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  }).then((res) => res.json())

// Country code to flag emoji
const getFlagEmoji = (countryCode: string) => {
  if (!countryCode || countryCode === 'Unknown' || countryCode.length !== 2) return '🌍'
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map((char) => 127397 + char.charCodeAt(0))
  return String.fromCodePoint(...codePoints)
}

// Country code to name mapping (common countries)
const countryNames: Record<string, string> = {
  'MA': 'Morocco', 'DZ': 'Algeria', 'US': 'United States', 'GB': 'United Kingdom', 'FR': 'France',
  'DE': 'Germany', 'ES': 'Spain', 'IT': 'Italy', 'CA': 'Canada', 'AU': 'Australia',
  'BR': 'Brazil', 'IN': 'India', 'JP': 'Japan', 'CN': 'China', 'KR': 'South Korea',
  'MX': 'Mexico', 'NL': 'Netherlands', 'BE': 'Belgium', 'CH': 'Switzerland',
  'SE': 'Sweden', 'NO': 'Norway', 'DK': 'Denmark', 'FI': 'Finland', 'PL': 'Poland',
  'RU': 'Russia', 'TR': 'Turkey', 'SA': 'Saudi Arabia', 'AE': 'UAE', 'EG': 'Egypt',
  'ZA': 'South Africa', 'NG': 'Nigeria', 'KE': 'Kenya', 'AR': 'Argentina',
  'CL': 'Chile', 'CO': 'Colombia', 'PE': 'Peru', 'VE': 'Venezuela', 'PT': 'Portugal',
  'AT': 'Austria', 'IE': 'Ireland', 'NZ': 'New Zealand', 'SG': 'Singapore',
  'MY': 'Malaysia', 'TH': 'Thailand', 'ID': 'Indonesia', 'PH': 'Philippines',
  'VN': 'Vietnam', 'PK': 'Pakistan', 'BD': 'Bangladesh', 'UA': 'Ukraine',
  'RO': 'Romania', 'CZ': 'Czech Republic', 'HU': 'Hungary', 'GR': 'Greece',
  'IL': 'Israel', 'HK': 'Hong Kong', 'TW': 'Taiwan'
}

// Country name to code mapping (reverse lookup - lowercase keys for matching)
const countryNameToCode: Record<string, string> = {
  'morocco': 'MA', 'algeria': 'DZ', 'united states': 'US', 'usa': 'US', 'united kingdom': 'GB', 'uk': 'GB', 'france': 'FR',
  'germany': 'DE', 'spain': 'ES', 'italy': 'IT', 'canada': 'CA', 'australia': 'AU',
  'brazil': 'BR', 'india': 'IN', 'japan': 'JP', 'china': 'CN', 'south korea': 'KR', 'korea': 'KR',
  'mexico': 'MX', 'netherlands': 'NL', 'belgium': 'BE', 'switzerland': 'CH',
  'sweden': 'SE', 'norway': 'NO', 'denmark': 'DK', 'finland': 'FI', 'poland': 'PL',
  'russia': 'RU', 'turkey': 'TR', 'saudi arabia': 'SA', 'uae': 'AE', 'united arab emirates': 'AE', 'egypt': 'EG',
  'south africa': 'ZA', 'nigeria': 'NG', 'kenya': 'KE', 'argentina': 'AR',
  'chile': 'CL', 'colombia': 'CO', 'peru': 'PE', 'venezuela': 'VE', 'portugal': 'PT',
  'austria': 'AT', 'ireland': 'IE', 'new zealand': 'NZ', 'singapore': 'SG',
  'malaysia': 'MY', 'thailand': 'TH', 'indonesia': 'ID', 'philippines': 'PH',
  'vietnam': 'VN', 'pakistan': 'PK', 'bangladesh': 'BD', 'ukraine': 'UA',
  'romania': 'RO', 'czech republic': 'CZ', 'hungary': 'HU', 'greece': 'GR',
  'israel': 'IL', 'hong kong': 'HK', 'taiwan': 'TW', 'tunisia': 'TN', 'lebanon': 'LB',
  'jordan': 'JO', 'kuwait': 'KW', 'qatar': 'QA', 'bahrain': 'BH', 'oman': 'OM'
}

const getCountryName = (code: string) => {
  if (!code || code === 'Unknown') return 'Unknown'
  // If it's already a country name, return it
  if (code.length > 2) {
    return code
  }
  return countryNames[code.toUpperCase()] || code
}

// Convert country name to country code
const getCountryCode = (location: string): string => {
  if (!location || location === 'Unknown') return 'Unknown'
  // If it's already a 2-letter code, return it
  if (location.length === 2 && /^[A-Z]{2}$/i.test(location)) {
    return location.toUpperCase()
  }
  // Try to find the code from country name (case-insensitive)
  const normalized = location.toLowerCase().trim()
  const code = countryNameToCode[normalized]
  if (code) {
    return code
  }
  // If still not found, return Unknown so it shows globe
  return 'Unknown'
}

export default function GlobalActivityFeed() {
  const { token } = useAffiliateStore()
  const { t } = useTranslations('activity')

  const { data, error, isLoading } = useSWR(
    token ? ['/api/admin/global-activity?limit=50', token] : null,
    ([url, token]) => fetcher(url, token),
    {
      refreshInterval: 5000 // Refresh every 5 seconds
    }
  )

  if (isLoading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-200/50 dark:border-white/10">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Icon icon="solar:planet-bold-duotone" className="text-2xl text-primary animate-pulse" />
            {t('globalLiveActivity')}
          </h3>
          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            {t('loading')}
          </div>
        </div>

        {/* Activity Stream Skeleton */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex gap-3 p-3 rounded-xl bg-gray-50/50 dark:bg-gray-800/30 animate-pulse">
              <div className="w-10 h-10 rounded-full bg-primary/20" />
              <div className="flex-1">
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2" />
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-1" />
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error || !data?.success) {
    console.error('Activity feed error:', error)
    return (
      <div className="h-full">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <Icon icon="solar:planet-bold-duotone" className="text-2xl text-primary" />
          {t('globalLiveActivity')}
        </h3>
        <div className="rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 text-center">
          <Icon icon="solar:refresh-bold-duotone" className="text-4xl text-gray-400 mx-auto mb-2" />
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
            {t('connectingToFeed')}
          </p>
          <button 
            onClick={() => window.location.reload()}
            className="text-xs text-primary hover:underline"
          >
            {t('refreshPage')}
          </button>
        </div>
      </div>
    )
  }

  const activities = data.activities || []

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-200/50 dark:border-white/10">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Icon icon="solar:planet-bold-duotone" className="text-2xl text-primary" />
          {t('globalLiveActivity')}
        </h3>
        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          {t('live')}
        </div>
      </div>

      {/* Activity Stream */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
        {activities.length === 0 ? (
          <div className="text-center py-8">
            <Icon
              icon="solar:planet-bold-duotone"
              className="text-5xl text-gray-300 dark:text-gray-600 mx-auto mb-3"
            />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('noActivityYet')}
            </p>
          </div>
        ) : (
          activities.map((activity: any) => (
            <div
              key={activity.id}
              className="flex gap-3 p-3 rounded-xl bg-gray-50/50 dark:bg-gray-800/30 hover:bg-gray-100/80 dark:hover:bg-gray-800/50 transition-all border border-transparent hover:border-primary/20 animate-slide-in"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center bg-primary/10 text-primary">
                <Icon icon={activity.icon} className="text-xl" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white leading-snug truncate">
                      {activity.title}
                    </p>
                    {activity.location && activity.location !== 'Unknown' && (
                      <span className="text-lg flex-shrink-0" title={getCountryName(activity.location)}>
                        {getFlagEmoji(getCountryCode(activity.location))}
                      </span>
                    )}
                  </div>
                </div>
                
                {activity.description && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                    {activity.description}
                  </p>
                )}

                {activity.city && (
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 flex items-center gap-1">
                    <Icon icon="solar:map-point-bold-duotone" className="text-xs" />
                    {activity.city}, {getCountryName(activity.location)}
                  </p>
                )}

                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                  {new Date(activity.timestamp).toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

