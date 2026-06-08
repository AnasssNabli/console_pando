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

export default function LiveStatsTicker() {
  const { token } = useAffiliateStore()
  const { t } = useTranslations('dashboard')
  const { t: tCommon } = useTranslations('common')

  const { data } = useSWR(
    token ? ['/api/admin/global-activity?limit=5', token] : null,
    ([url, token]) => fetcher(url, token),
    {
      refreshInterval: 2000
    }
  )

  const stats = data?.stats

  if (!stats) {
    return null
  }

  return (
    <div className="grid grid-cols-2 2xl:grid-cols-5 gap-3 2xl:gap-4">
      {/* Live Visitors */}
      <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-3 2xl:p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md"
        style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
        <div className="relative z-10 flex items-center gap-2 2xl:gap-4">
          <div className="p-2 2xl:p-3 rounded-lg 2xl:rounded-xl bg-primary shadow-md flex-shrink-0">
            <Icon icon="solar:users-group-rounded-bold-duotone" className="text-lg 2xl:text-2xl text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] 2xl:text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5 2xl:mb-1 truncate">{t('visitorsOnlineNow')}</p>
            <p className="text-xl 2xl:text-2xl font-bold text-gray-900 dark:text-white">{stats.liveVisitors || 0}</p>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-[10px] 2xl:text-xs font-semibold px-1.5 2xl:px-2.5 py-1 2xl:py-1.5 rounded-lg backdrop-blur-sm flex-shrink-0 bg-green-500/20 text-green-600 dark:text-green-400">
            <div className="w-1 2xl:w-1.5 h-1 2xl:h-1.5 rounded-full bg-green-500 animate-pulse" />
            {t('live')}
          </div>
        </div>
      </div>

      {/* Today's Conversions */}
      <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-3 2xl:p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md"
        style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
        <div className="relative z-10 flex items-center gap-2 2xl:gap-4">
          <div className="p-2 2xl:p-3 rounded-lg 2xl:rounded-xl bg-primary shadow-md flex-shrink-0">
            <Icon icon="solar:check-circle-bold-duotone" className="text-lg 2xl:text-2xl text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] 2xl:text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5 2xl:mb-1 truncate">{t('conversionsToday')}</p>
            <p className="text-xl 2xl:text-2xl font-bold text-gray-900 dark:text-white">{stats.today?.conversions || 0}</p>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-[10px] 2xl:text-xs font-semibold px-1.5 2xl:px-2.5 py-1 2xl:py-1.5 rounded-lg backdrop-blur-sm flex-shrink-0 bg-primary/20 text-primary">
            {tCommon('today')}
          </div>
        </div>
      </div>

      {/* Today's Revenue */}
      <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-3 2xl:p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md ring-1 ring-primary/50 shadow-lg shadow-primary/20"
        style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
        <div className="relative z-10 flex items-center gap-2 2xl:gap-4">
          <div className="p-2 2xl:p-3 rounded-lg 2xl:rounded-xl bg-primary shadow-md flex-shrink-0">
            <Icon icon="solar:dollar-bold-duotone" className="text-lg 2xl:text-2xl text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] 2xl:text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5 2xl:mb-1 truncate">{t('revenueToday')}</p>
            <p className="text-xl 2xl:text-2xl font-bold text-primary">${(stats.today?.revenue || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-[10px] 2xl:text-xs font-semibold px-1.5 2xl:px-2.5 py-1 2xl:py-1.5 rounded-lg backdrop-blur-sm flex-shrink-0 bg-primary/20 text-primary">
            {tCommon('today')}
          </div>
        </div>
      </div>

      {/* Total Paid Clients */}
      <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-3 2xl:p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md"
        style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/20 to-emerald-500/10 opacity-50" />
        <div className="relative z-10 flex items-center gap-2 2xl:gap-4">
          <div className="p-2 2xl:p-3 rounded-lg 2xl:rounded-xl bg-emerald-500 shadow-md flex-shrink-0">
            <Icon icon="solar:crown-bold-duotone" className="text-lg 2xl:text-2xl text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] 2xl:text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5 2xl:mb-1 truncate">Total Paid Clients</p>
            <p className="text-xl 2xl:text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.paidClients || 0}</p>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-[10px] 2xl:text-xs font-semibold px-1.5 2xl:px-2.5 py-1 2xl:py-1.5 rounded-lg backdrop-blur-sm flex-shrink-0 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
            All
          </div>
        </div>
      </div>

      {/* Active Countries */}
      <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-3 2xl:p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md"
        style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
        <div className="relative z-10 flex items-center gap-2 2xl:gap-4">
          <div className="p-2 2xl:p-3 rounded-lg 2xl:rounded-xl bg-primary shadow-md flex-shrink-0">
            <Icon icon="solar:global-bold-duotone" className="text-lg 2xl:text-2xl text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] 2xl:text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5 2xl:mb-1 truncate">{t('activeCountries')}</p>
            <p className="text-xl 2xl:text-2xl font-bold text-gray-900 dark:text-white">{stats.activeCountries?.length || 0}</p>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-[10px] 2xl:text-xs font-semibold px-1.5 2xl:px-2.5 py-1 2xl:py-1.5 rounded-lg backdrop-blur-sm flex-shrink-0 bg-primary/20 text-primary">
            24h
          </div>
        </div>
      </div>
    </div>
  )
}
