'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import LiveGlobeMonitor from '@/components/admin/LiveGlobeMonitor'
import LiveStatsTicker from '@/components/admin/LiveStatsTicker'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import { useTranslations } from '@/lib/useTranslations'
const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  }).then((res) => res.json())

export default function AdminDashboardPage() {
  const router = useRouter()
  const { token, isAdmin, setAffiliate } = useAffiliateStore()
  const [mounted, setMounted] = useState(false)
  const { t } = useTranslations('dashboard')
  const { t: tNav } = useTranslations('nav')

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  // Fetch current user data (staff)
  const { data: userData } = useSWR(
    token ? ['/api/staff/auth/me', token] : null,
    ([url, token]) => fetcher(url, token),
    {
      onSuccess: (data) => {
        if (data.success && data.staff) {
          // Update store with staff info
          setAffiliate({
            id: data.staff.id,
            name: data.staff.name,
            email: data.staff.email,
            role: 'admin',
            isAdmin: true
          } as any)
        }
      },
      onError: () => {
        router.push('/auth')
      }
    }
  )

  // Fetch admin stats
  const { data: statsData, isLoading } = useSWR(
    token ? ['/api/admin/stats', token] : null,
    ([url, token]) => fetcher(url, token),
    {
      refreshInterval: 30000 // Refresh every 30 seconds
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

  if (isLoading || !statsData?.stats) {
    return (
      <DashboardLayout>
        <div className="space-y-6 md:space-y-8">
          {/* Live Stats Ticker Skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="relative overflow-hidden rounded-xl border border-gray-200/50 bg-white/50 backdrop-blur-xl p-4 shadow-md animate-pulse"
                style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
                <div className="relative z-10 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/20 flex-shrink-0" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="h-3 bg-slate-200 rounded w-24" />
                    <div className="h-7 bg-slate-200 rounded w-16" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Globe Skeleton - Full width with countries on left */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="h-6 bg-gradient-to-r from-slate-200 to-slate-300 rounded w-48 animate-pulse" />
              <div className="h-4 bg-slate-200 rounded w-24 animate-pulse" />
            </div>
            <div className="flex flex-col lg:flex-row gap-6 items-center">
              {/* Countries Skeleton - Left */}
              <div className="w-full lg:w-80 flex-shrink-0 space-y-3">
                <div className="h-5 bg-slate-200 rounded w-48 mb-4 animate-pulse" />
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-16 bg-slate-200/50 rounded-xl animate-pulse" />
                ))}
              </div>
              {/* Globe Skeleton - Right */}
              <div className="flex-1 flex items-center justify-center py-8">
                <div className="w-80 h-80 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const stats = statsData.stats

  return (
    <DashboardLayout>
      <div className="space-y-6 md:space-y-8">
        {/* Live Stats Ticker */}
        <LiveStatsTicker />

        {/* Live Globe Monitor - Full width */}
        <LiveGlobeMonitor />

        {/* Quick Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <button
            onClick={() => router.push('/clients')}
            className="glass-card p-6 text-left hover:border-primary transition-smooth group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-smooth">
                <Icon icon="solar:users-group-rounded-bold-duotone" className="text-2xl text-primary" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">
                  {t('manageClients')}
                </p>
                <p className="text-sm text-slate-500">
                  {stats.newClientsThisMonth ?? 0} {t('newThisMonth')}
                </p>
              </div>
            </div>
          </button>

          <button
            onClick={() => router.push('/affiliates')}
            className="glass-card p-6 text-left hover:border-primary transition-smooth group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-smooth">
                <Icon icon="solar:shop-2-bold-duotone" className="text-2xl text-primary" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">
                  {t('viewAffiliates')}
                </p>
                <p className="text-sm text-slate-500">
                  {stats.totalAffiliates} total
                </p>
              </div>
            </div>
          </button>

          <button
            onClick={() => router.push('/transactions')}
            className="glass-card p-6 text-left hover:border-primary transition-smooth group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-smooth">
                <Icon icon="solar:bill-list-bold-duotone" className="text-2xl text-primary" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">
                  {tNav('transactions')}
                </p>
                <p className="text-sm text-slate-500">
                  {stats.transactionsThisMonth ?? 0} {t('transactionsThisMonth')}
                </p>
              </div>
            </div>
          </button>

          <button
            onClick={() => router.push('/payouts')}
            className="glass-card p-6 text-left hover:border-primary transition-smooth group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-smooth">
                <Icon icon="solar:wallet-money-bold-duotone" className="text-2xl text-primary" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">
                  {tNav('payouts')}
                </p>
                <p className="text-sm text-slate-500">
                  ${(stats.pendingPayouts ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} {t('pendingPayouts')}
                </p>
              </div>
            </div>
          </button>
        </div>
      </div>
    </DashboardLayout>
  )
}
