'use client'

import { Icon } from '@iconify/react'
import useSWR from 'swr'
import { useAffiliateStore } from '@/store/affiliateStore'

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
}

interface TopStatsProps {
  dateRange: string
  startDate: Date | null
  endDate: Date | null
}

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

export default function TopStats({ dateRange, startDate, endDate }: TopStatsProps) {
  const { token, isAdmin, isLoading: authLoading } = useAffiliateStore()

  // Build query params
  const params = new URLSearchParams({ range: dateRange })
  if (dateRange === 'custom' && startDate && endDate) {
    params.append('startDate', startDate.toISOString())
    params.append('endDate', endDate.toISOString())
  }

  const { data, isLoading } = useSWR<{ success: boolean; data: TopStatsData }>(
    token && !isAdmin && !authLoading ? [`/api/affiliate/top-stats?${params}`, token] : null,
    ([url, token]) => fetcher(url, token),
    { refreshInterval: 30000 }
  )

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="glass-card rounded-2xl p-6 animate-pulse">
            <div className="h-32 bg-gray-700/30 rounded-xl"></div>
          </div>
        ))}
      </div>
    )
  }

  const stats = data?.data

  const StatCard = ({ 
    title, 
    icon, 
    items, 
    emptyMessage,
    iconColor 
  }: { 
    title: string
    icon: string
    items: TopStat[]
    emptyMessage: string
    iconColor: string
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
            Top performing sources
          </p>
        </div>
      </div>

      <div className="space-y-3 md:space-y-4">
        {items && items.length > 0 ? (
          items.map((item, index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex-shrink-0">
                    {index + 1}
                  </span>
                  <span className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                    {item.name || 'Unknown'}
                  </span>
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
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
      <StatCard
        title="Top Countries"
        icon="solar:global-bold-duotone"
        items={stats?.topCountries || []}
        emptyMessage="No country data yet"
        iconColor="bg-primary"
      />
      
      <StatCard
        title="Top UTM Sources"
        icon="solar:link-circle-bold-duotone"
        items={stats?.topSources || []}
        emptyMessage="No source data yet"
        iconColor="bg-primary"
      />
      
      <StatCard
        title="Top Campaigns"
        icon="solar:medal-star-bold-duotone"
        items={stats?.topCampaigns || []}
        emptyMessage="No campaign data yet"
        iconColor="bg-primary"
      />
    </div>
  )
}


