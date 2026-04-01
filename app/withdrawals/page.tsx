'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { useTranslations } from '@/lib/useTranslations'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

export default function WithdrawalsPage() {
  const router = useRouter()
  const { token, isAdmin } = useAffiliateStore()
  const { t } = useTranslations('withdrawals')
  const { t: tCommon } = useTranslations('common')
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean
    title: string
    message: string
    type: 'success' | 'danger'
    onConfirm: () => void
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'success',
    onConfirm: () => {}
  })

  useEffect(() => {
    setMounted(true)
  }, [])

  const { data, isLoading, mutate } = useSWR(
    token ? [`/api/admin/withdrawals?page=${page}&limit=50&status=${statusFilter}`, token] : null,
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
  const formatDate = (date: string) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'approved': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'pending': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
      case 'processing': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
      case 'rejected': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
      case 'completed': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  const getMethodIcon = (method: string) => {
    switch (method.toLowerCase()) {
      case 'bank': return 'solar:card-send-bold-duotone'
      case 'paypal': return 'solar:wallet-bold-duotone'
      case 'stripe': return 'solar:wallet-money-bold-duotone'
      case 'wise': return 'solar:money-bag-bold-duotone'
      default: return 'solar:dollar-bold-duotone'
    }
  }

  const executeUpdate = async (requestId: string, newStatus: string, notes?: string) => {
    setProcessingId(requestId)
    try {
      const response = await fetch(`/api/admin/withdrawals/${requestId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus, notes })
      })

      if (response.ok) {
        mutate()
        setConfirmDialog({ ...confirmDialog, isOpen: false })
      } else {
        alert('Failed to update withdrawal request')
      }
    } catch (error) {
      console.error('Error updating withdrawal:', error)
      alert('Failed to update withdrawal request')
    } finally {
      setProcessingId(null)
    }
  }

  const handleUpdateStatus = (requestId: string, newStatus: string, notes?: string) => {
    const isApproval = newStatus === 'approved'
    
    setConfirmDialog({
      isOpen: true,
      title: isApproval ? 'Approve Withdrawal' : 'Reject Withdrawal',
      message: isApproval 
        ? 'Are you sure you want to approve this withdrawal request? The affiliate will be notified.'
        : 'Are you sure you want to reject this withdrawal request? This action cannot be undone.',
      type: isApproval ? 'success' : 'danger',
      onConfirm: () => executeUpdate(requestId, newStatus, notes)
    })
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate flex items-center gap-3">
            <Icon icon="solar:card-send-bold-duotone" className="text-3xl text-primary" />
            {t('title')}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {t('subtitle')}
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            {/* Summary Cards Skeleton */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 md:gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="glass-card p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-24 animate-pulse" />
                      <div className="h-7 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                    </div>
                    <div className="w-12 h-12 bg-gradient-to-r from-primary/20 to-primary/10 rounded-xl animate-pulse" />
                  </div>
                </div>
              ))}
            </div>

            {/* Filters Skeleton */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 w-24 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
              ))}
            </div>

            {/* Table Skeleton */}
            <div className="glass-card overflow-hidden">
              <div className="hidden md:block">
                <div className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700 px-6 py-3">
                  <div className="flex gap-4">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                      <div key={i} className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded flex-1 animate-pulse" />
                    ))}
                  </div>
                </div>
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="px-6 py-4 flex gap-4 items-center">
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                      </div>
                      <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-20 animate-pulse" />
                      <div className="flex gap-2">
                        <div className="w-8 h-8 bg-gradient-to-r from-primary/20 to-primary/10 rounded-lg animate-pulse" />
                        <div className="w-8 h-8 bg-gradient-to-r from-red-200 to-red-300 dark:from-red-900/30 dark:to-red-800/30 rounded-lg animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            {data?.summary && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                <div className="glass-card p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">Total Requests</p>
                      <h3 className="text-3xl font-bold mt-2 text-gray-900 dark:text-white">${formatCurrency(data.summary.totalAmount)}</h3>
                    </div>
                    <div className="p-3 bg-primary/20 backdrop-blur-sm rounded-xl text-primary">
                      <Icon icon="solar:wallet-money-bold-duotone" className="text-2xl" />
                    </div>
                  </div>
                </div>
                <div className="glass-card p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">Pending</p>
                      <h3 className="text-3xl font-bold mt-2 text-yellow-600 dark:text-yellow-400">${formatCurrency(data.summary.pendingAmount)}</h3>
                    </div>
                    <div className="p-3 bg-yellow-500/20 backdrop-blur-sm rounded-xl text-yellow-600 dark:text-yellow-400">
                      <Icon icon="solar:clock-circle-bold-duotone" className="text-2xl" />
                    </div>
                  </div>
                </div>
                <div className="glass-card p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">Approved</p>
                      <h3 className="text-3xl font-bold mt-2 text-green-600 dark:text-green-400">${formatCurrency(data.summary.approvedAmount)}</h3>
                    </div>
                    <div className="p-3 bg-green-500/20 backdrop-blur-sm rounded-xl text-green-600 dark:text-green-400">
                      <Icon icon="solar:check-circle-bold-duotone" className="text-2xl" />
                    </div>
                  </div>
                </div>
                <div className="glass-card p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-gray-600 dark:text-slate-400 text-sm font-medium">Rejected</p>
                      <h3 className="text-3xl font-bold mt-2 text-red-600 dark:text-red-400">${formatCurrency(data.summary.rejectedAmount)}</h3>
                    </div>
                    <div className="p-3 bg-red-500/20 backdrop-blur-sm rounded-xl text-red-600 dark:text-red-400">
                      <Icon icon="solar:close-circle-bold-duotone" className="text-2xl" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Filters */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              <button onClick={() => { setStatusFilter('all'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${statusFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>All Status</button>
              {data?.filters?.statuses?.map((status: string) => (
                <button key={status} onClick={() => { setStatusFilter(status); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 capitalize ${statusFilter === status ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>{status}</button>
              ))}
            </div>

            <div className="glass-card overflow-hidden">
              {data?.withdrawals?.length > 0 ? (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Request ID</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Affiliate</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Amount</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Method</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Requested</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Processed</th>
                          {isAdmin && <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {data.withdrawals.map((withdrawal: any) => (
                          <tr key={withdrawal.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-500 dark:text-gray-400">{withdrawal.id.slice(0, 8)}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex flex-col">
                                <span className="text-sm font-medium text-gray-900 dark:text-white">{withdrawal.affiliate?.name || '—'}</span>
                                <span className="text-xs text-gray-500 dark:text-gray-400">{withdrawal.affiliate?.email || '—'}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-primary">${formatCurrency(withdrawal.amount)}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <Icon icon={getMethodIcon(withdrawal.method)} className="text-lg text-primary" />
                                <span className="text-sm text-gray-900 dark:text-white capitalize">{withdrawal.method}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(withdrawal.status)}`}>{withdrawal.status}</span></td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{formatDate(withdrawal.createdAt)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{withdrawal.processedAt ? formatDate(withdrawal.processedAt) : '—'}</td>
                            {isAdmin && (
                              <td className="px-6 py-4 whitespace-nowrap text-center">
                                <div className="flex items-center justify-center gap-2">
                                  {withdrawal.status === 'pending' && (
                                    <>
                                      <button
                                        onClick={() => handleUpdateStatus(withdrawal.id, 'approved')}
                                        disabled={processingId === withdrawal.id}
                                        className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50 transition-smooth disabled:opacity-50"
                                        title="Approve Request"
                                      >
                                        <Icon icon={processingId === withdrawal.id ? "svg-spinners:ring-resize" : "solar:check-circle-bold"} className="text-lg" />
                                      </button>
                                      <button
                                        onClick={() => handleUpdateStatus(withdrawal.id, 'rejected', 'Rejected by admin')}
                                        disabled={processingId === withdrawal.id}
                                        className="p-2 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 transition-smooth disabled:opacity-50"
                                        title="Reject Request"
                                      >
                                        <Icon icon={processingId === withdrawal.id ? "svg-spinners:ring-resize" : "solar:close-circle-bold"} className="text-lg" />
                                      </button>
                                    </>
                                  )}
                                  {(withdrawal.status === 'approved' || withdrawal.status === 'rejected') && (
                                    <span className="text-xs text-gray-400 dark:text-gray-500">No actions</span>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                    {data.withdrawals.map((withdrawal: any) => (
                      <div key={withdrawal.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-smooth">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">{withdrawal.affiliate?.name || 'Unknown'}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{withdrawal.affiliate?.email || '—'}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 font-mono mt-1">ID: {withdrawal.id.slice(0, 8)}</p>
                          </div>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ml-2 ${getStatusColor(withdrawal.status)}`}>{withdrawal.status}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                          <div><span className="text-gray-500 dark:text-gray-400">Amount:</span> <span className="ml-1 text-primary font-bold">${formatCurrency(withdrawal.amount)}</span></div>
                          <div className="flex items-center gap-1"><span className="text-gray-500 dark:text-gray-400">Method:</span> <Icon icon={getMethodIcon(withdrawal.method)} className="text-primary" /> <span className="ml-1 text-gray-900 dark:text-white capitalize">{withdrawal.method}</span></div>
                          <div><span className="text-gray-500 dark:text-gray-400">Requested:</span> <span className="ml-1 text-gray-900 dark:text-white">{formatDate(withdrawal.createdAt)}</span></div>
                          <div><span className="text-gray-500 dark:text-gray-400">Processed:</span> <span className="ml-1 text-gray-900 dark:text-white">{withdrawal.processedAt ? formatDate(withdrawal.processedAt) : '—'}</span></div>
                        </div>
                        {isAdmin && withdrawal.status === 'pending' && (
                          <div className="flex gap-2 mt-3">
                            <button
                              onClick={() => handleUpdateStatus(withdrawal.id, 'approved')}
                              disabled={processingId === withdrawal.id}
                              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-smooth text-sm font-medium disabled:opacity-50"
                            >
                              <Icon icon={processingId === withdrawal.id ? "svg-spinners:ring-resize" : "solar:check-circle-bold"} className="text-lg" />
                              Approve
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(withdrawal.id, 'rejected', 'Rejected by admin')}
                              disabled={processingId === withdrawal.id}
                              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-smooth text-sm font-medium disabled:opacity-50"
                            >
                              <Icon icon={processingId === withdrawal.id ? "svg-spinners:ring-resize" : "solar:close-circle-bold"} className="text-lg" />
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Pagination */}
                  {data.pagination?.totalPages > 1 && (
                    <div className="px-4 md:px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                      <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth"><span className="hidden sm:inline">Previous</span><span className="sm:hidden">Prev</span></button>
                      <span className="text-xs md:text-sm text-gray-500 dark:text-gray-400"><span className="hidden sm:inline">Page </span>{page} <span className="hidden sm:inline">of </span><span className="sm:hidden">/</span>{data.pagination.totalPages}</span>
                      <button onClick={() => setPage(p => p + 1)} disabled={!data.pagination.hasMore} className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth">Next</button>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-12 text-center">
                  <Icon icon="solar:wallet-money-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">No withdrawal requests found</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
        onConfirm={confirmDialog.onConfirm}
        title={confirmDialog.title}
        message={confirmDialog.message}
        type={confirmDialog.type}
        confirmText={confirmDialog.type === 'success' ? 'Approve' : 'Reject'}
        cancelText="Cancel"
        isLoading={!!processingId}
      />
    </DashboardLayout>
  )
}

