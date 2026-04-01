'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import { useToastStore } from '@/store/toastStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import { useTranslations } from '@/lib/useTranslations'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

export default function PayoutsPage() {
  const router = useRouter()
  const { token } = useAffiliateStore()
  const { addToast } = useToastStore()
  const { t } = useTranslations('payouts')
  const { t: tCommon } = useTranslations('common')
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [mounted, setMounted] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { data, isLoading } = useSWR(
    token ? [`/api/admin/payouts?page=${page}&limit=50&status=${statusFilter}`, token] : null,
    ([url, token]) => fetcher(url, token)
  )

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

  const formatCurrency = (amount: number) => {
    if (amount === null || amount === undefined) return '0.00'
    return amount.toFixed(2)
  }
  const formatDate = (date: string) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'paid': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'pending': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
      case 'in_transit': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
      case 'failed': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  // Handle sync from Stripe
  const handleSyncFromStripe = async () => {
    if (!token) return

    try {
      setIsSyncing(true)
      const response = await fetch('/api/admin/stripe/sync/payouts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({})
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error('Sync response error:', response.status, errorText)
        addToast({
          type: 'error',
          message: `Sync failed (${response.status}): ${errorText.substring(0, 100)}`
        })
        setIsSyncing(false)
        return
      }

      const data = await response.json()
      console.log('Sync response:', data)

      if (data.success) {
        addToast({
          type: 'success',
          message: `Sync completed: ${data.statistics.totalFetched} fetched, ${data.statistics.newRecords} new, ${data.statistics.updatedRecords} updated`
        })
        // Reload payouts after a short delay to show the message
        setTimeout(() => {
          window.location.reload()
        }, 2000)
      } else {
        addToast({
          type: 'error',
          message: data.error || 'Sync failed'
        })
        setIsSyncing(false)
      }
    } catch (err: any) {
      console.error('Sync error:', err)
      addToast({
        type: 'error',
        message: `Sync error: ${err.message || 'Network error'}`
      })
      setIsSyncing(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <Icon icon="solar:hand-money-bold-duotone" className="text-3xl text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('title')}</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('subtitle')}</p>
            </div>
          </div>
          
          {/* Search, Filters & Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter Tabs */}
            <div className="flex gap-1">
              <button
                onClick={() => { setStatusFilter('all'); setPage(1) }}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === 'all'
                    ? 'bg-primary text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                All
              </button>
              {data?.filters?.statuses?.map((status: string) => (
                <button
                  key={status}
                  onClick={() => { setStatusFilter(status); setPage(1) }}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors capitalize ${
                    statusFilter === status
                      ? 'bg-primary text-white'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                >
                  {status === 'in_transit' ? 'In Transit' : status}
                </button>
              ))}
            </div>

            {/* Sync Button */}
            <button
              onClick={handleSyncFromStripe}
              disabled={isSyncing}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
            >
              <Icon 
                icon={isSyncing ? "svg-spinners:ring-resize" : "solar:refresh-bold"} 
                className="text-lg" 
              />
              {isSyncing ? 'Syncing...' : 'Sync'}
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            {/* Stats Cards Skeleton - 3 cards, full width */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="relative overflow-hidden rounded-2xl bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-xl animate-pulse" />
                      <div className="space-y-1.5">
                        <div className="h-4 w-16 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                        <div className="h-3 w-20 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                      </div>
                    </div>
                    <div className="h-7 w-28 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>

            {/* Table Skeleton */}
            <div className="glass-card overflow-hidden">
              {/* Desktop Table Skeleton */}
              <div className="hidden md:block">
                <div className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700 px-4 py-3">
                  <div className="flex gap-8">
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-20 animate-pulse" />
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16 animate-pulse" />
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-24 animate-pulse" />
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16 animate-pulse" />
                  </div>
                </div>
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="px-4 py-4 flex items-center gap-6">
                      {/* Stripe icon + Amount */}
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/20 rounded-lg animate-pulse" />
                        <div className="space-y-1.5">
                          <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                          <div className="h-3 w-32 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                        </div>
                      </div>
                      {/* Date */}
                      <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                      {/* Payout ID */}
                      <div className="h-3 w-40 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                      {/* Status */}
                      <div className="h-6 w-16 bg-gray-200 dark:bg-gray-700 rounded-full animate-pulse" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Mobile Cards Skeleton */}
              <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/20 rounded-lg animate-pulse flex-shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="h-4 w-20 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                          <div className="h-5 w-14 bg-gray-200 dark:bg-gray-700 rounded-full animate-pulse" />
                        </div>
                        <div className="h-3 w-36 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                        <div className="h-2.5 w-44 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Stats Cards - Full width, values on right */}
            {data?.summary && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Paid Card */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500/10 to-green-500/5 border border-green-500/20 p-4 group hover:border-green-500/40 transition-all">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-green-500/5 rounded-full -mr-10 -mt-10" />
                  <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-green-500/10 group-hover:bg-green-500/20 transition-colors">
                        <Icon icon="solar:check-circle-bold-duotone" className="text-xl text-green-500" />
                      </div>
                      <div>
                        <span className="text-sm font-medium text-green-600 dark:text-green-400">Paid</span>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{(data.summary.paidCount || 0).toLocaleString()} payouts</p>
                    </div>
                    </div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      ${formatCurrency(data.summary.paidPayouts || 0)}
                    </p>
                  </div>
                </div>

                {/* Upcoming / Stripe Balance Card */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500/10 to-purple-500/5 border border-purple-500/20 p-4 group hover:border-purple-500/40 transition-all">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full -mr-10 -mt-10" />
                  <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-purple-500/10 group-hover:bg-purple-500/20 transition-colors">
                        <Icon icon="solar:calendar-bold-duotone" className="text-xl text-purple-500" />
                      </div>
                      <div>
                        <span className="text-sm font-medium text-purple-600 dark:text-purple-400">Upcoming</span>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Stripe balance</p>
                    </div>
                    </div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      ${formatCurrency(data.summary.upcomingPayouts || 0)}
                    </p>
                  </div>
                </div>

                {/* Total (Paid + Upcoming) Card */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 p-4 group hover:border-primary/40 transition-all">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-10 -mt-10" />
                  <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
                        <Icon icon="solar:wallet-money-bold-duotone" className="text-xl text-primary" />
                      </div>
                      <div>
                        <span className="text-sm font-medium text-primary">Total Revenue</span>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Paid + Upcoming</p>
                    </div>
                    </div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      ${formatCurrency((data.summary.paidPayouts || 0) + (data.summary.upcomingPayouts || 0))}
                    </p>
                  </div>
                </div>

                {/* In Transit Card - Only show if there's data */}
                {(data.summary.inTransitCount > 0 || data.summary.inTransitPayouts > 0) && (
                  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500/10 to-blue-500/5 border border-blue-500/20 p-4 group hover:border-blue-500/40 transition-all">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full -mr-10 -mt-10" />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-blue-500/10 group-hover:bg-blue-500/20 transition-colors">
                          <Icon icon="solar:transfer-horizontal-bold-duotone" className="text-xl text-blue-500" />
                        </div>
                        <div>
                          <span className="text-sm font-medium text-blue-600 dark:text-blue-400">In Transit</span>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{(data.summary.inTransitCount || 0).toLocaleString()} payouts</p>
                        </div>
                      </div>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">
                        ${formatCurrency(data.summary.inTransitPayouts || 0)}
                      </p>
                    </div>
                  </div>
                )}

                {/* Pending Card - Only show if there's data */}
                {(data.summary.pendingCount > 0 || data.summary.pendingPayouts > 0) && (
                  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-yellow-500/10 to-yellow-500/5 border border-yellow-500/20 p-4 group hover:border-yellow-500/40 transition-all">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-yellow-500/5 rounded-full -mr-10 -mt-10" />
                    <div className="relative flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-yellow-500/10 group-hover:bg-yellow-500/20 transition-colors">
                          <Icon icon="solar:clock-circle-bold-duotone" className="text-xl text-yellow-500" />
                        </div>
                        <div>
                          <span className="text-sm font-medium text-yellow-600 dark:text-yellow-400">Pending</span>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{(data.summary.pendingCount || 0).toLocaleString()} payouts</p>
                        </div>
                      </div>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">
                        ${formatCurrency(data.summary.pendingPayouts || 0)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="glass-card overflow-hidden">
              {data?.payouts?.length > 0 ? (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Amount</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Date</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Payout ID</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {data.payouts.map((payout: any) => (
                          <tr key={payout.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-[#635bff]/10">
                                  <Icon icon="fa-brands:stripe-s" className="text-lg text-[#635bff]" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                      ${formatCurrency(payout.amountUsd || 0)}
                                    </span>
                                    {payout.currency.toLowerCase() !== 'usd' && (
                                      <span className="text-xs text-gray-500 dark:text-gray-400">
                                        ({formatCurrency(payout.amount)} {payout.currency.toUpperCase()})
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-xs text-gray-500 dark:text-gray-400">
                                    Fee: <span className="text-red-500">${formatCurrency(payout.feesUsd || 0)}</span>
                                    {' · '}
                                    Net: <span className="text-primary font-medium">${formatCurrency(payout.netUsd || 0)}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              {formatDate(payout.arrivalDate)}
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <span className="text-xs font-mono text-gray-500 dark:text-gray-400">{payout.stripePayoutId}</span>
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(payout.status)}`}>
                                {payout.status === 'in_transit' ? 'In Transit' : payout.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                    {data.payouts.map((payout: any) => (
                      <div key={payout.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-smooth">
                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-lg bg-[#635bff]/10 flex-shrink-0">
                            <Icon icon="fa-brands:stripe-s" className="text-lg text-[#635bff]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between mb-2">
                              <div>
                                <span className="text-sm font-bold text-gray-900 dark:text-white">${formatCurrency(payout.amountUsd || 0)}</span>
                                {payout.currency.toLowerCase() !== 'usd' && (
                                  <span className="text-xs text-gray-500 dark:text-gray-400 ml-1">
                                    ({formatCurrency(payout.amount)} {payout.currency.toUpperCase()})
                                  </span>
                                )}
                              </div>
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(payout.status)}`}>
                                {payout.status === 'in_transit' ? 'In Transit' : payout.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 mb-1">
                              <span>Net: <span className="text-primary font-semibold">${formatCurrency(payout.netUsd || 0)}</span></span>
                              <span>•</span>
                              <span>{formatDate(payout.arrivalDate)}</span>
                            </div>
                            <p className="text-[10px] text-gray-400 font-mono truncate">{payout.stripePayoutId}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Pagination */}
                  {data.pagination?.totalPages > 1 && (
                    <div className="px-4 md:px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        Page {page} of {data.pagination.totalPages}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setPage(p => Math.max(1, p - 1))}
                          disabled={page === 1}
                          className="px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          Previous
                        </button>
                        <button
                          onClick={() => setPage(p => p + 1)}
                          disabled={!data.pagination.hasMore}
                          className="px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-12 text-center">
                  <Icon icon="solar:wallet-money-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">No payouts found</p>
                  {statusFilter !== 'all' && (
                    <button
                      onClick={() => {
                        setStatusFilter('all')
                        setPage(1)
                      }}
                      className="mt-4 text-sm text-primary hover:underline"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}


