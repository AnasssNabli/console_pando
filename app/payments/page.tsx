'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect, useCallback, Fragment } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import Select from '@/components/ui/Select'
import PaymentDetailModal from '@/components/payments/PaymentDetailModal'
import ManualPaymentModal from '@/components/payments/ManualPaymentModal'
import Image from 'next/image'
import { Dialog, Transition } from '@headlessui/react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
} from 'chart.js'
import { Line } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip)

interface Payment {
  id: string
  customer_name: string | null
  customer_email: string | null
  customer_country: string | null
  customer_country_code: string | null
  customer_whatsapp: string | null
  amount: number
  amount_usd: number
  fee: number
  fee_usd: number
  net_amount: number
  net_amount_usd: number
  currency: string
  payment_method: string
  payment_type: string | null
  card_brand: string | null
  card_last4: string | null
  card_country: string | null
  status: string
  type: string
  description: string | null
  organization_id: number | null
  client_id: string | null
  external_id: string | null
  metadata: any
  created_at: string
}

interface Stats {
  totalCount: number
  totalGross: number
  totalFees: number
  totalNet: number
  byStatus: Record<string, { count: number; amount: number; netAmount: number }>
  byPaymentMethod: Record<string, { count: number; amount: number; netAmount: number; revenue: number }>
  totalRevenue: number
  netProfit?: number
  totalSucceededCount?: number
  totalRefunded?: number
}

interface Pagination {
  page: number
  limit: number
  totalCount: number
  totalPages: number
  hasMore: boolean
  showing: { from: number; to: number }
}

interface ChartData {
  labels: string[]
  data: number[]
  groupBy: 'hour' | 'day' | 'week'
  total: number
}

interface FailureByCountry {
  country: string
  country_code: string | null
  total: number
  failed: number
  succeeded: number
  income: number
  failureRate: number
}

interface ManualTransaction {
  id: number
  subscriptionId: number
  type: string
  amount: number
  currency: string
  status: string
  description: string
  paymentMethodType: string
  notes: string
  metadata: {
    manualTransactionId?: string
    paymentMethod?: string
    planName?: string
    planDetails?: {
      planType?: string
      billingCycle?: string
    }
    submittedAt?: string
  }
  createdAt: string
  updatedAt: string
  subscription?: {
    id: number
    organizationId: number
    status: string
    organization?: {
      id: number
      name: string
      aiTokens: number
    }
  }
}

const PAYMENT_METHOD_ICONS: Record<string, { icon?: string; image?: string; label: string; className?: string }> = {
  stripe: { icon: 'fa-brands:stripe-s', label: 'Stripe', className: 'text-[#635bff]' },
  redotpay: { image: '/images/Payment_methods/RedotPay.png', label: 'RedotPay' },
  binance: { image: '/images/Payment_methods/Binance.png', label: 'Binance' },
  cih_bank: { image: '/images/Payment_methods/CIH.png', label: 'CIH Bank' },
  paypal: { icon: 'fa-brands:paypal', label: 'PayPal', className: 'text-[#003087]' },
}

const CARD_BRAND_ICONS: Record<string, string> = {
  visa: 'logos:visa',
  mastercard: 'logos:mastercard',
  amex: 'logos:amex',
  discover: 'logos:discover',
  jcb: 'logos:jcb',
  diners: 'logos:dinersclub',
  unionpay: 'logos:unionpay',
}

const STATUS_COLORS: Record<string, string> = {
  succeeded: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  failed: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  refunded: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  disputed: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
}

const TYPE_COLORS: Record<string, { bg: string; icon: string }> = {
  token_topup: { bg: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400', icon: 'solar:stars-bold-duotone' },
  subscription: { bg: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400', icon: 'solar:calendar-bold-duotone' },
  refund: { bg: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400', icon: 'solar:refresh-bold-duotone' },
}

// Helper to determine display type
const getDisplayType = (payment: Payment): string | null => {
  // Check metadata for token_topup
  if (payment.metadata?.type === 'token_topup' || payment.type === 'token_topup') {
    return 'token_topup'
  }
  // Refunds stay as refund
  if (payment.type === 'refund') {
    return 'refund'
  }
  // All charges show as subscription
  return 'subscription'
}

// WhatsApp Options Modal Component
function WhatsAppOptionsModal({ 
  isOpen, 
  onClose, 
  phoneNumber,
  onContact
}: { 
  isOpen: boolean
  onClose: () => void
  phoneNumber: string
  onContact?: (method: 'mobile' | 'web') => void
}) {
  const cleanNumber = phoneNumber.replace(/[^0-9]/g, '')

  const handleClick = (method: 'mobile' | 'web') => {
    onContact?.(method)
    onClose()
  }
  
  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-sm transform overflow-hidden rounded-2xl bg-gray-900 border border-gray-800 shadow-2xl transition-all">
                <div className="flex items-center justify-between p-4 border-b border-gray-800">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-500/20 rounded-lg">
                      <Icon icon="logos:whatsapp-icon" className="text-2xl" />
                    </div>
                    <Dialog.Title className="text-lg font-semibold text-white">
                      Choose WhatsApp Option
                    </Dialog.Title>
                  </div>
                  <button
                    onClick={onClose}
                    className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full transition-colors"
                  >
                    <Icon icon="solar:close-circle-bold" className="text-xl" />
                  </button>
                </div>

                <div className="p-4">
                  <p className="text-gray-400 text-sm mb-2">Choose how to open WhatsApp for</p>
                  <p className="text-white font-semibold mb-6">+{cleanNumber}</p>

                  <div className="space-y-3">
                    {/* Mobile App Option */}
                    <a
                      href={`https://wa.me/${cleanNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleClick('mobile')}
                      className="flex items-center justify-between p-4 bg-green-500/10 border border-green-500/30 rounded-xl hover:bg-green-500/20 transition-all group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-green-500 rounded-lg">
                          <Icon icon="solar:smartphone-bold" className="text-xl text-white" />
                        </div>
                        <div>
                          <p className="font-medium text-white">Mobile App</p>
                          <p className="text-sm text-gray-400">wa.me/{cleanNumber}</p>
                        </div>
                      </div>
                      <Icon icon="solar:arrow-right-linear" className="text-xl text-green-400 group-hover:translate-x-1 transition-transform" />
                    </a>

                    {/* WhatsApp Web Option */}
                    <a
                      href={`https://web.whatsapp.com/send?phone=${cleanNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleClick('web')}
                      className="flex items-center justify-between p-4 bg-gray-800 border border-gray-700 rounded-xl hover:bg-gray-700 transition-all group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-gray-600 rounded-lg">
                          <Icon icon="solar:monitor-bold" className="text-xl text-white" />
                        </div>
                        <div>
                          <p className="font-medium text-white">WhatsApp Web</p>
                          <p className="text-sm text-gray-400">web.whatsapp.com</p>
                        </div>
                      </div>
                      <Icon icon="solar:arrow-right-linear" className="text-xl text-gray-400 group-hover:translate-x-1 transition-transform" />
                    </a>
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}

export default function PaymentsPage() {
  const router = useRouter()
  const { token } = useAffiliateStore()
  
  const [payments, setPayments] = useState<Payment[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const [filters, setFilters] = useState<{ statuses: string[]; paymentMethods: string[]; types: string[] } | null>(null)
  
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  
  // Filters
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [countryFilter, setCountryFilter] = useState<string>('all')
  const [dateRange, setDateRange] = useState<string>('today')
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  
  // Modal state
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  
  // View mode: 'all' = normal payments, 'pending' = manual pending approvals
  const [viewMode, setViewMode] = useState<'all' | 'pending'>('all')
  
  // Pending manual payments state
  const [pendingPayments, setPendingPayments] = useState<ManualTransaction[]>([])
  const [pendingLoading, setPendingLoading] = useState(false)
  const [pendingPagination, setPendingPagination] = useState<{ page: number; total: number; totalPages: number } | null>(null)
  const [pendingPage, setPendingPage] = useState(1)
  const [pendingMethodFilter, setPendingMethodFilter] = useState<string>('all')
  const [selectedManualPayment, setSelectedManualPayment] = useState<ManualTransaction | null>(null)
  const [isManualModalOpen, setIsManualModalOpen] = useState(false)
  const [manualModalAction, setManualModalAction] = useState<'review' | 'approve' | 'reject'>('review')
  const [pendingCount, setPendingCount] = useState(0)

  // WhatsApp modal state
  const [whatsappModalOpen, setWhatsappModalOpen] = useState(false)
  const [selectedWhatsapp, setSelectedWhatsapp] = useState<string | null>(null)
  const [selectedPaymentForWhatsApp, setSelectedPaymentForWhatsApp] = useState<Payment | null>(null)
  const [contactedClients, setContactedClients] = useState<Record<string, { staffName: string; contactedAt: string }>>({})

  // Fetch contacted clients on mount
  useEffect(() => {
    if (token) {
      fetch('/api/admin/clients/whatsapp-contact', {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          if (data.success && data.contactedClients) {
            setContactedClients(data.contactedClients)
          }
        })
        .catch(err => console.error('Failed to fetch contacted clients', err))
    }
  }, [token])

  // Get resource ID for a payment (client_id or whatsapp-based fallback)
  const getPaymentResourceId = (payment: Payment): string | null => {
    if (payment.client_id) return payment.client_id
    if (payment.customer_whatsapp) return `whatsapp:${payment.customer_whatsapp.replace(/[^0-9]/g, '')}`
    return null
  }

  // Log WhatsApp contact
  const logWhatsAppContact = async (payment: Payment, method: 'mobile' | 'web') => {
    if (!payment.customer_whatsapp) return
    
    try {
      const response = await fetch('/api/admin/clients/whatsapp-contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          clientId: payment.client_id || null,
          contactMethod: method,
          customerEmail: payment.customer_email,
          customerName: payment.customer_name,
          customerWhatsapp: payment.customer_whatsapp
        })
      })
      
      const data = await response.json()
      
      if (response.ok && data.resourceId) {
        setContactedClients(prev => ({
          ...prev,
          [data.resourceId]: {
            staffName: 'You',
            contactedAt: new Date().toISOString()
          }
        }))
      }
    } catch (error) {
      console.error('Failed to log WhatsApp contact:', error)
    }
  }
  
  // Chart state
  const [chartData, setChartData] = useState<ChartData | null>(null)
  const [chartLoading, setChartLoading] = useState(false)
  
  // Sidebar toggle state (hidden by default on small screens)
  const [showSidebar, setShowSidebar] = useState(false)
  
  // Failure by country state
  const [failureByCountry, setFailureByCountry] = useState<FailureByCountry[]>([])
  const [failureLoading, setFailureLoading] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Load payments
  useEffect(() => {
    const loadPayments = async () => {
      if (!token) return
      
      try {
        setIsLoading(true)
        setError(null)

        const params = new URLSearchParams({
          page: page.toString(),
          limit: '20',
          range: dateRange,
        })

        if (statusFilter !== 'all') params.append('status', statusFilter)
        if (paymentMethodFilter !== 'all') params.append('payment_method', paymentMethodFilter)
        if (typeFilter !== 'all') params.append('type', typeFilter)
        if (countryFilter !== 'all') params.append('country', countryFilter)
        if (debouncedSearch) params.append('search', debouncedSearch)

        const response = await fetch(`/api/admin/payments?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (!response.ok) {
          throw new Error('Failed to load payments')
        }

        const data = await response.json()
        
        if (data.success) {
          setPayments(data.payments)
          setStats(data.stats)
          setPagination(data.pagination)
          setFilters(data.filters)
        } else {
          throw new Error(data.error || 'Failed to load payments')
        }
      } catch (err: any) {
        console.error('Error loading payments:', err)
        setError(err.message)
      } finally {
        setIsLoading(false)
      }
    }

    if (token) loadPayments()
  }, [token, page, statusFilter, paymentMethodFilter, typeFilter, countryFilter, dateRange, debouncedSearch])

  // Load chart data
  const loadChartData = useCallback(async () => {
    if (!token) return
    setChartLoading(true)
    try {
      const response = await fetch(`/api/admin/payments/chart?range=${dateRange}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (data.success) {
        setChartData(data.chart)
      }
    } catch (err) {
      console.error('Error loading chart:', err)
    } finally {
      setChartLoading(false)
    }
  }, [token, dateRange])

  useEffect(() => {
    if (token) loadChartData()
  }, [token, dateRange, loadChartData])

  // Load failure by country data
  const loadFailureData = useCallback(async () => {
    if (!token) return
    setFailureLoading(true)
    try {
      const response = await fetch(`/api/admin/payments/failure-by-country?range=${dateRange}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (data.success) {
        setFailureByCountry(data.data)
      }
    } catch (err) {
      console.error('Error loading failure data:', err)
    } finally {
      setFailureLoading(false)
    }
  }, [token, dateRange])

  useEffect(() => {
    if (token) loadFailureData()
  }, [token, dateRange, loadFailureData])

  // Load pending manual payments
  const loadPendingPayments = useCallback(async () => {
    if (!token) return
    setPendingLoading(true)
    try {
      const params = new URLSearchParams({
        page: pendingPage.toString(),
        limit: '20',
      })
      if (pendingMethodFilter !== 'all') params.set('paymentMethod', pendingMethodFilter)

      const response = await fetch(`/api/admin/manual-payments/pending?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (data.success && data.data) {
        setPendingPayments(data.data.transactions || [])
        setPendingPagination(data.data.pagination ? {
          page: data.data.pagination.page,
          total: data.data.pagination.total,
          totalPages: data.data.pagination.totalPages,
        } : null)
        setPendingCount(data.data.pagination?.total || 0)
      } else {
        setPendingPayments([])
        setPendingPagination(null)
        setPendingCount(0)
      }
    } catch (err) {
      console.error('Error loading pending payments:', err)
      setPendingPayments([])
      setPendingPagination(null)
      setPendingCount(0)
    } finally {
      setPendingLoading(false)
    }
  }, [token, pendingPage, pendingMethodFilter])

  useEffect(() => {
    if (token && viewMode === 'pending') loadPendingPayments()
  }, [token, viewMode, loadPendingPayments])

  // Also fetch the pending count on initial load (for badge)
  useEffect(() => {
    if (!token) return
    fetch('/api/admin/manual-payments/pending?limit=1', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data?.pagination) {
          setPendingCount(data.data.pagination.total)
        }
      })
      .catch(() => {})
  }, [token])

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    }
  }, [token, router, mounted])

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const formatCurrency = (amount: number) => {
    return amount.toFixed(2)
  }

  const renderPaymentMethodIcon = (method: string) => {
    const config = PAYMENT_METHOD_ICONS[method]
    if (!config) {
      return <Icon icon="solar:wallet-bold-duotone" className="text-xl text-gray-500" />
    }
    
    if (config.image) {
      return (
        <Image
          src={config.image}
          alt={config.label}
          width={24}
          height={24}
          className="object-contain"
        />
      )
    }
    
    if (config.icon) {
      return <Icon icon={config.icon} className={`text-xl ${config.className || ''}`} />
    }
    
    return <Icon icon="solar:wallet-bold-duotone" className="text-lg text-gray-500" />
  }

  const renderCardBrand = (brand: string | null, last4: string | null) => {
    if (!brand && !last4) return null
    
    const icon = brand ? CARD_BRAND_ICONS[brand.toLowerCase()] : null
    
    return (
      <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        {icon && <Icon icon={icon} className="text-base" />}
        {last4 && <span className="font-mono">****{last4}</span>}
      </div>
    )
  }

  const renderCountryFlag = (code: string | null) => {
    if (!code) return <Icon icon="solar:earth-bold-duotone" className="text-base text-gray-400" />
    return <Icon icon={`circle-flags:${code.toLowerCase()}`} className="text-base" />
  }

  const handleRowClick = (payment: Payment) => {
    setSelectedPayment(payment)
    setIsModalOpen(true)
  }

  const openManualPaymentModal = (
    transaction: ManualTransaction,
    action: 'review' | 'approve' | 'reject' = 'review'
  ) => {
    setSelectedManualPayment(transaction)
    setManualModalAction(action)
    setIsManualModalOpen(true)
  }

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
        {/* ===== MANUAL PAYMENTS VIEW ===== */}
        {viewMode === 'pending' && (
          <>
            <div className="overflow-x-auto pb-1">
              <div className="flex items-center gap-2 min-w-max flex-nowrap">
                <div className="flex gap-1">
                  <button
                    onClick={() => setViewMode('all')}
                    className="px-3 py-2 rounded-lg text-xs font-medium transition-colors bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                  >
                    All Payments
                  </button>
                  <button
                    onClick={() => setViewMode('pending')}
                    className="px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 bg-primary text-white"
                  >
                    Manual Payments
                    {pendingCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] rounded-full bg-white/20 text-white">
                        {pendingCount}
                      </span>
                    )}
                  </button>
                </div>

                <div className="w-44">
                  <Select
                    value={pendingMethodFilter}
                    options={[
                      { value: 'all', label: 'All Methods' },
                      { value: 'redotpay', label: 'RedotPay', icon: <Image src="/images/Payment_methods/RedotPay.png" alt="RedotPay" width={18} height={18} className="object-contain" /> },
                      { value: 'bank_transfer', label: 'Bank Transfer', icon: <Icon icon="solar:bank-bold-duotone" className="text-blue-500" /> },
                    ]}
                    onChange={(value) => {
                      setPendingMethodFilter(value)
                      setPendingPage(1)
                    }}
                    size="md"
                  />
                </div>
              </div>
            </div>

            {pendingLoading ? (
              <div className="glass-card p-8">
                <div className="flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
              </div>
            ) : pendingPayments.length > 0 ? (
              <div className="glass-card overflow-hidden">
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Organization</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Amount</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Method</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Plan</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Transaction ID</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Submitted</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {pendingPayments.map((tx) => {
                        const method = tx.paymentMethodType || tx.metadata?.paymentMethod
                        const planType = tx.metadata?.planDetails?.planType || tx.metadata?.planName || '—'
                        return (
                          <tr
                            key={tx.id}
                            className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors"
                          >
                            <td className="px-4 py-3">
                              <div className="font-medium text-gray-900 dark:text-white text-sm">
                                {tx.subscription?.organization?.name || 'Unknown'}
                              </div>
                              <div className="text-xs text-gray-500">Org #{tx.subscription?.organizationId}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-sm font-semibold text-gray-900 dark:text-white">
                                ${tx.amount.toFixed(2)}
                              </div>
                              <div className="text-xs text-gray-500 uppercase">{tx.currency}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {method === 'redotpay' ? (
                                  <Image src="/images/Payment_methods/RedotPay.png" alt="RedotPay" width={20} height={20} className="object-contain" />
                                ) : (
                                  <Icon icon="solar:bank-bold-duotone" className="text-lg text-blue-500" />
                                )}
                                <span className="text-sm text-gray-700 dark:text-gray-300 capitalize">
                                  {method === 'bank_transfer' ? 'Bank' : method || '—'}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                                planType === 'advanced' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                                : planType === 'professional' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                : planType === 'enterprise' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                : planType === 'starter' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                                : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                              }`}>
                                {planType}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {tx.metadata?.manualTransactionId ? (
                                <span className="font-mono text-xs text-gray-600 dark:text-gray-400 max-w-[140px] truncate block">
                                  {tx.metadata.manualTransactionId}
                                </span>
                              ) : (
                                <span className="text-xs text-gray-400">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="text-sm text-gray-700 dark:text-gray-300">
                                {new Date(tx.metadata?.submittedAt || tx.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => openManualPaymentModal(tx, 'review')}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                                  title="Review"
                                >
                                  <Icon icon="solar:eye-bold-duotone" className="text-base" />
                                </button>
                                <button
                                  onClick={() => openManualPaymentModal(tx, 'approve')}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/40 transition-colors"
                                  title="Accept"
                                >
                                  <Icon icon="solar:check-circle-bold-duotone" className="text-base" />
                                </button>
                                <button
                                  onClick={() => openManualPaymentModal(tx, 'reject')}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/40 transition-colors"
                                  title="Reject"
                                >
                                  <Icon icon="solar:close-circle-bold-duotone" className="text-base" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                  {pendingPayments.map((tx) => {
                    const method = tx.paymentMethodType || tx.metadata?.paymentMethod
                    const planType = tx.metadata?.planDetails?.planType || tx.metadata?.planName || '—'
                    return (
                      <div
                        key={tx.id}
                        onClick={() => openManualPaymentModal(tx, 'review')}
                        className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 cursor-pointer"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="font-medium text-gray-900 dark:text-white text-sm">
                              {tx.subscription?.organization?.name || 'Unknown'}
                            </div>
                            <div className="text-xs text-gray-500">
                              {new Date(tx.metadata?.submittedAt || tx.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-bold text-gray-900 dark:text-white">${tx.amount.toFixed(2)}</div>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium capitalize ${
                              planType === 'advanced' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                              : planType === 'professional' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                              : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                            }`}>
                              {planType}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {method === 'redotpay' ? (
                            <Image src="/images/Payment_methods/RedotPay.png" alt="RedotPay" width={16} height={16} className="object-contain" />
                          ) : (
                            <Icon icon="solar:bank-bold-duotone" className="text-sm text-blue-500" />
                          )}
                          <span className="text-xs text-gray-500 capitalize">{method || '—'}</span>
                          {tx.metadata?.manualTransactionId && (
                            <span className="text-xs text-gray-400 font-mono truncate max-w-[120px]">
                              {tx.metadata.manualTransactionId}
                            </span>
                          )}
                        </div>
                        <div className="mt-3 flex items-center justify-end gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              openManualPaymentModal(tx, 'review')
                            }}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                            title="Review"
                          >
                            <Icon icon="solar:eye-bold-duotone" className="text-base" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              openManualPaymentModal(tx, 'approve')
                            }}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400"
                            title="Accept"
                          >
                            <Icon icon="solar:check-circle-bold-duotone" className="text-base" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              openManualPaymentModal(tx, 'reject')
                            }}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400"
                            title="Reject"
                          >
                            <Icon icon="solar:close-circle-bold-duotone" className="text-base" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Pagination */}
                {pendingPagination && pendingPagination.totalPages > 1 && (
                  <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                      {pendingPagination.total} pending payment{pendingPagination.total !== 1 ? 's' : ''}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setPendingPage((p) => Math.max(1, p - 1))}
                        disabled={pendingPage === 1}
                        className="px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => setPendingPage((p) => p + 1)}
                        disabled={pendingPage >= pendingPagination.totalPages}
                        className="px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="glass-card p-12 text-center">
                <Icon icon="solar:check-circle-bold-duotone" className="text-6xl text-green-400 mx-auto mb-4" />
                <p className="text-lg font-medium text-gray-900 dark:text-white mb-1">All clear!</p>
                <p className="text-gray-500 dark:text-gray-400">No pending manual payments to review</p>
              </div>
            )}
          </>
        )}

        {/* ===== ALL PAYMENTS VIEW ===== */}
        {viewMode === 'all' && (
        <>
        {/* Stats Cards - Fixed Payment Methods */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {/* Stripe Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#635bff]/10 to-[#635bff]/5 border border-[#635bff]/20 p-4 group hover:border-[#635bff]/40 transition-all">
              <div className="absolute top-0 right-0 w-20 h-20 bg-[#635bff]/5 rounded-full -mr-8 -mt-8" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2.5 rounded-xl bg-[#635bff]/10 group-hover:bg-[#635bff]/20 transition-colors">
                    <Icon icon="fa-brands:stripe-s" className="text-xl text-[#635bff]" />
                  </div>
                  <span className="text-sm font-medium text-[#635bff]">Stripe</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {(stats.byPaymentMethod.stripe?.succeededCount || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">succeeded</p>
                  </div>
                  <p className="text-sm font-semibold text-[#635bff]">
                    ${formatCurrency(stats.byPaymentMethod.stripe?.revenue || 0)}
                  </p>
                </div>
              </div>
            </div>

            {/* RedotPay Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-500/10 to-red-500/5 border border-red-500/20 p-4 group hover:border-red-500/40 transition-all">
              <div className="absolute top-0 right-0 w-20 h-20 bg-red-500/5 rounded-full -mr-8 -mt-8" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-xl bg-red-500/10 group-hover:bg-red-500/20 transition-colors">
                    <Image src="/images/Payment_methods/RedotPay.png" alt="RedotPay" width={24} height={24} className="object-contain" />
                  </div>
                  <span className="text-sm font-medium text-red-500">RedotPay</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {(stats.byPaymentMethod.redotpay?.succeededCount || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">succeeded</p>
                  </div>
                  <p className="text-sm font-semibold text-red-500">
                    ${formatCurrency(stats.byPaymentMethod.redotpay?.revenue || 0)}
                  </p>
                </div>
              </div>
            </div>

            {/* Binance Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#F0B90B]/10 to-[#F0B90B]/5 border border-[#F0B90B]/20 p-4 group hover:border-[#F0B90B]/40 transition-all">
              <div className="absolute top-0 right-0 w-20 h-20 bg-[#F0B90B]/5 rounded-full -mr-8 -mt-8" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-xl bg-[#F0B90B]/10 group-hover:bg-[#F0B90B]/20 transition-colors">
                    <Image src="/images/Payment_methods/Binance.png" alt="Binance" width={24} height={24} className="object-contain" />
                  </div>
                  <span className="text-sm font-medium text-[#F0B90B]">Binance</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {(stats.byPaymentMethod.binance?.succeededCount || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">succeeded</p>
                  </div>
                  <p className="text-sm font-semibold text-[#F0B90B]">
                    ${formatCurrency(stats.byPaymentMethod.binance?.revenue || 0)}
                  </p>
                </div>
              </div>
            </div>

            {/* CIH Bank Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 p-4 group hover:border-primary/40 transition-all">
              <div className="absolute top-0 right-0 w-20 h-20 bg-primary/5 rounded-full -mr-8 -mt-8" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
                    <Image src="/images/Payment_methods/CIH.png" alt="CIH Bank" width={24} height={24} className="object-contain" />
                  </div>
                  <span className="text-sm font-medium text-primary">CIH Bank</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {(stats.byPaymentMethod.cih_bank?.succeededCount || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">succeeded</p>
                  </div>
                  <p className="text-sm font-semibold text-primary">
                    ${formatCurrency(stats.byPaymentMethod.cih_bank?.revenue || 0)}
                  </p>
                </div>
              </div>
            </div>

            {/* PayPal Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#003087]/10 to-[#009cde]/5 border border-[#003087]/20 p-4 group hover:border-[#003087]/40 transition-all">
              <div className="absolute top-0 right-0 w-20 h-20 bg-[#003087]/5 rounded-full -mr-8 -mt-8" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2.5 rounded-xl bg-[#003087]/10 group-hover:bg-[#003087]/20 transition-colors">
                    <Icon icon="fa-brands:paypal" className="text-xl text-[#003087]" />
                  </div>
                  <span className="text-sm font-medium text-[#003087]">PayPal</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {(stats.byPaymentMethod.paypal?.succeededCount || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">succeeded</p>
                  </div>
                  <p className="text-sm font-semibold text-[#003087]">
                    ${formatCurrency(stats.byPaymentMethod.paypal?.revenue || 0)}
                  </p>
                </div>
              </div>
            </div>

            {/* Total Revenue Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500/10 to-emerald-500/5 border border-green-500/20 p-4 group hover:border-green-500/40 transition-all">
              <div className="absolute top-0 right-0 w-20 h-20 bg-green-500/5 rounded-full -mr-8 -mt-8" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2.5 rounded-xl bg-green-500/10 group-hover:bg-green-500/20 transition-colors">
                    <Icon icon="solar:dollar-bold-duotone" className="text-xl text-green-500" />
                  </div>
                  <span className="text-sm font-medium text-green-500">Total Revenue</span>
                </div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  ${formatCurrency(stats.totalRevenue)}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{(stats.totalSucceededCount || 0).toLocaleString()} succeeded</p>
              </div>
            </div>
          </div>
        )}

        {/* Filters - single row above table */}
        <div className="overflow-x-auto pb-1">
          <div className="flex items-center gap-2 min-w-max flex-nowrap">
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
              {filters?.statuses.map((s) => (
                <button
                  key={s}
                  onClick={() => { setStatusFilter(s); setPage(1) }}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors capitalize ${
                    statusFilter === s
                      ? 'bg-primary text-white'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="relative">
              <Icon icon="solar:magnifer-linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="text"
                placeholder="Search email, name..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setPage(1)
                }}
                className="w-48 pl-9 pr-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none"
              />
            </div>

            <div className="w-40">
              <Select
                value={paymentMethodFilter}
                options={[
                  { value: 'all', label: 'All Methods' },
                  { value: 'stripe', label: 'Stripe', icon: <Icon icon="fa-brands:stripe-s" className="text-[#635bff]" /> },
                  { value: 'redotpay', label: 'Redot (HK)', icon: <Image src="/images/Payment_methods/RedotPay.png" alt="RedotPay" width={18} height={18} className="object-contain" /> },
                  { value: 'cih_bank', label: 'CIH Bank', icon: <Image src="/images/Payment_methods/CIH.png" alt="CIH" width={18} height={18} className="object-contain" /> },
                  { value: 'paypal', label: 'PayPal', icon: <Icon icon="fa-brands:paypal" className="text-[#003087]" /> },
                  { value: 'binance', label: 'Binance', icon: <Image src="/images/Payment_methods/Binance.png" alt="Binance" width={18} height={18} className="object-contain" /> },
                ]}
                onChange={(value) => {
                  setPaymentMethodFilter(value)
                  setPage(1)
                }}
                size="md"
              />
            </div>

            <div className="w-44">
              <Select
                value={countryFilter}
                options={[
                  { value: 'all', label: 'All Countries', icon: <Icon icon="solar:globe-bold-duotone" className="text-lg text-gray-400" /> },
                  ...(filters?.countries?.map((c: { name: string; code: string | null; count: number }) => ({
                    value: c.name,
                    label: c.name,
                    icon: c.code ? (
                      <img
                        src={`https://flagcdn.com/w40/${c.code}.png`}
                        alt=""
                        className="w-5 h-3.5 rounded-sm object-cover"
                      />
                    ) : (
                      <div className="w-5 h-3.5 bg-gray-300 dark:bg-gray-600 rounded-sm" />
                    ),
                  })) || []),
                ]}
                onChange={(value) => {
                  setCountryFilter(value)
                  setPage(1)
                }}
                size="md"
              />
            </div>

            <div className="w-40">
              <Select
                value={dateRange}
                options={[
                  { value: 'today', label: 'Today' },
                  { value: 'yesterday', label: 'Yesterday' },
                  { value: 'this_week', label: 'This week' },
                  { value: 'last_week', label: 'Last week' },
                  { value: '7d', label: 'Last 7 days' },
                  { value: 'this_month', label: 'This month' },
                  { value: 'last_month', label: 'Last month' },
                  { value: '30d', label: 'Last 30 days' },
                  { value: '90d', label: 'Last 90 days' },
                  { value: 'this_year', label: 'This year' },
                  { value: 'all', label: 'All time' },
                ]}
                onChange={(value) => {
                  setDateRange(value)
                  setPage(1)
                }}
                size="md"
              />
            </div>

            <div className="flex gap-1">
              <button
                onClick={() => setViewMode('all')}
                className="px-3 py-2 rounded-lg text-xs font-medium transition-colors bg-primary text-white"
              >
                All Payments
              </button>
              <button
                onClick={() => {
                  setViewMode('pending')
                  setPendingPage(1)
                }}
                className="px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
              >
                Manual Payments
                {pendingCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 text-[9px] rounded-full bg-red-500 text-white">
                    {pendingCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="glass-card p-4 border-l-4 border-red-500">
            <div className="flex items-center gap-3">
              <Icon icon="solar:danger-circle-bold-duotone" className="text-2xl text-red-500" />
              <p className="text-sm text-red-800 dark:text-red-400">{error}</p>
            </div>
          </div>
        )}

        {/* Loading */}
        {isLoading ? (
          <div className="glass-card p-8">
            <div className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Payments Table */}
            <div className={`${showSidebar ? 'lg:w-[70%]' : 'w-full'} glass-card overflow-hidden transition-all duration-300`}>
              {/* Toggle Sidebar Button */}
              <div className="flex items-center justify-end p-2 border-b border-gray-200 dark:border-gray-700 lg:hidden">
                <button
                  onClick={() => setShowSidebar(!showSidebar)}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                >
                  <Icon icon={showSidebar ? "solar:chart-square-bold" : "solar:chart-square-linear"} className="text-sm" />
                  {showSidebar ? 'Hide Stats' : 'Show Stats'}
                </button>
              </div>
              {payments.length > 0 ? (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Amount</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Date</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Customer</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {payments.map((payment) => (
                          <tr
                            key={payment.id}
                            onClick={() => handleRowClick(payment)}
                            className="hover:bg-gray-50 dark:hover:bg-gray-800/30 cursor-pointer transition-colors"
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-between w-full">
                                <div className="flex items-center gap-3">
                                  {renderPaymentMethodIcon(payment.payment_method)}
                                  <div className="group relative">
                                    <div className="flex items-center gap-2">
                                      <div className={`text-sm font-semibold ${payment.type === 'refund' ? 'text-orange-600 dark:text-orange-400' : 'text-gray-900 dark:text-white'}`}>
                                        {payment.type === 'refund' ? '-' : ''}${formatCurrency(payment.amount_usd)}
                                      </div>
                                      {renderCardBrand(payment.card_brand, payment.card_last4)}
                                    </div>
                                  {payment.currency !== 'USD' && (
                                    <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block z-50">
                                      <div className="bg-gray-900 text-white text-xs rounded-lg py-1.5 px-3 shadow-lg whitespace-nowrap">
                                        Original: {payment.currency} {formatCurrency(payment.amount)}
                                      </div>
                                    </div>
                                  )}
                                  <div className="text-xs text-red-500 dark:text-red-400">
                                    Fee: ${formatCurrency(payment.fee_usd)}
                                  </div>
                                  </div>
                                </div>
                                {/* Show RedotPay icon for HK cards - on the right */}
                                {payment.card_country === 'HK' && (
                                  <Image src="/images/Payment_methods/RedotPay.png" alt="RedotPay" width={20} height={20} className="object-contain flex-shrink-0" title="RedotPay Card (HK)" />
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="text-sm text-gray-900 dark:text-white">
                                {formatDate(payment.created_at)}
                              </div>
                              {payment.external_id && (
                                <div className="text-[10px] text-gray-400 font-mono truncate max-w-[120px]">
                                  {payment.external_id.slice(0, 14)}...
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  {renderCountryFlag(payment.customer_country_code)}
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                                        {payment.customer_name || '—'}
                                      </span>
                                      {(() => {
                                        const displayType = getDisplayType(payment)
                                        return displayType && TYPE_COLORS[displayType] ? (
                                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${TYPE_COLORS[displayType].bg}`}>
                                            <Icon icon={TYPE_COLORS[displayType].icon} className="text-xs" />
                                            {displayType === 'token_topup' ? 'Top-up' : displayType.charAt(0).toUpperCase() + displayType.slice(1)}
                                          </span>
                                        ) : null
                                      })()}
                                    </div>
                                    <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                                      {payment.customer_email || '—'}
                                    </div>
                                  </div>
                                </div>
                                {payment.customer_whatsapp && (() => {
                                  const resourceId = getPaymentResourceId(payment)
                                  const isContacted = resourceId && contactedClients[resourceId]
                                  return (
                                    <div className="relative group/wa">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          setSelectedWhatsapp(payment.customer_whatsapp)
                                          setSelectedPaymentForWhatsApp(payment)
                                          setWhatsappModalOpen(true)
                                        }}
                                        className="p-1.5 text-green-500 hover:bg-green-500/10 rounded-lg transition-colors"
                                        title={isContacted 
                                          ? `Contacted by ${contactedClients[resourceId!].staffName}` 
                                          : `WhatsApp: ${payment.customer_whatsapp}`}
                                      >
                                        <Icon icon="logos:whatsapp-icon" className="text-lg" />
                                      </button>
                                      {isContacted && (
                                        <>
                                          <span className="absolute -top-1 -right-1 px-1 py-0.5 text-[9px] font-semibold bg-green-500 text-white rounded-full shadow-sm">
                                            ✓
                                          </span>
                                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover/wa:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                                            Contacted by {contactedClients[resourceId!].staffName}
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  )
                                })()}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[payment.status] || 'bg-gray-100 text-gray-800'}`}>
                                {payment.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                    {payments.map((payment) => (
                      <div
                        key={payment.id}
                        onClick={() => handleRowClick(payment)}
                        className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 cursor-pointer"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center justify-between w-full">
                            <div className="flex items-center gap-3">
                              {renderPaymentMethodIcon(payment.payment_method)}
                              <div>
                                <div className="flex items-center gap-2">
                                  <div className={`text-sm font-bold ${payment.type === 'refund' ? 'text-orange-600' : 'text-gray-900 dark:text-white'}`}>
                                    {payment.type === 'refund' ? '-' : ''}${formatCurrency(payment.amount_usd)}
                                  </div>
                                  {renderCardBrand(payment.card_brand, payment.card_last4)}
                                </div>
                                <div className="text-xs text-red-500">
                                  Fee: ${formatCurrency(payment.fee_usd)}
                                </div>
                              </div>
                            </div>
                            {/* Show RedotPay icon for HK cards - on the right */}
                            {payment.card_country === 'HK' && (
                              <Image src="/images/Payment_methods/RedotPay.png" alt="RedotPay" width={18} height={18} className="object-contain flex-shrink-0" title="RedotPay Card (HK)" />
                            )}
                          </div>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium capitalize ${STATUS_COLORS[payment.status] || 'bg-gray-100 text-gray-800'}`}>
                            {payment.status}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {renderCountryFlag(payment.customer_country_code)}
                            <div>
                              <div className="text-xs font-medium text-gray-900 dark:text-white">
                                {payment.customer_name || payment.customer_email || 'Unknown'}
                              </div>
                              <div className="text-[10px] text-gray-500">{formatDate(payment.created_at)}</div>
                            </div>
                          </div>
                          {(() => {
                            const displayType = getDisplayType(payment)
                            return displayType && TYPE_COLORS[displayType] ? (
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${TYPE_COLORS[displayType].bg}`}>
                                <Icon icon={TYPE_COLORS[displayType].icon} className="text-xs" />
                                {displayType === 'token_topup' ? 'Top-up' : displayType.charAt(0).toUpperCase() + displayType.slice(1)}
                              </span>
                            ) : null
                          })()}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Stripe-style Pagination */}
                  {pagination && pagination.totalPages > 1 && (
                    <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        Showing {pagination.showing.from}-{pagination.showing.to} of {pagination.totalCount.toLocaleString()}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          disabled={page === 1}
                          className="px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          Previous
                        </button>
                        <button
                          onClick={() => setPage((p) => p + 1)}
                          disabled={!pagination.hasMore}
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
                  <Icon icon="solar:wallet-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">No payments found</p>
                  {(statusFilter !== 'all' || paymentMethodFilter !== 'all' || countryFilter !== 'all') && (
                    <button
                      onClick={() => {
                        setStatusFilter('all')
                        setPaymentMethodFilter('all')
                        setCountryFilter('all')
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

            {/* Status Breakdown Chart - 30% (toggleable on mobile) */}
            {stats && (
              <div className={`${showSidebar ? 'block' : 'hidden'} lg:block lg:w-[30%] glass-card p-5 transition-all duration-300`}>
                <div className="flex items-center gap-2 mb-4">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Payments</h3>
                  <Icon icon="solar:info-circle-linear" className="text-gray-400 text-sm" />
                </div>
                
                {/* Status Bar */}
                <div className="flex h-3 rounded-full overflow-hidden mb-6">
                  {stats.byStatus.succeeded?.count > 0 && (
                    <div
                      className="bg-purple-500"
                      style={{ width: `${(stats.byStatus.succeeded.count / stats.totalCount) * 100}%` }}
                    />
                  )}
                  {stats.byStatus.refunded?.count > 0 && (
                    <div
                      className="bg-cyan-500"
                      style={{ width: `${(stats.byStatus.refunded.count / stats.totalCount) * 100}%` }}
                    />
                  )}
                  {stats.byStatus.disputed?.count > 0 && (
                    <div
                      className="bg-orange-500"
                      style={{ width: `${(stats.byStatus.disputed.count / stats.totalCount) * 100}%` }}
                    />
                  )}
                  {stats.byStatus.failed?.count > 0 && (
                    <div
                      className="bg-red-600"
                      style={{ width: `${(stats.byStatus.failed.count / stats.totalCount) * 100}%` }}
                    />
                  )}
                </div>
                
                {/* Status Legend */}
                <div className="space-y-4">
                  {stats.byStatus.succeeded?.count > 0 && (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full bg-purple-500" />
                        <span className="text-sm text-gray-700 dark:text-gray-300">Succeeded</span>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        ${formatCurrency(stats.byStatus.succeeded?.amount || 0)}
                      </span>
                    </div>
                  )}
                  {stats.byStatus.pending?.count > 0 && (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full bg-blue-500" />
                        <span className="text-sm text-gray-700 dark:text-gray-300">Pending</span>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        ${formatCurrency(stats.byStatus.pending?.amount || 0)}
                      </span>
                    </div>
                  )}
                  {stats.byStatus.refunded?.count > 0 && (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full bg-cyan-500" />
                        <span className="text-sm text-gray-700 dark:text-gray-300">Refunded</span>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        ${formatCurrency(stats.byStatus.refunded?.amount || 0)}
                      </span>
                    </div>
                  )}
                  {stats.byStatus.disputed?.count > 0 && (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full bg-orange-500" />
                        <span className="text-sm text-gray-700 dark:text-gray-300">Disputed</span>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        ${formatCurrency(stats.byStatus.disputed?.amount || 0)}
                      </span>
                    </div>
                  )}
                  {stats.byStatus.failed?.count > 0 && (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 rounded-full bg-red-600" />
                        <span className="text-sm text-gray-700 dark:text-gray-300">Failed</span>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        ${formatCurrency(stats.byStatus.failed?.amount || 0)}
                      </span>
                    </div>
                  )}
                </div>
                
                {/* Fees & Net Profit Section */}
                <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-lg bg-orange-500/10">
                        <Icon icon="solar:hand-money-bold-duotone" className="text-sm text-orange-500" />
                      </div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Fees</span>
                    </div>
                    <span className="text-sm font-medium text-orange-500">
                      -${formatCurrency(stats.totalFees)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-lg bg-primary/10">
                        <Icon icon="solar:wallet-money-bold-duotone" className="text-sm text-primary" />
                      </div>
                      <span className="text-sm font-semibold text-gray-900 dark:text-white">Net Profit</span>
                    </div>
                    <span className="text-sm font-bold text-primary">
                      ${formatCurrency(stats.netProfit ?? stats.totalRevenue)}
                    </span>
                  </div>
                  {stats.totalRefunded && stats.totalRefunded > 0 && (
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                      <div className="flex items-center gap-3">
                        <div className="p-1.5 rounded-lg bg-orange-500/10">
                          <Icon icon="solar:refresh-bold-duotone" className="text-sm text-orange-500" />
                        </div>
                        <span className="text-xs text-gray-600 dark:text-gray-400">Refunded</span>
                      </div>
                      <span className="text-xs font-medium text-orange-500">
                        -${formatCurrency(stats.totalRefunded)}
                      </span>
                    </div>
                  )}
                </div>
                
                {/* Footer */}
                <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
                  <span>Updated just now</span>
                  <button className="text-primary hover:underline">View all</button>
                </div>

                {/* Income Chart */}
                <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Income</h4>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {dateRange === 'today' ? 'Hourly' : dateRange === '7d' ? 'Daily' : 'Weekly'}
                    </span>
                  </div>
                  {chartLoading ? (
                    <div className="h-32 flex items-center justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                    </div>
                  ) : chartData ? (
                    <div className="h-32">
                      <Line
                        data={{
                          labels: chartData.labels,
                          datasets: [
                            {
                              label: 'Income',
                              data: chartData.data,
                              fill: true,
                              backgroundColor: (context) => {
                                const ctx = context.chart.ctx
                                const gradient = ctx.createLinearGradient(0, 0, 0, 128)
                                gradient.addColorStop(0, 'rgba(45, 212, 191, 0.3)')
                                gradient.addColorStop(1, 'rgba(45, 212, 191, 0.02)')
                                return gradient
                              },
                              borderColor: '#2dd4bf',
                              borderWidth: 2,
                              tension: 0.4,
                              pointRadius: 0,
                              pointHoverRadius: 6,
                              pointHoverBackgroundColor: '#2dd4bf',
                              pointHoverBorderColor: '#fff',
                              pointHoverBorderWidth: 2,
                            },
                          ],
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: {
                            legend: {
                              display: false,
                            },
                            tooltip: {
                              backgroundColor: 'rgba(17, 24, 39, 0.95)',
                              titleColor: '#9ca3af',
                              bodyColor: '#fff',
                              bodyFont: { weight: 'bold', size: 14 },
                              padding: 12,
                              cornerRadius: 8,
                              displayColors: false,
                              callbacks: {
                                title: (items) => items[0]?.label || '',
                                label: (item) => `$${item.raw?.toLocaleString()}`,
                              },
                            },
                          },
                          scales: {
                            x: {
                              display: true,
                              grid: { display: false },
                              ticks: {
                                color: '#6b7280',
                                font: { size: 10 },
                                maxRotation: 0,
                              },
                              border: { display: false },
                            },
                            y: {
                              display: false,
                              beginAtZero: true,
                            },
                          },
                          interaction: {
                            intersect: false,
                            mode: 'index',
                          },
                        }}
                      />
                    </div>
                  ) : (
                    <div className="h-32 flex items-center justify-center text-gray-400 text-sm">
                      No data available
                    </div>
                  )}
                  {chartData && chartData.total > 0 && (
                    <div className="mt-3 text-center">
                      <span className="text-xs text-gray-500 dark:text-gray-400">Total: </span>
                      <span className="text-sm font-bold text-primary">${formatCurrency(chartData.total)}</span>
                    </div>
                  )}
                </div>

                {/* Failure by Country - Inside the card */}
                {(failureLoading || failureByCountry.length > 0) && (
                  <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <div className="flex items-center gap-2 mb-4">
                      <Icon icon="solar:danger-triangle-bold-duotone" className="text-lg text-red-500" />
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Failed by Country</h4>
                    </div>
                    
                    {failureLoading ? (
                      <div className="space-y-2">
                        {[...Array(5)].map((_, i) => (
                          <div key={i} className="flex items-center justify-between py-1.5">
                            <div className="flex items-center gap-2">
                              <div className="w-5 h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                              <div className="w-16 h-3 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                            </div>
                            <div className="w-10 h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                          </div>
                        ))}
                      </div>
                    ) : failureByCountry.length > 0 ? (
                      <div className="space-y-1">
                        {/* Header row */}
                        <div className="flex items-center justify-between px-1 pb-2 border-b border-gray-200 dark:border-gray-700">
                          <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Country</span>
                          <div className="flex items-center gap-3">
                            <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider w-16 text-right">Income</span>
                            <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider w-14 text-right">Failed</span>
                            <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider w-12 text-right">Rate</span>
                          </div>
                        </div>
                        {failureByCountry.slice(0, 15).map((item, idx) => (
                          <div 
                            key={item.country} 
                            className="flex items-center justify-between py-1.5 px-1 rounded hover:bg-gray-100 dark:hover:bg-white/5 transition-colors group"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-gray-400 w-4">{idx + 1}</span>
                              {item.country_code ? (
                                <img
                                  src={`https://flagcdn.com/w40/${item.country_code.toLowerCase()}.png`}
                                  alt=""
                                  width={18}
                                  height={12}
                                  className="rounded-sm object-cover"
                                  onError={(e) => { e.currentTarget.style.display = 'none' }}
                                />
                              ) : (
                                <div className="w-[18px] h-[12px] bg-gray-300 dark:bg-gray-600 rounded-sm flex-shrink-0" />
                              )}
                              <span className="text-xs text-gray-600 dark:text-gray-300">{item.country}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              {/* Income */}
                              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 w-16 text-right">
                                ${item.income >= 1000 ? `${(item.income / 1000).toFixed(1)}k` : item.income.toFixed(0)}
                              </span>
                              {/* Failed count */}
                              <span className="text-[10px] text-gray-500 dark:text-gray-400 w-14 text-right">
                                <span className="text-red-500 font-medium">{item.failed}</span>
                                <span className="text-gray-400">/{item.total}</span>
                              </span>
                              {/* Failure rate badge */}
                              <div className={`text-[10px] font-bold px-1.5 py-0.5 rounded w-12 text-center ${
                                item.failureRate >= 50 
                                  ? 'bg-red-500/20 text-red-500 dark:text-red-400' 
                                  : item.failureRate >= 30 
                                    ? 'bg-orange-500/20 text-orange-500 dark:text-orange-400' 
                                    : item.failureRate >= 15
                                      ? 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400'
                                      : 'bg-green-500/20 text-green-600 dark:text-green-400'
                              }`}>
                                {item.failureRate}%
                              </div>
                            </div>
                          </div>
                        ))}
                        {/* Total income row */}
                        <div className="flex items-center justify-between pt-2 mt-1 border-t border-gray-200 dark:border-gray-700 px-1">
                          <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Total from listed</span>
                          <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                            ${failureByCountry.slice(0, 15).reduce((sum, item) => sum + item.income, 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        </>
        )}
      </div>

      {/* Payment Detail Modal */}
      <PaymentDetailModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setSelectedPayment(null)
        }}
        paymentId={selectedPayment?.id || null}
      />

      {/* WhatsApp Options Modal */}
      {selectedWhatsapp && (
        <WhatsAppOptionsModal
          isOpen={whatsappModalOpen}
          onClose={() => {
            setWhatsappModalOpen(false)
            setSelectedWhatsapp(null)
            setSelectedPaymentForWhatsApp(null)
          }}
          phoneNumber={selectedWhatsapp}
          onContact={(method) => {
            if (selectedPaymentForWhatsApp) {
              logWhatsAppContact(selectedPaymentForWhatsApp, method)
            }
          }}
        />
      )}

      {/* Manual Payment Review Modal */}
      <ManualPaymentModal
        isOpen={isManualModalOpen}
        onClose={() => {
          setIsManualModalOpen(false)
          setSelectedManualPayment(null)
          setManualModalAction('review')
        }}
        transaction={selectedManualPayment}
        initialAction={manualModalAction}
        onActionComplete={() => {
          loadPendingPayments()
        }}
      />
    </DashboardLayout>
  )
}

