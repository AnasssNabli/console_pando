'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { Icon } from '@iconify/react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useAffiliateStore } from '@/store/affiliateStore'
import Select from '@/components/ui/Select'
import dynamicImport from 'next/dynamic'

const fetcher = (url: string, token: string) =>
  fetch(url, { headers: { Authorization: `Bearer ${token}` } }).then((res) => res.json())

const formatMoney = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value || 0)

const getMonthValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

const StakeholderOrgChart = dynamicImport(
  () => import('@/components/stakeholders/StakeholderOrgChart'),
  { ssr: false }
)

export default function StakeholdersPage() {
  const router = useRouter()
  const { token } = useAffiliateStore()
  const [mounted, setMounted] = useState(false)
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return getMonthValue(new Date(now.getFullYear(), now.getMonth(), 1))
  })
  const [isGenerating, setIsGenerating] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { data: viewerData, isLoading: isViewerLoading } = useSWR(
    token ? ['/api/staff/auth/me', token] : null,
    ([url, authToken]) => fetcher(url, authToken)
  )

  const isViewerResolved = Boolean(viewerData) && !isViewerLoading
  const viewer = viewerData?.success ? viewerData.staff : null
  const stakeholderPct = Number(viewer?.stakeholder_pct ?? viewer?.stakeholderPct ?? 0)
  const isOwner = viewer?.role === 'owner'
  const canViewStakeholders = Boolean(
    viewer &&
    (
      isOwner ||
      (viewer.is_stakeholder && stakeholderPct > 0)
    )
  )

  const { data, isLoading, mutate } = useSWR(
    token && canViewStakeholders ? [`/api/admin/stakeholders?month=${month}`, token] : null,
    ([url, authToken]) => fetcher(url, authToken)
  )

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    } else if (mounted && token && isViewerResolved && !viewer) {
      router.push('/auth')
    } else if (mounted && token && isViewerResolved && viewer && !canViewStakeholders) {
      router.push('/dashboard')
    }
  }, [token, router, mounted, isViewerResolved, viewer, canViewStakeholders])

  const monthTotals = useMemo(() => {
    if (!data?.monthTotals) return null
    return {
      totalPayments: data.monthTotals.totalPayments || 0,
      netProfit: data.monthTotals.totalNetBenefice || 0,
      totalCharges: data.monthTotals.totalCharges || 0,
      distributable: data.monthTotals.distributableTotal || 0
    }
  }, [data])

  const monthOptions = useMemo(() => {
    const now = new Date()
    const options = []
    for (let i = 0; i <= now.getMonth(); i += 1) {
      const date = new Date(now.getFullYear(), i, 1)
      const value = getMonthValue(date)
      const label = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      options.push({ value, label })
    }
    return options.reverse()
  }, [])

  const stakeholderNodes = useMemo(() => {
    if (!data?.rows?.length) return []
    const unique = new Map<string, any>()
    data.rows.forEach((row: any) => {
      if (!row.staff?.id) return
      if (!row.staff?.is_stakeholder) return
      if (!unique.has(row.staff.id)) {
        unique.set(row.staff.id, row)
      }
    })
    return Array.from(unique.values())
  }, [data])

  const handleGenerate = async () => {
    if (!token) return
    setIsGenerating(true)
    try {
      const response = await fetch('/api/admin/stakeholders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ month })
      })

      if (!response.ok) {
        const error = await response.json()
        alert(error.error || 'Failed to generate stakeholder shares')
        return
      }

      await mutate()
    } catch (error) {
      console.error('Error generating shares:', error)
      alert('Failed to generate stakeholder shares')
    } finally {
      setIsGenerating(false)
    }
  }

  if (!mounted || !token || isViewerLoading || !viewerData || !viewer || !canViewStakeholders) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate flex items-center gap-3">
              <Icon icon="solar:hand-money-bold-duotone" className="text-3xl text-primary" />
              Stakeholders
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Partner share history based on net benefice minus total charges
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            <div className="min-w-[220px]">
              <Select
                value={month}
                onChange={setMonth}
                options={monthOptions}
                placeholder="Select month"
              />
            </div>
            {isOwner && (
              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-smooth disabled:opacity-60"
              >
                {isGenerating ? 'Generating...' : 'Generate Month'}
              </button>
            )}
          </div>
        </div>

        <div className="glass-card p-6">
          <div className="flex flex-col items-center text-center gap-2 mb-6">
            <img
              src={process.env.NEXT_PUBLIC_LOGO_GIF_URL || '/images/logo.gif'}
              alt="Panddo"
              className="w-16 h-16 object-contain"
            />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Organizational view of partner distribution
            </p>
          </div>

          <StakeholderOrgChart
            distributable={monthTotals?.distributable || 0}
            stakeholders={stakeholderNodes}
            formatMoney={formatMoney}
          />
        </div>

        {monthTotals && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-card p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Total Payments</p>
              <p className="text-2xl font-bold text-primary">{formatMoney(monthTotals.totalPayments)}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Net Profit (Excluding fees)</p>
              <p className="text-2xl font-bold text-green-500">{formatMoney(monthTotals.netProfit)}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Total Charges</p>
              <p className="text-2xl font-bold text-red-500">{formatMoney(monthTotals.totalCharges)}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Distributable</p>
              <p className="text-2xl font-bold text-primary">{formatMoney(monthTotals.distributable)}</p>
            </div>
          </div>
        )}

        {isLoading && (
          <div className="glass-card p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">Loading stakeholder shares...</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

