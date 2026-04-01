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

// Helper to check admin from token (owner and admin both have access)
const isAdminFromToken = (token: string | null): boolean => {
  if (!token) return false
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return false
    const payload = JSON.parse(atob(parts[1]))
    return !!payload.staffId && (payload.role === 'admin' || payload.role === 'owner')
  } catch {
    return false
  }
}

export default function LogsPage() {
  const router = useRouter()
  const { token } = useAffiliateStore()
  const { t } = useTranslations('logs')
  const { t: tCommon } = useTranslations('common')
  const [page, setPage] = useState(1)
  const [actionFilter, setActionFilter] = useState<string>('all')
  const [resourceFilter, setResourceFilter] = useState<string>('all')
  const [staffFilter, setStaffFilter] = useState<string>('all')
  const [expandedLog, setExpandedLog] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)

  // Compute isAdmin directly from token
  const isAdmin = isAdminFromToken(token)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { data, isLoading } = useSWR(
    token && isAdmin ? [`/api/admin/logs?page=${page}&limit=50&action=${actionFilter}&resource=${resourceFilter}&staffId=${staffFilter}`, token] : null,
    ([url, token]) => fetcher(url, token)
  )

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    } else if (mounted && token && !isAdmin) {
      router.push('/dashboard')
    }
  }, [token, isAdmin, router, mounted])

  if (!mounted || !token || !isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  const formatDate = (date: string) => {
    const d = new Date(date)
    return d.toLocaleString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'topup_tokens': return 'solar:wallet-bold-duotone'
      case 'cancel_subscription': return 'solar:close-circle-bold-duotone'
      case 'create_client': return 'solar:user-plus-bold-duotone'
      case 'update_client': return 'solar:pen-bold-duotone'
      case 'delete_client': return 'solar:trash-bin-minimalistic-bold-duotone'
      default: return 'solar:document-text-bold-duotone'
    }
  }

  const getActionColor = (action: string) => {
    if (action.includes('delete') || action.includes('cancel')) {
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
    }
    if (action.includes('create') || action.includes('topup')) {
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
    }
    if (action.includes('update')) {
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
    }
    return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
  }

  const formatActionName = (action: string) => {
    return action
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  const getRoleBadge = (role: string) => {
    if (role === 'owner') {
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400'
    }
    if (role === 'admin') {
      return 'bg-primary/10 text-primary'
    }
    return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
  }

  // Display "System" for admin@qunvert.com with owner role
  const getDisplayRole = (role: string, email: string) => {
    if (role === 'owner' && email === 'admin@qunvert.com') {
      return 'System'
    }
    return role
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate flex items-center gap-3">
            <Icon icon="solar:history-bold-duotone" className="text-3xl text-primary" />
            {t('title')}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {t('subtitle')}
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {/* Filters Skeleton - 3 rows */}
            <div className="space-y-3">
              {/* Actions Filter */}
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-10 w-32 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
                ))}
              </div>
              {/* Resources Filter */}
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 w-28 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
                ))}
              </div>
              {/* Staff Filter */}
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-10 w-36 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
                ))}
              </div>
            </div>

            {/* Table Skeleton */}
            <div className="glass-card overflow-hidden">
              {/* Desktop Table Skeleton */}
              <div className="hidden md:block">
                <div className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700 px-6 py-3">
                  <div className="flex gap-4">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div key={i} className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded flex-1 animate-pulse" />
                    ))}
                  </div>
                </div>
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="px-6 py-4 flex gap-4 items-center">
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                          <div className="h-6 bg-gradient-to-r from-primary/20 to-primary/10 rounded-full w-16 animate-pulse" />
                        </div>
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 bg-gradient-to-r from-primary/30 to-primary/20 rounded animate-pulse" />
                        <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-24 animate-pulse" />
                      </div>
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-20 animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-28 animate-pulse" />
                      <div className="w-10 h-10 bg-gradient-to-r from-primary/20 to-primary/10 rounded-lg animate-pulse" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Mobile Cards Skeleton */}
              <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 bg-gradient-to-r from-primary/30 to-primary/20 rounded animate-pulse" />
                        <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-28 animate-pulse" />
                      </div>
                      <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-20 animate-pulse" />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-12 animate-pulse" />
                        <div className="flex items-center gap-2">
                          <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-20 animate-pulse" />
                          <div className="h-6 bg-gradient-to-r from-primary/20 to-primary/10 rounded-full w-16 animate-pulse" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-16 animate-pulse" />
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-16 animate-pulse" />
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-8 animate-pulse" />
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-28 animate-pulse" />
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
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <button 
                  onClick={() => { setActionFilter('all'); setPage(1) }} 
                  className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap ${actionFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                >
                  All Actions
                </button>
                {data?.filters?.actions?.map((action: string) => (
                  <button 
                    key={action} 
                    onClick={() => { setActionFilter(action); setPage(1) }} 
                    className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap ${actionFilter === action ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                  >
                    {formatActionName(action)}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button 
                  onClick={() => { setResourceFilter('all'); setPage(1) }} 
                  className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap ${resourceFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                >
                  All Resources
                </button>
                {data?.filters?.resources?.map((resource: string) => (
                  <button 
                    key={resource} 
                    onClick={() => { setResourceFilter(resource); setPage(1) }} 
                    className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap capitalize ${resourceFilter === resource ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                  >
                    {resource}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button 
                  onClick={() => { setStaffFilter('all'); setPage(1) }} 
                  className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap ${staffFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                >
                  All Staff
                </button>
                {data?.filters?.staff?.map((member: any) => (
                  <button 
                    key={member.id} 
                    onClick={() => { setStaffFilter(member.id); setPage(1) }} 
                    className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap ${staffFilter === member.id ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                  >
                    {member.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="glass-card overflow-hidden">
              {data?.logs?.length > 0 ? (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Timestamp</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Staff Member</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Action</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Resource</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">IP Address</th>
                          <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {data.logs.map((log: any) => (
                          <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
<td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                                              {formatDate(log.created_at)}
                                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex flex-col">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-gray-900 dark:text-white">{log.staff_name}</span>
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getRoleBadge(log.staff?.role)}`}>
                                    {getDisplayRole(log.staff?.role, log.staff_email)}
                                  </span>
                                </div>
                                <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">{log.staff_email}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <Icon icon={getActionIcon(log.action)} className="text-lg text-primary" />
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getActionColor(log.action)}`}>
                                  {formatActionName(log.action)}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white capitalize">
                              {log.resource}
                            </td>
<td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 font-mono">
                                              {log.ip_address || '—'}
                                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              {log.details && (
                                <button
                                  onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
                                  className="inline-flex items-center justify-center p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-smooth"
                                >
                                  <Icon icon={expandedLog === log.id ? "solar:eye-closed-bold" : "solar:eye-bold"} className="text-lg" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                        {data.logs.map((log: any) => expandedLog === log.id && log.details && (
                          <tr key={`${log.id}-details`} className="bg-gray-50 dark:bg-gray-800/30">
                            <td colSpan={6} className="px-6 py-4">
                              <div className="text-sm">
                                <p className="font-semibold text-gray-900 dark:text-white mb-2">Action Details:</p>
                                <pre className="text-xs text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-900 p-3 rounded-lg overflow-x-auto">
                                  {JSON.stringify(log.details, null, 2)}
                                </pre>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                    {data.logs.map((log: any) => (
                      <div key={log.id} className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <Icon icon={getActionIcon(log.action)} className="text-xl text-primary" />
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getActionColor(log.action)}`}>
                              {formatActionName(log.action)}
                            </span>
                          </div>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {formatDate(log.created_at)}
                          </span>
                        </div>

                        <div className="space-y-2 mb-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500 dark:text-gray-400">Staff:</span>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-gray-900 dark:text-white">{log.staff_name}</span>
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getRoleBadge(log.staff?.role)}`}>
                                {getDisplayRole(log.staff?.role, log.staff_email)}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500 dark:text-gray-400">Resource:</span>
                            <span className="text-xs font-medium text-gray-900 dark:text-white capitalize">{log.resource}</span>
                          </div>
                          {log.ip_address && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-gray-500 dark:text-gray-400">IP:</span>
                              <span className="text-xs font-mono text-gray-900 dark:text-white">{log.ip_address}</span>
                            </div>
                          )}
                        </div>

                        {log.details && (
                          <button
                            onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-smooth text-sm font-medium"
                          >
                            <Icon icon={expandedLog === log.id ? "solar:eye-closed-bold" : "solar:eye-bold"} className="text-lg" />
                            {expandedLog === log.id ? 'Hide Details' : 'View Details'}
                          </button>
                        )}

                        {expandedLog === log.id && log.details && (
                          <div className="mt-3 text-sm">
                            <p className="font-semibold text-gray-900 dark:text-white mb-2 text-xs">Action Details:</p>
                            <pre className="text-xs text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-900 p-3 rounded-lg overflow-x-auto">
                              {JSON.stringify(log.details, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Pagination */}
                  {data.pagination?.totalPages > 1 && (
                    <div className="px-4 md:px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                      <button 
                        onClick={() => setPage(p => Math.max(1, p - 1))} 
                        disabled={page === 1} 
                        className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth"
                      >
                        <span className="hidden sm:inline">Previous</span>
                        <span className="sm:hidden">Prev</span>
                      </button>
                      <span className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
                        <span className="hidden sm:inline">Page </span>{page} <span className="hidden sm:inline">of </span><span className="sm:hidden">/</span>{data.pagination.totalPages}
                      </span>
                      <button 
                        onClick={() => setPage(p => p + 1)} 
                        disabled={!data.pagination.hasMore} 
                        className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-12 text-center">
                  <Icon icon="solar:document-text-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">No activity logs found</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}

