'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import ChargeModal from '@/components/charges/ChargeModal'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { useTranslations } from '@/lib/useTranslations'
import Select from '@/components/ui/Select'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

const CATEGORIES = [
  { id: 'servers', label: 'Servers', icon: 'solar:server-bold-duotone', color: 'primary' },
  { id: 'ai_openai', label: 'AI Solution', icon: 'solar:cpu-bolt-bold-duotone', color: 'green' },
  { id: 'staff_payments', label: 'Staff Payments', icon: 'solar:users-group-rounded-bold-duotone', color: 'purple' },
  { id: 'tech_charges', label: 'Tech Charges', icon: 'solar:code-bold-duotone', color: 'orange' },
  { id: 'freelance', label: 'Freelance', icon: 'solar:user-check-bold-duotone', color: 'blue' },
  { id: 'advertising', label: 'Advertising', icon: 'solar:chart-bold-duotone', color: 'pink' },
  { id: 'office_rent', label: 'Office Rent', icon: 'solar:buildings-bold-duotone', color: 'amber' },
  { id: 'other', label: 'Other', icon: 'solar:widget-4-bold-duotone', color: 'gray' }
]

export default function ChargesPage() {
  const router = useRouter()
  const { token, isAdmin } = useAffiliateStore()
  const { t } = useTranslations('charges')
  const { t: tCommon } = useTranslations('common')
  const { t: tErrors } = useTranslations('errors')
  const [page, setPage] = useState(1)
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [dateRange, setDateRange] = useState('today')
  const [customDateRange, setCustomDateRange] = useState<{ start: string; end: string }>({ start: '', end: '' })
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingCharge, setEditingCharge] = useState<any>(null)
  const [mounted, setMounted] = useState(false)
  const [sortBy, setSortBy] = useState<string>('date')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [showExportModal, setShowExportModal] = useState(false)
  const [exportMonth, setExportMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  const [isExporting, setIsExporting] = useState(false)

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  // Build the URL with date range
  const getChargesUrl = () => {
    let url = `/api/admin/charges?page=${page}&limit=100&category=${categoryFilter}&sortBy=${sortBy}&sortOrder=${sortOrder}&range=${dateRange}`
    if (dateRange === 'custom' && customDateRange.start && customDateRange.end) {
      url += `&startDate=${customDateRange.start}&endDate=${customDateRange.end}`
    }
    return url
  }

  const { data, isLoading, mutate } = useSWR(
    token ? [getChargesUrl(), token] : null,
    ([url, token]) => fetcher(url, token)
  )

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('desc')
    }
    setPage(1)
  }

  const SortIcon = ({ field }: { field: string }) => (
    <Icon 
      icon={sortBy === field 
        ? (sortOrder === 'asc' ? 'solar:alt-arrow-up-bold' : 'solar:alt-arrow-down-bold')
        : 'solar:sort-vertical-bold'
      } 
      className={`text-sm ml-1 ${sortBy === field ? 'text-primary' : 'text-gray-400'}`}
    />
  )

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    }
  }, [token, router, mounted])

  // Show loading until mounted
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

  const handleSaveCharge = async () => {
    await mutate() // Refresh data
    setEditingCharge(null)
  }

  const handleEdit = (charge: any) => {
    setEditingCharge(charge)
    setShowModal(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this charge?')) return

    try {
      const response = await fetch(`/api/admin/charges/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      
      if (response.ok) {
        await mutate() // Refresh data
      }
    } catch (error) {
      console.error('Error deleting charge:', error)
    }
  }

  const handleAddNew = () => {
    setEditingCharge(null)
    setShowModal(true)
  }

  const handleExportPDF = async () => {
    setIsExporting(true)
    try {
      // Fetch charges for the selected month
      const [year, month] = exportMonth.split('-')
      const startDate = new Date(parseInt(year), parseInt(month) - 1, 1)
      const endDate = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59)
      
      const response = await fetch(
        `/api/admin/charges?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}&limit=1000`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      const monthData = await response.json()
      
      if (!monthData.charges || monthData.charges.length === 0) {
        alert('No charges found for this month')
        setIsExporting(false)
        return
      }

      const monthName = startDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      
      // Create PDF
      const doc = new jsPDF()
      
      // Header
      doc.setFillColor(26, 188, 156) // Primary color
      doc.rect(0, 0, 210, 40, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(24)
      doc.setFont('helvetica', 'bold')
      doc.text('PANDDO', 14, 20)
      doc.setFontSize(12)
      doc.setFont('helvetica', 'normal')
      doc.text(`Monthly Charges Report - ${monthName}`, 14, 32)
      
      // Reset text color
      doc.setTextColor(0, 0, 0)
      
      // Summary section
      let y = 55
      doc.setFontSize(14)
      doc.setFont('helvetica', 'bold')
      doc.text('Summary', 14, y)
      y += 10
      
      // Calculate totals by category
      const categoryTotals: Record<string, number> = {}
      let totalExpenses = 0
      let totalIncome = 0
      
      monthData.charges.forEach((charge: any) => {
        if (charge.type === 'income') {
          totalIncome += charge.amount
        } else {
          totalExpenses += charge.amount
          categoryTotals[charge.category] = (categoryTotals[charge.category] || 0) + charge.amount
        }
      })
      
      // Summary table
      doc.setFontSize(11)
      doc.setFont('helvetica', 'normal')
      
      const summaryData = [
        ['Total Expenses', `$${totalExpenses.toFixed(2)}`],
        ['Funds Received', `$${totalIncome.toFixed(2)}`],
        ['Net Balance', `$${(totalIncome - totalExpenses).toFixed(2)}`],
      ]
      
      autoTable(doc, {
        startY: y,
        head: [['Description', 'Amount']],
        body: summaryData,
        theme: 'grid',
        headStyles: { fillColor: [26, 188, 156], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 10, cellPadding: 4 },
        columnStyles: { 1: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      })
      
      y = (doc as any).lastAutoTable.finalY + 15
      
      // Breakdown by category
      doc.setFontSize(14)
      doc.setFont('helvetica', 'bold')
      doc.text('Breakdown by Category', 14, y)
      y += 10
      
      const categoryData = CATEGORIES.map(cat => [
        cat.label,
        `$${(categoryTotals[cat.id] || 0).toFixed(2)}`
      ]).filter(row => parseFloat(row[1].replace('$', '')) > 0)
      
      if (categoryData.length > 0) {
        autoTable(doc, {
          startY: y,
          head: [['Category', 'Amount']],
          body: categoryData,
          theme: 'grid',
          headStyles: { fillColor: [26, 188, 156], textColor: 255, fontStyle: 'bold' },
          styles: { fontSize: 10, cellPadding: 4 },
          columnStyles: { 1: { halign: 'right' } },
          margin: { left: 14, right: 14 },
        })
        
        y = (doc as any).lastAutoTable.finalY + 15
      }
      
      // Detailed transactions
      doc.setFontSize(14)
      doc.setFont('helvetica', 'bold')
      doc.text('Detailed Transactions', 14, y)
      y += 10
      
      const transactionData = monthData.charges.map((charge: any) => [
        new Date(charge.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        CATEGORIES.find(c => c.id === charge.category)?.label || charge.category,
        charge.description.length > 40 ? charge.description.substring(0, 40) + '...' : charge.description,
        `${charge.type === 'income' ? '+' : '-'}$${charge.amount.toFixed(2)}`
      ])
      
      autoTable(doc, {
        startY: y,
        head: [['Date', 'Category', 'Description', 'Amount']],
        body: transactionData,
        theme: 'grid',
        headStyles: { fillColor: [26, 188, 156], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 9, cellPadding: 3 },
        columnStyles: { 
          0: { cellWidth: 25 },
          1: { cellWidth: 30 },
          2: { cellWidth: 'auto' },
          3: { halign: 'right', cellWidth: 25 }
        },
        margin: { left: 14, right: 14 },
      })
      
      // Footer
      const pageCount = doc.getNumberOfPages()
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(8)
        doc.setTextColor(150, 150, 150)
        doc.text(
          `Generated on ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} | Page ${i} of ${pageCount}`,
          105,
          290,
          { align: 'center' }
        )
      }
      
      // Download
      doc.save(`Panddo-Charges-${monthName.replace(' ', '-')}.pdf`)
      setShowExportModal(false)
    } catch (error) {
      console.error('Error exporting PDF:', error)
      alert('Failed to export PDF')
    } finally {
      setIsExporting(false)
    }
  }

  // Generate month options for the last 12 months
  const getMonthOptions = () => {
    const options = []
    const now = new Date()
    for (let i = 0; i < 12; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      const label = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      options.push({ value, label })
    }
    return options
  }

  const getCategoryColor = (category: string) => {
    const cat = CATEGORIES.find(c => c.id === category)
    switch (cat?.color) {
      case 'primary': return 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary'
      case 'green': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'purple': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400'
      case 'orange': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400'
      case 'blue': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
      case 'pink': return 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400'
      case 'amber': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
      case 'gray': return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate flex items-center gap-3">
              <Icon icon="solar:wallet-money-bold-duotone" className="text-3xl text-primary" />
              {t('title')}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {t('subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Date Range Selector */}
            <div className="w-40 sm:w-48 lg:w-52">
              <Select
                value={dateRange}
                options={[
                  { value: 'today', label: 'Today' },
                  { value: 'yesterday', label: 'Yesterday' },
                  { value: 'thisWeek', label: 'This week' },
                  { value: 'lastWeek', label: 'Last week' },
                  { value: '7d', label: 'Last 7 days' },
                  { value: '30d', label: 'Last 30 days' },
                  { value: 'thisMonth', label: 'This month' },
                  { value: 'lastMonth', label: 'Last month' },
                  { value: '90d', label: 'Last 90 days' },
                  { value: 'thisYear', label: 'This year' },
                  { value: 'all', label: 'All time' },
                  { value: 'custom', label: 'Custom range' }
                ]}
                onChange={(value) => {
                  if (value === 'custom') {
                    setShowCustomModal(true)
                  } else {
                    setDateRange(value)
                    setPage(1)
                  }
                }}
                size="md"
              />
            </div>
            {dateRange === 'custom' && customDateRange.start && customDateRange.end && (
              <span className="text-xs text-gray-500 dark:text-gray-400 hidden sm:inline">
                {customDateRange.start} - {customDateRange.end}
              </span>
            )}
            <button
              onClick={() => setShowExportModal(true)}
              className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-smooth flex items-center gap-2"
            >
              <Icon icon="solar:document-bold-duotone" className="text-xl" />
              <span className="hidden sm:inline">{t('exportPdf')}</span>
            </button>
            {isAdmin && (
              <button
                onClick={handleAddNew}
                className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-smooth flex items-center gap-2"
              >
                <Icon icon="solar:add-circle-bold-duotone" className="text-xl" />
                {t('addCharge')}
              </button>
            )}
          </div>
        </div>

        {/* Charge Modal - Admin only */}
        {isAdmin && (
        <ChargeModal
          isOpen={showModal}
          onClose={() => {
            setShowModal(false)
            setEditingCharge(null)
          }}
          onSave={handleSaveCharge}
          charge={editingCharge}
          token={token}
        />
        )}

        {isLoading ? (
          <div className="space-y-6">
            {/* Summary Cards Skeleton - matches actual layout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
              {/* Net Balance skeleton - highlighted */}
              <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 shadow-md ring-1 ring-primary/50 animate-pulse"
                style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
                <div className="relative z-10 flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-r from-primary/40 to-primary/30 rounded-xl flex-shrink-0" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-20" />
                    <div className="h-7 bg-gray-300 dark:bg-gray-600 rounded w-28" />
                  </div>
                </div>
              </div>
              
              {/* Total Expenses skeleton */}
              <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 shadow-md animate-pulse"
                style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                <div className="absolute inset-0 bg-gradient-to-br from-red-500/20 to-red-500/10 opacity-50" />
                <div className="relative z-10 flex items-center gap-4">
                  <div className="w-12 h-12 bg-red-400/50 rounded-xl flex-shrink-0" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-24" />
                    <div className="h-7 bg-gray-300 dark:bg-gray-600 rounded w-24" />
                  </div>
                </div>
              </div>
              
              {/* Funds Received skeleton */}
              <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 shadow-md animate-pulse"
                style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                <div className="absolute inset-0 bg-gradient-to-br from-green-500/20 to-green-500/10 opacity-50" />
                <div className="relative z-10 flex items-center gap-4">
                  <div className="w-12 h-12 bg-green-400/50 rounded-xl flex-shrink-0" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-28" />
                    <div className="h-7 bg-gray-300 dark:bg-gray-600 rounded w-20" />
                  </div>
                </div>
              </div>
              
              {/* Last Month + Category skeletons */}
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                <div key={i} className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 shadow-md animate-pulse"
                  style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
                  <div className="relative z-10 flex items-center gap-4">
                    <div className="w-12 h-12 bg-primary/30 rounded-xl flex-shrink-0" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-20" />
                      <div className="h-7 bg-gray-300 dark:bg-gray-600 rounded w-16" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Filters Skeleton */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                <div key={i} className="h-10 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse flex-shrink-0" style={{ width: i === 1 ? '100px' : '80px' }} />
              ))}
            </div>

            {/* Table Skeleton */}
            <div className="glass-card overflow-hidden">
              {/* Desktop Table Skeleton */}
              <div className="hidden md:block">
                <div className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700 px-6 py-3">
                  <div className="grid grid-cols-5 gap-4">
                    <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-12 animate-pulse" />
                    <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-20 animate-pulse" />
                    <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-24 animate-pulse" />
                    <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-16 animate-pulse" />
                    <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-16 animate-pulse ml-auto" />
                  </div>
                </div>
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="px-6 py-4 grid grid-cols-5 gap-4 items-center">
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-24 animate-pulse" />
                      <div className="h-6 bg-primary/20 rounded-full w-20 animate-pulse" />
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-40 animate-pulse" />
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16 animate-pulse" />
                      <div className="flex gap-2 justify-end">
                        <div className="w-8 h-8 bg-primary/20 rounded-lg animate-pulse" />
                        <div className="w-8 h-8 bg-red-200 dark:bg-red-900/30 rounded-lg animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mobile Cards Skeleton */}
              <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-4 space-y-3 animate-pulse">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 space-y-2">
                        <div className="h-5 bg-gray-300 dark:bg-gray-600 rounded w-24" />
                        <div className="h-5 bg-primary/20 rounded-full w-20" />
                      </div>
                      <div className="h-6 bg-gray-300 dark:bg-gray-600 rounded w-20" />
                    </div>
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full" />
                    <div className="flex gap-2 pt-2">
                      <div className="h-9 flex-1 bg-primary/20 rounded-lg" />
                      <div className="w-9 h-9 bg-red-200 dark:bg-red-900/30 rounded-lg" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            {data?.summary && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                {/* Net Balance - Highlighted */}
                <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md ring-1 ring-primary/50 shadow-lg shadow-primary/20"
                  style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
                  <div className="relative z-10 flex items-center gap-4">
                    <div className={`p-3 rounded-xl shadow-md flex-shrink-0 ${data.summary.netBalance > 0 ? 'bg-red-500' : 'bg-green-500'}`}>
                      <Icon icon="solar:wallet-bold-duotone" className="text-2xl text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('netBalance')}</p>
                      <p className={`text-2xl font-bold ${data.summary.netBalance > 0 ? 'text-red-500' : 'text-green-500'}`}>
                        {data.summary.netBalance > 0 ? '-' : '+'}${formatCurrency(Math.abs(data.summary.netBalance))}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Total Expenses */}
                <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md"
                  style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                  <div className="absolute inset-0 bg-gradient-to-br from-red-500/20 to-red-500/10 opacity-50" />
                  <div className="relative z-10 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-red-500 shadow-md flex-shrink-0">
                      <Icon icon="solar:card-send-bold-duotone" className="text-2xl text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('totalExpenses')}</p>
                      <p className="text-2xl font-bold text-red-500">${formatCurrency(data.summary.totalCharges)}</p>
                    </div>
                  </div>
                </div>

                {/* Funds Received */}
                <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md"
                  style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                  <div className="absolute inset-0 bg-gradient-to-br from-green-500/20 to-green-500/10 opacity-50" />
                  <div className="relative z-10 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-green-500 shadow-md flex-shrink-0">
                      <Icon icon="solar:card-recive-bold-duotone" className="text-2xl text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('fundsReceived')}</p>
                      <p className="text-2xl font-bold text-green-500">${formatCurrency(data.summary.totalFunds || 0)}</p>
                    </div>
                  </div>
                </div>

                {/* Last Month Expenses */}
                <div className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md"
                  style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
                  <div className="relative z-10 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-primary shadow-md flex-shrink-0">
                      <Icon icon="solar:calendar-mark-bold-duotone" className="text-2xl text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('lastMonthExpenses')}</p>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">
                        ${formatCurrency(data.summary.lastMonthCharges || 0)}
                      </p>
                    </div>
                  </div>
                </div>

                {CATEGORIES.map((cat) => (
                  <div key={cat.id} className="relative overflow-hidden rounded-xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-4 transition-all duration-300 hover:shadow-xl hover:scale-[1.01] shadow-md"
                    style={{ backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }}>
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/10 opacity-50" />
                    <div className="relative z-10 flex items-center gap-4">
                      <div className="p-3 rounded-xl bg-primary shadow-md flex-shrink-0">
                        <Icon icon={cat.icon} className="text-2xl text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{cat.label}</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white">
                          ${formatCurrency(data.summary.byCategory[cat.id] || 0)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Filters */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              <button onClick={() => { setCategoryFilter('all'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${categoryFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>{t('allCategories')}</button>
              {CATEGORIES.map((cat) => (
                <button key={cat.id} onClick={() => { setCategoryFilter(cat.id); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${categoryFilter === cat.id ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>{cat.label}</button>
              ))}
            </div>

            <div className="glass-card overflow-hidden">
              {data?.charges?.length > 0 ? (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                        <tr>
                          <th 
                            onClick={() => handleSort('date')}
                            className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase cursor-pointer hover:text-primary transition-colors select-none"
                          >
                            <span className="flex items-center">Date <SortIcon field="date" /></span>
                          </th>
                          <th 
                            onClick={() => handleSort('category')}
                            className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase cursor-pointer hover:text-primary transition-colors select-none"
                          >
                            <span className="flex items-center">Category <SortIcon field="category" /></span>
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase max-w-[250px]">Description</th>
                          <th 
                            onClick={() => handleSort('amount')}
                            className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase cursor-pointer hover:text-primary transition-colors select-none"
                          >
                            <span className="flex items-center">Amount <SortIcon field="amount" /></span>
                          </th>
                          {isAdmin && <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {data.charges.map((charge: any) => (
                          <tr key={charge.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{formatDate(charge.date)}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getCategoryColor(charge.category)}`}>
                                {CATEGORIES.find(c => c.id === charge.category)?.label || charge.category}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-900 dark:text-white max-w-[250px]">
                              <div className="flex items-center gap-2">
                                <div className="truncate" title={charge.description}>
                                  {charge.description}
                                </div>
                                {charge.is_recurring && (
                                  <span 
                                    className="flex-shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                                    title="Recurring monthly charge"
                                  >
                                    <Icon icon="solar:refresh-circle-bold-duotone" className="text-sm mr-1" />
                                    Monthly
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold">
                              <span className={charge.type === 'income' ? 'text-green-500' : 'text-red-500'}>
                                {charge.type === 'income' ? '+' : '-'}${formatCurrency(charge.amount)}
                              </span>
                            </td>
                            {isAdmin && (
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => handleEdit(charge)}
                                  className="p-2 text-primary hover:bg-primary/10 dark:hover:bg-primary/20 rounded-lg transition-smooth"
                                  title="Edit"
                                >
                                  <Icon icon="solar:pen-bold" className="text-lg" />
                                </button>
                                <button
                                  onClick={() => handleDelete(charge.id)}
                                  className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-smooth"
                                  title="Delete"
                                >
                                  <Icon icon="solar:trash-bin-trash-bold" className="text-lg" />
                                </button>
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
                    {data.charges.map((charge: any) => (
                      <div key={charge.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-smooth">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">{formatDate(charge.date)}</p>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getCategoryColor(charge.category)}`}>
                              {CATEGORIES.find(c => c.id === charge.category)?.label || charge.category}
                            </span>
                          </div>
                          <p className={`text-lg font-bold ml-2 ${charge.type === 'income' ? 'text-green-500' : 'text-red-500'}`}>
                            {charge.type === 'income' ? '+' : '-'}${formatCurrency(charge.amount)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 mb-3">
                          <p className="text-sm text-gray-700 dark:text-gray-300">{charge.description}</p>
                          {charge.is_recurring && (
                            <span 
                              className="flex-shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                              title="Recurring monthly charge"
                            >
                              <Icon icon="solar:refresh-circle-bold-duotone" className="text-sm mr-1" />
                              Monthly
                            </span>
                          )}
                        </div>
                        {isAdmin && (
                        <div className="flex items-center gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                          <button
                            onClick={() => handleEdit(charge)}
                            className="flex-1 px-3 py-2 text-sm font-medium text-primary bg-primary/10 dark:bg-primary/20 rounded-lg hover:bg-primary/20 dark:hover:bg-primary/30 transition-smooth flex items-center justify-center gap-2"
                          >
                            <Icon icon="solar:pen-bold" />
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(charge.id)}
                            className="flex-1 px-3 py-2 text-sm font-medium text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 transition-smooth flex items-center justify-center gap-2"
                          >
                            <Icon icon="solar:trash-bin-trash-bold" />
                            Delete
                          </button>
                        </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Pagination */}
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
                  <Icon icon="solar:bill-list-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">{t('noCharges')}</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Export PDF Modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowExportModal(false)} />
          <div className="relative bg-gray-900 border border-primary/30 rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
                  <Icon icon="solar:document-bold-duotone" className="text-2xl text-white" />
                </div>
                <h3 className="text-xl font-bold text-white">{t('exportPdf')}</h3>
              </div>
              <button
                onClick={() => setShowExportModal(false)}
                className="w-8 h-8 rounded-full bg-gray-700 hover:bg-gray-600 flex items-center justify-center text-gray-400 hover:text-white transition-colors"
              >
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>

            {/* Month Selector */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-400 mb-2">
                {t('selectMonth')}
              </label>
              <select
                value={exportMonth}
                onChange={(e) => setExportMonth(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
              >
                {getMonthOptions().map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Info */}
            <div className="mb-6 p-4 rounded-xl bg-primary/10 border border-primary/20">
              <p className="text-sm text-gray-300">
                <Icon icon="solar:info-circle-bold" className="inline mr-2 text-primary" />
                This will generate a PDF report with all charges for the selected month, including summary totals and category breakdown.
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={() => setShowExportModal(false)}
                className="flex-1 px-4 py-3 rounded-xl bg-gray-700 hover:bg-gray-600 text-white font-medium transition-colors"
              >
                {tCommon('cancel')}
              </button>
              <button
                onClick={handleExportPDF}
                disabled={isExporting}
                className="flex-1 px-4 py-3 rounded-xl bg-primary hover:bg-primary/90 text-white font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:!cursor-not-allowed"
              >
                {isExporting ? (
                  <>
                    <Icon icon="solar:refresh-bold-duotone" className="text-xl animate-spin" />
                    {tCommon('loading')}
                  </>
                ) : (
                  <>
                    <Icon icon="solar:download-bold-duotone" className="text-xl" />
                    {tCommon('download')} PDF
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Date Range Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowCustomModal(false)} />
          <div className="relative bg-gray-900 border border-primary/30 rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
                  <Icon icon="solar:calendar-bold-duotone" className="text-2xl text-white" />
                </div>
                <h3 className="text-xl font-bold text-white">Custom Date Range</h3>
              </div>
              <button
                onClick={() => setShowCustomModal(false)}
                className="w-8 h-8 rounded-full bg-gray-700 hover:bg-gray-600 flex items-center justify-center text-gray-400 hover:text-white transition-colors"
              >
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">Start Date</label>
                <input
                  type="date"
                  value={customDateRange.start}
                  onChange={(e) => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">End Date</label>
                <input
                  type="date"
                  value={customDateRange.end}
                  onChange={(e) => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowCustomModal(false)}
                className="flex-1 px-4 py-3 rounded-xl bg-gray-700 hover:bg-gray-600 text-white font-medium transition-colors"
              >
                {tCommon('cancel')}
              </button>
              <button
                onClick={() => {
                  if (customDateRange.start && customDateRange.end) {
                    setDateRange('custom')
                    setShowCustomModal(false)
                    setPage(1)
                  }
                }}
                disabled={!customDateRange.start || !customDateRange.end}
                className="flex-1 px-4 py-3 rounded-xl bg-primary hover:bg-primary/90 text-white font-medium transition-colors disabled:opacity-50 disabled:!cursor-not-allowed"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}

