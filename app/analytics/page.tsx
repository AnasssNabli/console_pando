'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import { useTranslations } from '@/lib/useTranslations'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import Select from '@/components/ui/Select'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  }).then((res) => res.json())

interface TopStat {
  name: string
  count: number
  percentage: string
}

interface TopStatsData {
  topCountries: TopStat[]
  topSources: TopStat[]
  topCampaigns: TopStat[]
  totalClicks: number
  quarterlyVisitors: {
    labels: string[]
    totalVisitors: number[]
    uniqueVisitors: number[]
  }
  quarterlyConversions: {
    labels: string[]
    installs: number[]
    activePlans: number[]
  }
}

// Map 2-letter country codes to full names
const countryNames: Record<string, string> = {
  'US': 'United States',
  'GB': 'United Kingdom',
  'FR': 'France',
  'DE': 'Germany',
  'ES': 'Spain',
  'IT': 'Italy',
  'NL': 'Netherlands',
  'BE': 'Belgium',
  'CH': 'Switzerland',
  'CA': 'Canada',
  'AU': 'Australia',
  'JP': 'Japan',
  'CN': 'China',
  'IN': 'India',
  'BR': 'Brazil',
  'MX': 'Mexico',
  'MA': 'Morocco',
  'EG': 'Egypt',
  'SA': 'Saudi Arabia',
  'AE': 'UAE',
  'RU': 'Russia',
  'KR': 'South Korea',
  'SG': 'Singapore',
  'HK': 'Hong Kong',
  'TW': 'Taiwan',
  'TH': 'Thailand',
  'VN': 'Vietnam',
  'ID': 'Indonesia',
  'MY': 'Malaysia',
  'PH': 'Philippines',
  'PK': 'Pakistan',
  'BD': 'Bangladesh',
  'NG': 'Nigeria',
  'ZA': 'South Africa',
  'KE': 'Kenya',
  'GH': 'Ghana',
  'TN': 'Tunisia',
  'DZ': 'Algeria',
  'AR': 'Argentina',
  'CL': 'Chile',
  'CO': 'Colombia',
  'PE': 'Peru',
  'VE': 'Venezuela',
  'PL': 'Poland',
  'CZ': 'Czech Republic',
  'AT': 'Austria',
  'SE': 'Sweden',
  'NO': 'Norway',
  'DK': 'Denmark',
  'FI': 'Finland',
  'IE': 'Ireland',
  'PT': 'Portugal',
  'GR': 'Greece',
  'TR': 'Turkey',
  'IL': 'Israel',
  'UA': 'Ukraine',
  'RO': 'Romania',
  'HU': 'Hungary'
}

// Get flag emoji from 2-letter country code
function getFlagEmoji(countryCode: string): string {
  if (!countryCode || countryCode.length !== 2) return '🌍'
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt(0))
  return String.fromCodePoint(...codePoints)
}

export default function AnalyticsPage() {
  const router = useRouter()
  const { token } = useAffiliateStore()
  const [mounted, setMounted] = useState(false)
  const [dateRange, setDateRange] = useState('today')
  const [customDateRange, setCustomDateRange] = useState<{ start: string; end: string }>({ start: '', end: '' })
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [showMoreModal, setShowMoreModal] = useState<{
    isOpen: boolean
    title: string
    items: TopStat[]
    type: 'countries' | 'sources' | 'campaigns' | null
  }>({ isOpen: false, title: '', items: [], type: null })
  const { t } = useTranslations('analytics')

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  // Build the URL for stats with date filter
  const getStatsUrl = () => {
    let url = `/api/admin/stats?range=${dateRange}`
    if (dateRange === 'custom' && customDateRange.start && customDateRange.end) {
      url += `&startDate=${customDateRange.start}&endDate=${customDateRange.end}`
    }
    return url
  }

  // Fetch admin stats (with date range)
  const { data: statsData, isLoading: statsLoading } = useSWR(
    token ? [getStatsUrl(), token] : null,
    ([url, token]) => fetcher(url, token),
    {
      refreshInterval: 30000
    }
  )

  // Build the URL for top stats
  const getTopStatsUrl = () => {
    let url = `/api/admin/top-stats?range=${dateRange}`
    if (dateRange === 'custom' && customDateRange.start && customDateRange.end) {
      url += `&startDate=${customDateRange.start}&endDate=${customDateRange.end}`
    }
    return url
  }

  // Fetch top stats
  const { data: topStatsData, isLoading: topStatsLoading } = useSWR<{ success: boolean; data: TopStatsData }>(
    token ? [getTopStatsUrl(), token] : null,
    ([url, token]) => fetcher(url, token),
    {
      refreshInterval: 30000
    }
  )

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    }
  }, [token, router, mounted])

  // Show loading spinner until component is mounted
  if (!mounted || !token) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  const isLoading = statsLoading || topStatsLoading

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="space-y-6 md:space-y-8">
          {/* Header Skeleton with Date Range */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="h-9 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg w-48 mb-2 animate-pulse" />
              <div className="h-5 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-72 animate-pulse" />
            </div>
            <div className="h-10 w-48 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
          </div>

          {/* Charts Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
            {[1, 2].map((i) => (
              <div key={i} className="glass-card rounded-2xl p-6">
                <div className="mb-4">
                  <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-2 animate-pulse" />
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-64 animate-pulse" />
                </div>
                <div className="h-64 bg-gray-200/50 dark:bg-gray-700/50 rounded-xl animate-pulse" />
              </div>
            ))}
          </div>

          {/* Stats Summary Row Skeleton */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="glass-card rounded-2xl p-4 text-center">
                <div className="h-8 bg-gradient-to-r from-primary/20 to-primary/10 rounded w-20 mx-auto mb-2 animate-pulse" />
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-24 mx-auto animate-pulse" />
              </div>
            ))}
          </div>

          {/* Top Stats Cards Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-card rounded-2xl p-4 md:p-6">
                <div className="flex items-center gap-3 mb-4 md:mb-6">
                  <div className="w-10 h-10 bg-gradient-to-r from-primary/30 to-primary/20 rounded-xl animate-pulse" />
                  <div className="flex-1">
                    <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-32 mb-1 animate-pulse" />
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-40 animate-pulse" />
                  </div>
                </div>
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5].map((j) => (
                    <div key={j} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-primary/10 rounded-full animate-pulse" />
                          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-24 animate-pulse" />
                        </div>
                        <div className="h-4 bg-primary/20 rounded w-12 animate-pulse" />
                      </div>
                      <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full animate-pulse" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const stats = statsData?.stats
  const topStats = topStatsData?.data

  // Chart options
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          usePointStyle: true,
          padding: 20
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(255, 255, 255, 0.1)'
        }
      },
      x: {
        grid: {
          display: false
        }
      }
    }
  }

  // Quarterly Visitors Chart Data
  const visitorsChartData = {
    labels: topStats?.quarterlyVisitors?.labels || ['Month 1', 'Month 2', 'Month 3'],
    datasets: [
      {
        label: t('totalVisitors') || 'Total Visitors',
        data: topStats?.quarterlyVisitors?.totalVisitors || [0, 0, 0],
        borderColor: '#14b8a6',
        backgroundColor: 'rgba(20, 184, 166, 0.1)',
        fill: true,
        tension: 0.4
      },
      {
        label: t('uniqueVisitors') || 'Unique Visitors',
        data: topStats?.quarterlyVisitors?.uniqueVisitors || [0, 0, 0],
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  }

  // Quarterly Conversions Chart Data
  const conversionsChartData = {
    labels: topStats?.quarterlyConversions?.labels || ['Month 1', 'Month 2', 'Month 3'],
    datasets: [
      {
        label: t('installs') || 'Installs',
        data: topStats?.quarterlyConversions?.installs || [0, 0, 0],
        borderColor: '#14b8a6',
        backgroundColor: 'rgba(20, 184, 166, 0.1)',
        fill: true,
        tension: 0.4
      },
      {
        label: t('activePlans') || 'Active Plans',
        data: topStats?.quarterlyConversions?.activePlans || [0, 0, 0],
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  }

  const handleViewClientsByItem = (item: TopStat, type: 'countries' | 'sources' | 'campaigns') => {
    if (type === 'countries') {
      router.push(`/clients?country=${encodeURIComponent(item.name)}`)
    } else if (type === 'sources') {
      router.push(`/clients?utm_source=${encodeURIComponent(item.name)}`)
    }
    // campaigns: can add when API supports it
  }

  const StatCard = ({
    title,
    icon,
    items,
    emptyMessage,
    iconColor,
    onShowMore,
    onItemClick,
    itemClickType
  }: {
    title: string
    icon: string
    items: TopStat[]
    emptyMessage: string
    iconColor: string
    onShowMore?: () => void
    onItemClick?: (item: TopStat) => void
    itemClickType?: 'countries' | 'sources' | 'campaigns'
  }) => (
    <div className="glass-card rounded-2xl p-4 md:p-6 hover:shadow-xl hover:shadow-primary/5 transition-all">
      <div className="flex items-center gap-3 mb-4 md:mb-6">
        <div className={`p-2 rounded-xl ${iconColor} flex-shrink-0`}>
          <Icon icon={icon} className="text-xl md:text-2xl text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-base md:text-lg font-bold text-gray-900 dark:text-white truncate">
            {title}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
            {t('topPerformingSources') || 'Top performing sources'}
          </p>
        </div>
        {onShowMore && items && items.length > 5 && (
          <button
            onClick={onShowMore}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-primary hover:text-primary/80 hover:bg-primary/10 rounded-lg transition-all"
          >
            <span className="hidden sm:inline">+{items.length - 5} more</span>
            <Icon icon="solar:alt-arrow-right-linear" className="text-base" />
          </button>
        )}
      </div>

      <div className="space-y-3 md:space-y-4">
        {items && items.length > 0 ? (
          items.slice(0, 5).map((item, index) => (
            <div key={index} className="space-y-2">
              <div
                className={`flex items-center justify-between gap-2 ${onItemClick && itemClickType ? 'cursor-pointer group rounded-lg p-1 -m-1 hover:bg-primary/5 transition-colors' : ''}`}
                onClick={() => onItemClick?.(item)}
                role={onItemClick && itemClickType ? 'button' : undefined}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex-shrink-0">
                    {index + 1}
                  </span>
                  <span className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                    {title.includes('Countries') ? (
                      <>
                        {getFlagEmoji(item.name)} {countryNames[item.name] || item.name}
                      </>
                    ) : (
                      item.name || 'Unknown'
                    )}
                  </span>
                  {onItemClick && itemClickType && (
                    <Icon icon="solar:arrow-right-linear" className="text-primary opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 text-base" />
                  )}
                </div>
                <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400 hidden sm:inline">
                    {item.count} clicks
                  </span>
                  <span className="text-xs font-bold text-primary">
                    {item.percentage}%
                  </span>
                </div>
              </div>
              <div className="relative h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="absolute top-0 left-0 h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all duration-500"
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-8">
            <Icon icon="solar:inbox-line-bold-duotone" className="text-4xl text-gray-400 dark:text-gray-600 mx-auto mb-2" />
            <p className="text-sm text-gray-500 dark:text-gray-400">{emptyMessage}</p>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <DashboardLayout>
      <div className="space-y-6 md:space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-2 truncate flex items-center gap-2">
              <Icon icon="solar:chart-bold-duotone" className="text-3xl text-primary" />
              {t('title') || 'Analytics'}
            </h1>
            <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400">
              {t('subtitle') || 'Comprehensive platform statistics and metrics'}
            </p>
          </div>
          
          {/* Date Range Selector */}
          <div className="flex items-center gap-2">
            <div className="w-40 sm:w-48 lg:w-52">
              <Select
                value={dateRange}
                options={[
                  { value: 'today', label: t('today') || 'Today' },
                  { value: 'yesterday', label: t('yesterday') || 'Yesterday' },
                  { value: 'thisWeek', label: t('thisWeek') || 'This week' },
                  { value: 'lastWeek', label: t('lastWeek') || 'Last week' },
                  { value: '7d', label: t('last7Days') || 'Last 7 days' },
                  { value: '30d', label: t('last30Days') || 'Last 30 days' },
                  { value: 'thisMonth', label: t('thisMonth') || 'This month' },
                  { value: 'lastMonth', label: t('lastMonth') || 'Last month' },
                  { value: '90d', label: t('last90Days') || 'Last 90 days' },
                  { value: 'thisYear', label: t('thisYear') || 'This year' },
                  { value: 'all', label: t('allTime') || 'All time' },
                  { value: 'custom', label: t('customRange') || 'Custom range' }
                ]}
                onChange={(value) => {
                  if (value === 'custom') {
                    setShowCustomModal(true)
                  } else {
                    setDateRange(value)
                  }
                }}
                size="md"
              />
            </div>
            {dateRange === 'custom' && customDateRange.start && customDateRange.end && (
              <span className="text-xs text-gray-500 dark:text-gray-400 hidden sm:inline">
                {customDateRange.start} - {customDateRange.end}
              </span>
            )}
          </div>
        </div>

        {/* Quarterly Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
          {/* Quarterly Visitors */}
          <div className="glass-card rounded-2xl p-6">
            <div className="mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {t('quarterlyVisitors') || 'Quarterly Visitors'}
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t('trackVisitorTrends') || 'Track your visitor trends over time'}
              </p>
            </div>
            <div className="h-64">
              <Line data={visitorsChartData} options={chartOptions} />
            </div>
          </div>

          {/* Quarterly Conversions */}
          <div className="glass-card rounded-2xl p-6">
            <div className="mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {t('quarterlyConversions') || 'Quarterly Conversions'}
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t('monitorConversionPerformance') || 'Monitor your conversion performance'}
              </p>
            </div>
            <div className="h-64">
              <Line data={conversionsChartData} options={chartOptions} />
            </div>
          </div>
        </div>

        {/* Stats Summary Row */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="glass-card rounded-2xl p-4 text-center">
              <p className="text-2xl font-bold text-primary">{topStats?.totalClicks?.toLocaleString() || 0}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('totalClicks') || 'Total Clicks'}</p>
            </div>
            <div className="glass-card rounded-2xl p-4 text-center">
              <p className="text-2xl font-bold text-primary">{stats.totalClients?.toLocaleString() || 0}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('totalClients') || 'Total Clients'}</p>
            </div>
            <div className="glass-card rounded-2xl p-4 text-center">
              <p className="text-2xl font-bold text-primary">{stats.activeClients?.toLocaleString() || 0}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('activeClients') || 'Active Clients'}</p>
            </div>
            <div className="glass-card rounded-2xl p-4 text-center">
              <p className="text-2xl font-bold text-primary">${stats.totalRevenue?.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) || 0}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('totalRevenue') || 'Total Revenue'}</p>
            </div>
          </div>
        )}

        {/* Top Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
          <StatCard
            title={t('topCountries') || 'Top Countries'}
            icon="solar:global-bold-duotone"
            items={topStats?.topCountries || []}
            emptyMessage={t('noCountryData') || 'No country data yet'}
            iconColor="bg-primary"
            onShowMore={() => setShowMoreModal({
              isOpen: true,
              title: t('topCountries') || 'Top Countries',
              items: topStats?.topCountries || [],
              type: 'countries'
            })}
            onItemClick={(item) => handleViewClientsByItem(item, 'countries')}
            itemClickType="countries"
          />

          <StatCard
            title={t('topUtmSources') || 'Top UTM Sources'}
            icon="solar:link-circle-bold-duotone"
            items={topStats?.topSources || []}
            emptyMessage={t('noSourceData') || 'No source data yet'}
            iconColor="bg-primary"
            onShowMore={() => setShowMoreModal({
              isOpen: true,
              title: t('topUtmSources') || 'Top UTM Sources',
              items: topStats?.topSources || [],
              type: 'sources'
            })}
            onItemClick={(item) => handleViewClientsByItem(item, 'sources')}
            itemClickType="sources"
          />

          <StatCard
            title={t('topCampaigns') || 'Top Campaigns'}
            icon="solar:medal-star-bold-duotone"
            items={topStats?.topCampaigns || []}
            emptyMessage={t('noCampaignData') || 'No campaign data yet'}
            iconColor="bg-primary"
            onShowMore={() => setShowMoreModal({
              isOpen: true,
              title: t('topCampaigns') || 'Top Campaigns',
              items: topStats?.topCampaigns || [],
              type: 'campaigns'
            })}
          />
        </div>

        {/* Detailed Stats Grid */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {/* Total Clients */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">
                    {t('totalClients') || 'Total Clients'}
                  </p>
                  <h3 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">
                    {(stats.totalClients ?? 0).toLocaleString()}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {stats.activeClients ?? 0} {t('active') || 'active'}
                  </p>
                </div>
                <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary">
                  <Icon icon="solar:users-group-rounded-bold-duotone" className="text-2xl" />
                </div>
              </div>
            </div>

            {/* Total Paid Clients */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">
                    Total Paid Clients
                  </p>
                  <h3 className="text-3xl font-bold mt-2 text-primary">
                    {(stats.paidClients ?? 0).toLocaleString()}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {stats.totalClients ? ((((stats.paidClients ?? 0) / stats.totalClients) * 100).toFixed(1)) : '0.0'}% of total
                  </p>
                </div>
                <div className="p-3 bg-emerald-500/20 backdrop-blur-sm rounded-xl text-emerald-500">
                  <Icon icon="solar:crown-bold-duotone" className="text-2xl" />
                </div>
              </div>
            </div>

            {/* Total Affiliates */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">
                    {t('totalAffiliates') || 'Total Affiliates'}
                  </p>
                  <h3 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">
                    {(stats.totalAffiliates ?? 0).toLocaleString()}
                  </h3>
                </div>
                <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary">
                  <Icon icon="solar:shop-2-bold-duotone" className="text-2xl" />
                </div>
              </div>
            </div>

            {/* Total Transactions */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">
                    {t('totalTransactions') || 'Total Transactions'}
                  </p>
                  <h3 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">
                    {(stats.totalTransactions ?? 0).toLocaleString()}
                  </h3>
                  {dateRange === 'all' && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {stats.transactionsThisMonth ?? 0} {t('thisMonth') || 'this month'}
                    </p>
                  )}
                </div>
                <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary">
                  <Icon icon="solar:bill-list-bold-duotone" className="text-2xl" />
                </div>
              </div>
            </div>

            {/* Total Revenue */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">
                    {t('totalRevenue') || 'Total Revenue'}
                  </p>
                  <h3 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">
                    ${(stats.totalRevenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </h3>
                  {dateRange === 'all' && (
                    <p className="text-xs text-primary mt-1">
                      ${(stats.revenueThisMonth ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {t('thisMonth') || 'this month'}
                    </p>
                  )}
                </div>
                <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary">
                  <Icon icon="solar:dollar-bold-duotone" className="text-2xl" />
                </div>
              </div>
            </div>

            {/* Net Revenue */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">
                    {t('netRevenue') || 'Net Revenue'}
                  </p>
                  <h3 className="text-3xl font-bold mt-2 text-primary">
                    ${(stats.totalNetRevenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {t('afterFees') || 'After'} ${(stats.totalFees ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {t('fees') || 'fees'}
                  </p>
                </div>
                <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary">
                  <Icon icon="solar:wallet-money-bold-duotone" className="text-2xl" />
                </div>
              </div>
            </div>

            {/* Pending Payouts */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">
                    {t('pendingPayouts') || 'Pending Payouts'}
                  </p>
                  <h3 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">
                    ${(stats.pendingPayouts ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </h3>
                </div>
                <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary">
                  <Icon icon="solar:hand-money-bold-duotone" className="text-2xl" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Custom Date Range Modal */}
        {showCustomModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="glass-card w-full max-w-md overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-primary">
                    <Icon icon="solar:calendar-bold-duotone" className="text-xl text-white" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                    {t('customRange') || 'Custom Date Range'}
                  </h3>
                </div>
                <button
                  onClick={() => setShowCustomModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-all"
                >
                  <Icon icon="solar:close-circle-bold" className="text-2xl" />
                </button>
              </div>
              <div className="p-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t('startDate') || 'Start Date'}
                  </label>
                  <input
                    type="date"
                    value={customDateRange.start}
                    onChange={(e) => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t('endDate') || 'End Date'}
                  </label>
                  <input
                    type="date"
                    value={customDateRange.end}
                    onChange={(e) => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setShowCustomModal(false)}
                    className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-all font-medium"
                  >
                    {t('cancel') || 'Cancel'}
                  </button>
                  <button
                    onClick={() => {
                      if (customDateRange.start && customDateRange.end) {
                        setDateRange('custom')
                        setShowCustomModal(false)
                      }
                    }}
                    disabled={!customDateRange.start || !customDateRange.end}
                    className="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl hover:bg-primary/90 transition-all font-medium disabled:opacity-50 disabled:!cursor-not-allowed"
                  >
                    {t('apply') || 'Apply'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Show More Modal */}
        {showMoreModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="glass-card w-full max-w-lg max-h-[80vh] overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-primary">
                    <Icon 
                      icon={
                        showMoreModal.type === 'countries' 
                          ? 'solar:global-bold-duotone' 
                          : showMoreModal.type === 'sources' 
                            ? 'solar:link-circle-bold-duotone' 
                            : 'solar:medal-star-bold-duotone'
                      } 
                      className="text-xl text-white" 
                    />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                    {showMoreModal.title}
                  </h3>
                </div>
                <button
                  onClick={() => setShowMoreModal({ isOpen: false, title: '', items: [], type: null })}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-all"
                >
                  <Icon icon="solar:close-circle-bold" className="text-2xl" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto max-h-[60vh] space-y-3">
                {showMoreModal.items.map((item, index) => (
                  <div key={index} className="space-y-2">
                    <div
                      className={`flex items-center justify-between gap-2 ${showMoreModal.type === 'countries' || showMoreModal.type === 'sources' ? 'cursor-pointer group rounded-lg p-2 -m-2 hover:bg-primary/5 transition-colors' : ''}`}
                      onClick={() => {
                        if (showMoreModal.type === 'countries' || showMoreModal.type === 'sources') {
                          setShowMoreModal({ isOpen: false, title: '', items: [], type: null })
                          handleViewClientsByItem(item, showMoreModal.type)
                        }
                      }}
                      role={showMoreModal.type === 'countries' || showMoreModal.type === 'sources' ? 'button' : undefined}
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-sm font-bold flex-shrink-0">
                          {index + 1}
                        </span>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                          {showMoreModal.type === 'countries' ? (
                            <>
                              {getFlagEmoji(item.name)} {countryNames[item.name] || item.name}
                            </>
                          ) : (
                            item.name || 'Unknown'
                          )}
                        </span>
                        {(showMoreModal.type === 'countries' || showMoreModal.type === 'sources') && (
                          <span className="text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                            {t('viewClients') || 'View clients'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          {item.count} clicks
                        </span>
                        <span className="text-sm font-bold text-primary min-w-[50px] text-right">
                          {item.percentage}%
                        </span>
                      </div>
                    </div>
                    <div className="relative h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className="absolute top-0 left-0 h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all duration-500"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
                {showMoreModal.items.length === 0 && (
                  <div className="text-center py-8">
                    <Icon icon="solar:inbox-line-bold-duotone" className="text-4xl text-gray-400 dark:text-gray-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500 dark:text-gray-400">No data available</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
