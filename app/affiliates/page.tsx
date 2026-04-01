'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import { useTranslations } from '@/lib/useTranslations'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

export default function AffiliatesPage() {
  const router = useRouter()
  const { token, isAdmin } = useAffiliateStore()
  const { t } = useTranslations('affiliates')
  const { t: tCommon } = useTranslations('common')
  const { t: tErrors } = useTranslations('errors')
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [mounted, setMounted] = useState(false)
  const [impersonating, setImpersonating] = useState<string | null>(null)
  const [editingAffiliate, setEditingAffiliate] = useState<any>(null)
  const [editForm, setEditForm] = useState({ email: '', password: '', commission_rate: 30, name: '' })
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleLoginAs = async (affiliate: any) => {
    if (!isAdmin) return
    setImpersonating(affiliate.id)
    
    try {
      const response = await fetch('/api/admin/affiliates/impersonate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ affiliateId: affiliate.id })
      })

      const data = await response.json()

      if (data.success && data.redirectUrl) {
        // Open partners portal in new tab with signed token
        window.open(data.redirectUrl, '_blank')
        setImpersonating(null)
      } else {
        alert(data.error || tErrors('failedToLogin'))
        setImpersonating(null)
      }
    } catch (error) {
      console.error('Impersonation error:', error)
      alert(tErrors('failedToLogin'))
      setImpersonating(null)
    }
  }

  const openEdit = (affiliate: any) => {
    setEditingAffiliate(affiliate)
    setEditForm({
      email: affiliate.email || '',
      password: '',
      commission_rate: affiliate.commission_rate ?? 30,
      name: affiliate.name || '',
    })
    setEditError('')
  }

  const handleEditSave = async () => {
    if (!editingAffiliate || !token) return
    setEditSaving(true)
    setEditError('')
    try {
      const payload: Record<string, any> = {}
      if (editForm.email && editForm.email !== editingAffiliate.email) payload.email = editForm.email
      if (editForm.name && editForm.name !== editingAffiliate.name) payload.name = editForm.name
      if (editForm.password) payload.password = editForm.password
      if (editForm.commission_rate !== editingAffiliate.commission_rate) payload.commission_rate = editForm.commission_rate

      if (Object.keys(payload).length === 0) {
        setEditingAffiliate(null)
        setEditSaving(false)
        return
      }

      const res = await fetch(`/api/admin/affiliates/${editingAffiliate.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Failed to update')
      setEditingAffiliate(null)
      mutate()
    } catch (err: any) {
      setEditError(err.message || 'Update failed')
    } finally {
      setEditSaving(false)
    }
  }

  const { data, isLoading, mutate } = useSWR(
    token ? [`/api/admin/affiliates?page=${page}&limit=50&status=${statusFilter}`, token] : null,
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
  
  const formatDate = (date: string) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'suspended': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate flex items-center gap-3">
              <Icon icon="solar:users-group-rounded-bold-duotone" className="text-3xl text-primary" />
              {t('title')}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {t('subtitle')}
            </p>
          </div>

          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
            {(['all', 'active', 'suspended'] as const).map((status) => (
              <button
                key={status}
                onClick={() => { setStatusFilter(status); setPage(1) }}
                className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${
                  statusFilter === status
                    ? 'bg-primary text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                {status === 'all' ? tCommon('all') : status === 'active' ? tCommon('active') : t('suspended')}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4 md:space-y-6">
            {/* Summary Cards Skeleton */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="glass-card p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-28 animate-pulse" />
                      <div className="h-8 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-24 animate-pulse" />
                    </div>
                    <div className="w-12 h-12 bg-gradient-to-r from-primary/20 to-primary/10 rounded-xl animate-pulse" />
                  </div>
                </div>
              ))}
            </div>

            {/* Table Skeleton */}
            <div className="glass-card overflow-hidden">
              {/* Desktop Table Skeleton */}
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
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-24 animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-12 animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-20 animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-primary/20 to-primary/10 rounded w-20 animate-pulse" />
                      <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-16 animate-pulse" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Mobile Cards Skeleton */}
              <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                      </div>
                      <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-16 animate-pulse" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded animate-pulse" />
                      <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded animate-pulse" />
                      <div className="h-3 bg-gradient-to-r from-primary/20 to-primary/10 rounded col-span-2 animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {data?.summary && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
                <div className="glass-card p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">{t('totalAffiliates')}</p>
                      <h3 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">{data.summary.totalAffiliates}</h3>
                    </div>
                    <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary">
                      <Icon icon="solar:shop-2-bold-duotone" className="text-2xl" />
                    </div>
                  </div>
                </div>
                <div className="glass-card p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">{t('totalRevenue')}</p>
                      <h3 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">${formatCurrency(data.summary.totalRevenue)}</h3>
                    </div>
                    <div className="p-3 bg-green-500/20 backdrop-blur-sm rounded-xl text-green-600 dark:text-green-400">
                      <Icon icon="solar:dollar-bold-duotone" className="text-2xl" />
                    </div>
                  </div>
                </div>
                <div className="glass-card p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">{t('totalCommissions')}</p>
                      <h3 className="text-3xl font-bold mt-2 text-primary">${formatCurrency(data.summary.totalCommissions)}</h3>
                    </div>
                    <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary">
                      <Icon icon="solar:wallet-money-bold-duotone" className="text-2xl" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="glass-card overflow-hidden">
              {data?.affiliates?.length > 0 ? (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{t('title')}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{t('joined')}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{t('clicks')}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{t('clients')}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{t('totalRevenue')}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{t('commission')}</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Rate</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{tCommon('status')}</th>
                          {isAdmin && <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">{tCommon('actions')}</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {data.affiliates.map((affiliate: any) => (
                          <tr key={affiliate.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex flex-col">
                                <span className="text-sm font-medium text-gray-900 dark:text-white">{affiliate.name}</span>
                                <div className="flex items-center gap-1.5">
                                  {affiliate.country ? (
                                    <Icon icon={`circle-flags:${affiliate.country.toLowerCase()}`} className="text-base flex-shrink-0" />
                                  ) : (
                                    <Icon icon="solar:earth-bold-duotone" className="text-base text-gray-400 flex-shrink-0" />
                                  )}
                                  <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">{affiliate.email}</span>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{formatDate(affiliate.created_at)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">{affiliate.total_clicks?.toLocaleString() || 0}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">{affiliate.total_users || 0}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">${formatCurrency(affiliate.total_revenue)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-primary">${formatCurrency(affiliate.total_commission)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">{affiliate.commission_rate}%</td>
                            <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(affiliate.status)}`}>{affiliate.status}</span></td>
                            {isAdmin && (
                              <td className="px-6 py-4 whitespace-nowrap text-center">
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    onClick={() => openEdit(affiliate)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-sm font-medium transition-all cursor-pointer"
                                    title={`Edit ${affiliate.name}`}
                                  >
                                    <Icon icon="solar:pen-bold-duotone" className="text-lg" />
                                    <span className="hidden lg:inline">Edit</span>
                                  </button>
                                  <button
                                    onClick={() => handleLoginAs(affiliate)}
                                    disabled={impersonating === affiliate.id}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-sm font-medium transition-all disabled:opacity-50 cursor-pointer"
                                    title={`Login as ${affiliate.name}`}
                                  >
                                    {impersonating === affiliate.id ? (
                                      <Icon icon="solar:refresh-bold-duotone" className="text-lg animate-spin" />
                                    ) : (
                                      <Icon icon="solar:login-3-bold-duotone" className="text-lg" />
                                    )}
                                    <span className="hidden lg:inline">{tCommon('loginAs')}</span>
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                    {data.affiliates.map((affiliate: any) => (
                      <div key={affiliate.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-smooth">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">{affiliate.name}</p>
                            <div className="flex items-center gap-1.5">
                              {affiliate.country ? (
                                <Icon icon={`circle-flags:${affiliate.country.toLowerCase()}`} className="text-base flex-shrink-0" />
                              ) : (
                                <Icon icon="solar:earth-bold-duotone" className="text-base text-gray-400 flex-shrink-0" />
                              )}
                              <p className="text-xs text-gray-500 dark:text-gray-400 font-mono truncate">{affiliate.email}</p>
                            </div>
                          </div>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ml-2 ${getStatusColor(affiliate.status)}`}>{affiliate.status}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                          <div><span className="text-gray-500 dark:text-gray-400">Clicks:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">{affiliate.total_clicks?.toLocaleString() || 0}</span></div>
                          <div><span className="text-gray-500 dark:text-gray-400">Clients:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">{affiliate.total_users || 0}</span></div>
                          <div><span className="text-gray-500 dark:text-gray-400">Revenue:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">${formatCurrency(affiliate.total_revenue)}</span></div>
                          <div><span className="text-gray-500 dark:text-gray-400">Commission:</span> <span className="ml-1 text-primary font-semibold">${formatCurrency(affiliate.total_commission)}</span></div>
                          <div className="col-span-2"><span className="text-gray-500 dark:text-gray-400">Rate:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">{affiliate.commission_rate}%</span></div>
                        </div>
                        {isAdmin && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => openEdit(affiliate)}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-sm font-medium transition-all cursor-pointer"
                            >
                              <Icon icon="solar:pen-bold-duotone" className="text-lg" />
                              Edit
                            </button>
                            <button
                              onClick={() => handleLoginAs(affiliate)}
                              disabled={impersonating === affiliate.id}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-sm font-medium transition-all disabled:opacity-50 cursor-pointer"
                            >
                              {impersonating === affiliate.id ? (
                                <Icon icon="solar:refresh-bold-duotone" className="text-lg animate-spin" />
                              ) : (
                                <Icon icon="solar:login-3-bold-duotone" className="text-lg" />
                              )}
                              {tCommon('loginAs')}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {data.pagination?.totalPages > 1 && (
                    <div className="px-4 md:px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                      <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:!cursor-not-allowed transition-smooth"><span className="hidden sm:inline">Previous</span><span className="sm:hidden">Prev</span></button>
                      <span className="text-xs md:text-sm text-gray-500 dark:text-gray-400"><span className="hidden sm:inline">Page </span>{page} <span className="hidden sm:inline">of </span><span className="sm:hidden">/</span>{data.pagination.totalPages}</span>
                      <button onClick={() => setPage(p => p + 1)} disabled={!data.pagination.hasMore} className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:!cursor-not-allowed transition-smooth">Next</button>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-12 text-center">
                  <Icon icon="solar:shop-2-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">{t('noAffiliates')}</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Edit Affiliate Modal */}
      {editingAffiliate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setEditingAffiliate(null)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Icon icon="solar:pen-bold-duotone" className="text-xl text-primary" />
                Edit Affiliate
              </h3>
              <button onClick={() => setEditingAffiliate(null)} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-all cursor-pointer">
                <Icon icon="solar:close-circle-bold-duotone" className="text-2xl text-gray-400" />
              </button>
            </div>

            <div className="text-sm text-gray-500 dark:text-gray-400">
              Editing <span className="font-semibold text-gray-900 dark:text-white">{editingAffiliate.name}</span>
            </div>

            {editError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm">
                {editError}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Name</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Email</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">New Password</label>
                <input
                  type="password"
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  placeholder="Leave blank to keep current"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Commission Rate (%)</label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={editForm.commission_rate}
                    onChange={(e) => setEditForm({ ...editForm, commission_rate: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none transition-all pr-10"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium">%</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setEditingAffiliate(null)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleEditSave}
                disabled={editSaving}
                className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F97316] via-[#EC4899] to-[#8B5CF6] text-white font-semibold hover:opacity-90 transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
              >
                {editSaving ? (
                  <Icon icon="solar:refresh-bold-duotone" className="text-lg animate-spin" />
                ) : (
                  <Icon icon="solar:check-circle-bold" className="text-lg" />
                )}
                {editSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
