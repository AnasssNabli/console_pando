'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import ClientDetailsModal from '@/components/clients/ClientDetailsModal'
import ClientSettingsModal from '@/components/clients/ClientSettingsModal'
import CouponManagementModal from '@/components/clients/CouponManagementModal'
import Select from '@/components/ui/Select'
import { useTranslations } from '@/lib/useTranslations'
import { getCountryCode } from '@/lib/countryCode'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

const countryNames: Record<string, string> = {
  MA: 'Morocco', DZ: 'Algeria', FR: 'France', US: 'United States', 
  GB: 'United Kingdom', DE: 'Germany', ES: 'Spain', IT: 'Italy',
  CA: 'Canada', BE: 'Belgium', NL: 'Netherlands', CH: 'Switzerland',
  SA: 'Saudi Arabia', AE: 'UAE', QA: 'Qatar', KW: 'Kuwait',
  EG: 'Egypt', TN: 'Tunisia', LB: 'Lebanon', JO: 'Jordan',
  SE: 'Sweden', NO: 'Norway', DK: 'Denmark', FI: 'Finland',
  PT: 'Portugal', PL: 'Poland', TR: 'Turkey', IN: 'India',
  BR: 'Brazil', MX: 'Mexico', AR: 'Argentina', CO: 'Colombia',
  BH: 'Bahrain', OM: 'Oman', LY: 'Libya', SD: 'Sudan',
  IQ: 'Iraq', SY: 'Syria', YE: 'Yemen', PS: 'Palestine',
  HK: 'Hong Kong', SG: 'Singapore', MY: 'Malaysia', ID: 'Indonesia'
}

const PLAN_OPTIONS = ['starter', 'growth', 'professional', 'custom']
const STATUS_OPTIONS = ['active', 'inactive']

export default function ClientsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { token, isAdmin } = useAffiliateStore()
  const { t } = useTranslations('clients')
  const { t: tCommon } = useTranslations('common')
  const { t: tErrors } = useTranslations('errors')
  const [page, setPage] = useState(1)
  const [planFilter, setPlanFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [countryFilter, setCountryFilter] = useState<string>(searchParams.get('country') || '')
  const [selectedClient, setSelectedClient] = useState<any>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [impersonatingClient, setImpersonatingClient] = useState<string | null>(null)
  const [dateRange, setDateRange] = useState<string>('30d')
  const [showCountriesModal, setShowCountriesModal] = useState(false)
  const [showCouponModal, setShowCouponModal] = useState(false)
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [settingsClient, setSettingsClient] = useState<any>(null)

  useEffect(() => {
    const country = searchParams.get('country')
    if (country) setCountryFilter(country)
  }, [searchParams])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const apiUrl = token
    ? `/api/admin/clients?page=${page}&limit=50&plan_type=${planFilter}&subscription_status=${statusFilter}&search=${encodeURIComponent(debouncedSearch)}${countryFilter ? `&country_code=${encodeURIComponent(countryFilter)}` : ''}`
    : null

  const { data, isLoading, mutate } = useSWR(
    apiUrl ? [apiUrl, token] : null,
    ([url, token]) => fetcher(url, token)
  )

  const { data: dashboardStats, isLoading: statsLoading } = useSWR(
    token ? [`/api/admin/dashboard-stats?range=${dateRange}`, token] : null,
    ([url, token]) => fetcher(url, token),
    { refreshInterval: 60000 }
  )

  const handleLoginAsClient = async (user: any) => {
    if (!isAdmin) return
    setImpersonatingClient(user.id)
    
    try {
      const response = await fetch('/api/admin/clients/impersonate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ clientId: user.id })
      })

      const data = await response.json()

      if (data.success && data.redirectUrl) {
        window.open(data.redirectUrl, '_blank')
        setImpersonatingClient(null)
      } else {
        alert(data.error || tErrors('failedToLogin'))
        setImpersonatingClient(null)
      }
    } catch (error) {
      console.error('Client impersonation error:', error)
      alert(tErrors('failedToLogin'))
      setImpersonatingClient(null)
    }
  }

  const openClientDetails = (user: any) => {
    setSelectedClient(user)
    setIsModalOpen(true)
  }

  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    }
  }, [token, router, mounted])

  if (!mounted || !token) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  const formatDate = (date: string) => {
    if (!date) return '—'
    const d = new Date(date)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'active': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'inactive': return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
      case 'past_due': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  const getPlanColor = (plan: string) => {
    switch (plan?.toLowerCase()) {
      case 'admin': return 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300'
      case 'professional': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400'
      case 'growth': return 'bg-primary/10 text-primary'
      case 'starter': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
      case 'custom': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  const getUsageSummary = (user: any) => {
    const dmUsed = user.comment_dm_used_total || 0
    const dmLimit = user.comment_dm_limit || 0
    const aiUsed = user.ai_replies_used_total || 0
    const aiLimit = user.ai_replies_limit || 0
    const autoUsed = user.automations_created_total || 0
    const autoLimit = user.automations_limit || 0
    return `${dmUsed}/${dmLimit} DM · ${aiUsed}/${aiLimit} AI · ${autoUsed}/${autoLimit} Auto`
  }

  const users = data?.users || []
  const totalPages = data?.pagination?.totalPages || 1
  const totalCount = data?.pagination?.totalCount || 0
  const hasMore = data?.pagination?.hasMore ?? page < totalPages

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate flex items-center gap-3">
              <Icon icon="solar:user-check-bold-duotone" className="text-3xl text-primary" />
              {t('title')}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {t('subtitle')}
            </p>
          </div>

          <div className="flex-shrink-0 flex items-center gap-3">
            <button
              onClick={() => setShowCouponModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary/80 text-white font-medium text-sm shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 hover:scale-[1.02]"
            >
              <Icon icon="solar:ticket-bold-duotone" className="text-lg" />
              <span className="hidden sm:inline">Coupon Management</span>
              <Icon icon="solar:arrow-right-linear" className="text-sm" />
            </button>

            <button
              onClick={() => setShowCountriesModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary/80 text-white font-medium text-sm shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 hover:scale-[1.02]"
            >
              <Icon icon="solar:globe-bold-duotone" className="text-lg" />
              <span className="hidden sm:inline">{t('topCountries')}</span>
              <Icon icon="solar:arrow-right-linear" className="text-sm" />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <div className="space-y-3">
              <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 w-24 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
                ))}
              </div>
              <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-10 w-20 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
                ))}
              </div>
            </div>

            <div className="glass-card overflow-hidden">
              <div className="hidden md:block">
                <div className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700 px-6 py-3">
                  <div className="flex gap-4">
                    {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <div key={i} className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded flex-1 animate-pulse" />
                    ))}
                  </div>
                </div>
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="px-6 py-4 flex gap-4 items-center">
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-48 animate-pulse" />
                      </div>
                      <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-16 animate-pulse" />
                      <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-16 animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-20 animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-24 animate-pulse" />
                      <div className="w-10 h-10 bg-gradient-to-r from-primary/20 to-primary/10 rounded-lg animate-pulse" />
                    </div>
                  ))}
                </div>
              </div>

              <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-16 animate-pulse" />
                        <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-16 animate-pulse" />
                      </div>
                    </div>
                    <div className="h-10 bg-gradient-to-r from-primary/20 to-primary/10 rounded-lg animate-pulse" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Filters */}
            <div className="space-y-3">
              <div className="relative">
                <Icon icon="solar:magnifer-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg" />
                <input
                  type="text"
                  placeholder={t('searchPlaceholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-smooth text-sm"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  >
                    <Icon icon="solar:close-circle-bold" className="text-lg" />
                  </button>
                )}
              </div>
              
              {/* Plan Filters */}
              <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                <button onClick={() => { setPlanFilter('all'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${planFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>{t('allPlans')}</button>
                {(data?.filters?.plans || PLAN_OPTIONS).map((plan: string) => (
                  <button key={plan} onClick={() => { setPlanFilter(plan); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 capitalize ${planFilter === plan ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>{plan}</button>
                ))}
              </div>
              {/* Status Filters */}
              <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                <button onClick={() => { setStatusFilter('all'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${statusFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>{t('allStatus')}</button>
                {(data?.filters?.statuses || STATUS_OPTIONS).map((status: string) => (
                  <button key={status} onClick={() => { setStatusFilter(status); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 capitalize ${statusFilter === status ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>{status}</button>
                ))}
              </div>
              {countryFilter && (
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm font-medium">
                    <Icon icon="solar:global-bold-duotone" className="text-base" />
                    {countryNames[countryFilter] || countryFilter}
                    <button onClick={() => { setCountryFilter(''); setPage(1); router.replace('/clients') }} className="hover:text-primary/80">
                      <Icon icon="solar:close-circle-bold" className="text-lg" />
                    </button>
                  </span>
                </div>
              )}
            </div>

            <div className="glass-card overflow-hidden">
              {users.length > 0 ? (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Email</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Plan</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{tCommon('status')}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">IG Connected</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Joined</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Usage</th>
                          <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{tCommon('actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {users.map((user: any) => (
                          <tr key={user.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                {user.country_code && (
                                  <Icon icon={`circle-flags:${user.country_code.toLowerCase()}`} className="text-lg flex-shrink-0" title={countryNames[user.country_code] || user.country_code} />
                                )}
                                <div className="flex flex-col">
                                  <span className="text-sm font-medium text-gray-900 dark:text-white font-mono">{user.email}</span>
                                  {user.affiliate && (
                                    <span className="text-xs text-gray-500 dark:text-gray-400">via {user.affiliate.name}</span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getPlanColor(user.plan_display || user.plan_type)}`}>{user.plan_display || user.plan_type}</span></td>
                            <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(user.subscription_status)}`}>{user.subscription_status}</span></td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {user.ig_connected ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400">
                                  <Icon icon="mdi:instagram" className="text-xs" />
                                  IG Connected
                                </span>
                              ) : (
                                <span className="text-sm text-gray-400 dark:text-gray-500">—</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{formatDate(user.created_at)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400 font-mono">{getUsageSummary(user)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => openClientDetails(user)}
                                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary transition-all hover:scale-110"
                                  title="View Details"
                                >
                                  <Icon icon="solar:eye-bold" className="text-lg" />
                                </button>
                                {isAdmin && (
                                  <>
                                    <button
                                      onClick={() => {
                                        setSettingsClient(user)
                                        setShowSettingsModal(true)
                                      }}
                                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 transition-all hover:scale-110"
                                      title="Settings"
                                    >
                                      <Icon icon="solar:settings-bold-duotone" className="text-lg" />
                                    </button>
                                    <button
                                      onClick={() => handleLoginAsClient(user)}
                                      disabled={impersonatingClient === user.id}
                                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 transition-all hover:scale-110 disabled:opacity-50"
                                      title={`Login as ${user.email}`}
                                    >
                                      {impersonatingClient === user.id ? (
                                        <Icon icon="solar:refresh-bold-duotone" className="text-lg animate-spin" />
                                      ) : (
                                        <Icon icon="solar:login-3-bold-duotone" className="text-lg" />
                                      )}
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                    {users.map((user: any) => (
                      <div key={user.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-smooth">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-1">
                              {user.ig_connected ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400 flex-shrink-0">
                                  <Icon icon="mdi:instagram" className="text-xs" />
                                  IG
                                </span>
                              ) : user.country_code ? (
                                <Icon icon={`circle-flags:${user.country_code.toLowerCase()}`} className="text-base flex-shrink-0" />
                              ) : null}
                              <p className="text-sm font-semibold text-gray-900 dark:text-white font-mono truncate">{user.email}</p>
                            </div>
                            {user.affiliate && (
                              <p className="text-xs text-gray-500 dark:text-gray-400">via {user.affiliate.name}</p>
                            )}
                          </div>
                          <div className="flex flex-col gap-1 items-end">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getPlanColor(user.plan_display || user.plan_type)}`}>{user.plan_display || user.plan_type}</span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(user.subscription_status)}`}>{user.subscription_status}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                          <div><span className="text-gray-500 dark:text-gray-400">Joined:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">{formatDate(user.created_at)}</span></div>
                          <div><span className="text-gray-500 dark:text-gray-400">DM:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">{user.comment_dm_used_total || 0}/{user.comment_dm_limit || 0}</span></div>
                          <div><span className="text-gray-500 dark:text-gray-400">AI:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">{user.ai_replies_used_total || 0}/{user.ai_replies_limit || 0}</span></div>
                          <div><span className="text-gray-500 dark:text-gray-400">Auto:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">{user.automations_created_total || 0}/{user.automations_limit || 0}</span></div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => openClientDetails(user)}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-smooth text-sm font-medium"
                          >
                            <Icon icon="solar:eye-bold" className="text-lg" />
                            {tCommon('viewDetails')}
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                onClick={() => {
                                  setSettingsClient(user)
                                  setShowSettingsModal(true)
                                }}
                                className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-lg transition-smooth text-sm font-medium"
                                title="Settings"
                              >
                                <Icon icon="solar:settings-bold-duotone" className="text-lg" />
                              </button>
                              <button
                                onClick={() => handleLoginAsClient(user)}
                                disabled={impersonatingClient === user.id}
                                className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 rounded-lg transition-smooth text-sm font-medium disabled:opacity-50"
                              >
                                {impersonatingClient === user.id ? (
                                  <Icon icon="solar:refresh-bold-duotone" className="text-lg animate-spin" />
                                ) : (
                                  <Icon icon="solar:login-3-bold-duotone" className="text-lg" />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="px-4 md:px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                      <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:!cursor-not-allowed transition-smooth"><span className="hidden sm:inline">Previous</span><span className="sm:hidden">Prev</span></button>
                      
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500 dark:text-gray-400 hidden sm:inline">Page</span>
                        <input
                          type="number"
                          min={1}
                          max={totalPages}
                          value={page}
                          onChange={(e) => {
                            const val = parseInt(e.target.value)
                            if (!isNaN(val) && val >= 1 && val <= totalPages) {
                              setPage(val)
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const val = parseInt((e.target as HTMLInputElement).value)
                              if (!isNaN(val) && val >= 1 && val <= totalPages) {
                                setPage(val)
                              }
                            }
                          }}
                          className="w-14 md:w-16 px-2 py-1.5 text-xs md:text-sm text-center font-medium text-gray-900 dark:text-white bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-smooth"
                        />
                        <span className="text-xs text-gray-500 dark:text-gray-400">of {totalPages}</span>
                      </div>
                      
                      <button onClick={() => setPage(p => p + 1)} disabled={!hasMore} className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:!cursor-not-allowed transition-smooth">Next</button>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-12 text-center">
                  <Icon icon="solar:users-group-rounded-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">{tCommon('noResults')}</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <ClientDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        client={selectedClient}
        onRefresh={() => mutate()}
      />

      <ClientSettingsModal
        isOpen={showSettingsModal}
        onClose={() => {
          setShowSettingsModal(false)
          setSettingsClient(null)
        }}
        client={settingsClient}
        onRefresh={() => mutate()}
      />

      <CouponManagementModal
        isOpen={showCouponModal}
        onClose={() => setShowCouponModal(false)}
      />

      {/* Top Countries Modal */}
      {showCountriesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowCountriesModal(false)}
          />
          <div className="relative w-full max-w-4xl max-h-[85vh] overflow-hidden rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl animate-scale-in">
            <div className="sticky top-0 z-10 flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700 bg-gradient-to-r from-primary/10 to-transparent">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary shadow-lg">
                  <Icon icon="solar:globe-bold" className="text-xl text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t('topCountries')}</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('installs')} & {t('revenue')}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Select
                  value={dateRange}
                  options={[
                    { value: 'today', label: 'Today' },
                    { value: 'yesterday', label: 'Yesterday' },
                    { value: '24h', label: 'Last 24H' },
                    { value: 'this_week', label: 'This week' },
                    { value: 'last_week', label: 'Last week' },
                    { value: '7d', label: 'Last 7 days' },
                    { value: '30d', label: 'Last 30 days' },
                    { value: 'all', label: 'All time' },
                  ]}
                  onChange={(value) => setDateRange(value)}
                  size="lg"
                  className="min-w-[150px]"
                />
                <button
                  onClick={() => setShowCountriesModal(false)}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  <Icon icon="solar:close-circle-bold" className="text-2xl text-gray-500" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto max-h-[calc(85vh-80px)]">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Installs */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-lg shadow-blue-500/25">
                      <Icon icon="solar:download-minimalistic-bold" className="text-lg text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 dark:text-white">Top Signups</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {dashboardStats?.stats?.totalInstalls || 0} total signups
                      </p>
                    </div>
                  </div>

                  {statsLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-14 bg-gray-200/50 dark:bg-gray-700/30 rounded-xl animate-pulse" />
                      ))}
                    </div>
                  ) : dashboardStats?.stats?.topInstallCountries?.length > 0 ? (
                    <div className="space-y-2">
                      {dashboardStats.stats.topInstallCountries.map((item: any, index: number) => {
                        const maxCount = dashboardStats.stats.topInstallCountries[0]?.count || 1
                        const percentage = (item.count / maxCount) * 100
                        const countryParam = getCountryCode(item.country) || item.country
                        const flagCode = (getCountryCode(item.country) || item.country).toLowerCase().slice(0, 2)
                        return (
                          <div
                            key={item.country}
                            onClick={() => {
                              setShowCountriesModal(false)
                              router.push(`/clients?country=${encodeURIComponent(countryParam)}`)
                            }}
                            className="group relative overflow-hidden rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-500/30 transition-all duration-300 cursor-pointer"
                          >
                            <div 
                              className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500/15 to-cyan-500/5 dark:from-blue-500/25 dark:to-cyan-500/10 transition-all duration-500"
                              style={{ width: `${percentage}%` }}
                            />
                            <div className="relative flex items-center justify-between p-4">
                              <div className="flex items-center gap-4">
                                <span className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                                  {index + 1}
                                </span>
                                <Icon icon={`circle-flags:${flagCode}`} className="text-3xl drop-shadow-sm" />
                                <span className="font-semibold text-gray-900 dark:text-white">
                                  {countryNames[item.country] || item.country}
                                </span>
                                <span className="text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">View users</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xl font-bold text-blue-600 dark:text-blue-400">{item.count}</span>
                                <span className="text-xs text-gray-500">signups</span>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-gray-400 bg-gray-50 dark:bg-gray-800/30 rounded-xl">
                      <Icon icon="solar:inbox-line-bold-duotone" className="text-4xl mb-2" />
                      <p className="font-medium">No signups</p>
                      <p className="text-sm">for this period</p>
                    </div>
                  )}
                </div>

                {/* Revenue */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-500 to-green-500 shadow-lg shadow-emerald-500/25">
                      <Icon icon="solar:dollar-bold" className="text-lg text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 dark:text-white">Top Revenue</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {dashboardStats?.stats?.totalTransactions || 0} txn · ${(dashboardStats?.stats?.totalRevenue || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                  </div>

                  {statsLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-14 bg-gray-200/50 dark:bg-gray-700/30 rounded-xl animate-pulse" />
                      ))}
                    </div>
                  ) : dashboardStats?.stats?.topTransactionCountries?.length > 0 ? (
                    <div className="space-y-2">
                      {dashboardStats.stats.topTransactionCountries.map((item: any, index: number) => {
                        const maxRevenue = dashboardStats.stats.topTransactionCountries[0]?.revenue || 1
                        const percentage = (item.revenue / maxRevenue) * 100
                        const countryParam = getCountryCode(item.country) || item.country
                        const flagCode = (getCountryCode(item.country) || item.country).toLowerCase().slice(0, 2)
                        return (
                          <div
                            key={item.country}
                            onClick={() => {
                              setShowCountriesModal(false)
                              router.push(`/clients?country=${encodeURIComponent(countryParam)}`)
                            }}
                            className="group relative overflow-hidden rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 hover:border-emerald-300 dark:hover:border-emerald-500/30 transition-all duration-300 cursor-pointer"
                          >
                            <div 
                              className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500/15 to-green-500/5 dark:from-emerald-500/25 dark:to-green-500/10 transition-all duration-500"
                              style={{ width: `${percentage}%` }}
                            />
                            <div className="relative flex items-center justify-between p-4">
                              <div className="flex items-center gap-4">
                                <span className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-green-500 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                                  {index + 1}
                                </span>
                                <Icon icon={`circle-flags:${flagCode}`} className="text-3xl drop-shadow-sm" />
                                <div>
                                  <span className="font-semibold text-gray-900 dark:text-white">
                                    {countryNames[item.country] || item.country}
                                  </span>
                                  <span className="ml-2 text-xs text-gray-500">{item.count} txn</span>
                                </div>
                                <span className="text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">View users</span>
                              </div>
                              <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                                ${item.revenue?.toLocaleString(undefined, { maximumFractionDigits: 0 }) || 0}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-gray-400 bg-gray-50 dark:bg-gray-800/30 rounded-xl">
                      <Icon icon="solar:wallet-line-bold-duotone" className="text-4xl mb-2" />
                      <p className="font-medium">No transactions</p>
                      <p className="text-sm">for this period</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
