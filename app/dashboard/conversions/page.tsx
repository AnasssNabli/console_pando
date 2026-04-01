'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import { maskEmail } from '@/lib/emailMask'
import useSWR from 'swr'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

export default function ConversionsPage() {
  const router = useRouter()
  const { token } = useAffiliateStore()
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState<'all' | 'install' | 'active_plan'>('all')
  const [mounted, setMounted] = useState(false)

  const filterParam = filter !== 'all' ? `&type=${filter}` : ''
  const { data, isLoading } = useSWR(
    token ? [`/api/affiliate/conversions?page=${page}&limit=50${filterParam}`, token] : null,
    ([url, token]) => fetcher(url, token)
  )

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    }
  }, [mounted, token, router])

  if (!mounted || !token) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  return (
    <DashboardLayout>
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate">
            Conversions
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Track all installs and active plan subscriptions
          </p>
        </div>

        {/* Filter Buttons */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
          {(['all', 'install', 'active_plan'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${
                filter === type
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              {type === 'all' ? 'All' : type === 'install' ? 'Installs' : 'Active Plans'}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
          </div>
        ) : data?.conversions?.length > 0 ? (
          <>
            {/* Desktop: Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      User Email
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Plan
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Revenue
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Commission
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                      Source
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {data.conversions.map((conversion: any) => (
                    <tr key={conversion.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                        {new Date(conversion.timestamp).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-600 dark:text-gray-400">
                        {maskEmail(conversion.userEmail)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          conversion.type === 'install'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-primary/10 text-primary'
                        }`}>
                          {conversion.type === 'install' ? 'Install' : 'Active Plan'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        {conversion.planName || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        ${conversion.revenue.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-primary">
                        ${conversion.commission.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        {conversion.click?.utmSource || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile: Card View */}
            <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
              {data.conversions.map((conversion: any) => (
                <div key={conversion.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-smooth">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          conversion.type === 'install'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-primary/10 text-primary'
                        }`}>
                          {conversion.type === 'install' ? 'Install' : 'Active Plan'}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-gray-600 dark:text-gray-400 truncate">
                        {maskEmail(conversion.userEmail)}
                      </p>
                    </div>
                    <div className="text-right ml-3">
                      <p className="text-sm font-semibold text-primary">
                        +${conversion.commission.toFixed(2)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        ${conversion.revenue.toFixed(2)}
                      </p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-gray-500 dark:text-gray-400">Date:</span>
                      <span className="ml-1 text-gray-900 dark:text-white font-medium">
                        {new Date(conversion.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                    {conversion.planName && (
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Plan:</span>
                        <span className="ml-1 text-gray-900 dark:text-white font-medium truncate">
                          {conversion.planName}
                        </span>
                      </div>
                    )}
                    {conversion.click?.utmSource && (
                      <div className="col-span-2">
                        <span className="text-gray-500 dark:text-gray-400">Source:</span>
                        <span className="ml-1 text-gray-900 dark:text-white font-medium">
                          {conversion.click.utmSource}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {data.pagination && data.pagination.totalPages > 1 && (
              <div className="px-4 md:px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-smooth"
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
                  className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-smooth"
                >
                  Next
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="p-12 text-center">
            <Icon icon="solar:chart-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No conversions yet</p>
          </div>
        )}
      </div>
    </div>
    </DashboardLayout>
  )
}

