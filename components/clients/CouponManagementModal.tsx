'use client'

import { Fragment, useState, useEffect } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { Icon } from '@iconify/react'
import { useAffiliateStore } from '@/store/affiliateStore'
import useSWR from 'swr'

interface Coupon {
  id: number
  code: string
  description?: string
  trialDays: number
  planType: string
  maxUses: number | null
  currentUses: number
  usesPerUser: number
  validFrom: string
  validUntil: string | null
  active: boolean
  createdAt: string
  updatedAt: string
}

interface CouponManagementModalProps {
  isOpen: boolean
  onClose: () => void
}

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

export default function CouponManagementModal({
  isOpen,
  onClose,
}: CouponManagementModalProps) {
  const { token } = useAffiliateStore()
  const [showGenerateForm, setShowGenerateForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [generatedCoupon, setGeneratedCoupon] = useState<Coupon | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  
  // Form state
  const [formData, setFormData] = useState({
    code: '',
    trialDays: 30,
    planType: 'starter',
    maxUses: 1,
    usesPerUser: 1,
    validUntil: '',
    description: '',
    active: true,
  })

  // Filter state
  const [page, setPage] = useState(1)
  const [searchQuery, setSearchQuery] = useState('')
  const [planFilter, setPlanFilter] = useState<string>('all')
  const [activeFilter, setActiveFilter] = useState<string>('all')

  // Fetch coupons
  const { data, isLoading, mutate } = useSWR(
    token && isOpen ? [
      `/api/admin/platform/coupons?page=${page}&limit=20${
        searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : ''
      }${
        planFilter !== 'all' ? `&planType=${planFilter}` : ''
      }${
        activeFilter !== 'all' ? `&active=${activeFilter}` : ''
      }`,
      token
    ] : null,
    ([url, token]) => fetcher(url, token)
  )

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      setShowGenerateForm(false)
      setFormData({
        code: '',
        trialDays: 30,
        planType: 'starter',
        maxUses: 1,
        usesPerUser: 1,
        validUntil: '',
        description: '',
        active: true,
      })
      setError(null)
      setSuccess(null)
      setGeneratedCoupon(null)
      setCopiedCode(null)
      setPage(1)
      setSearchQuery('')
      setPlanFilter('all')
      setActiveFilter('all')
    }
  }, [isOpen])

  const handleGenerateCoupon = async () => {
    if (!formData.trialDays || formData.trialDays < 1) {
      setError('Trial days must be at least 1')
      return
    }

    if (!formData.planType) {
      setError('Plan type is required')
      return
    }

    setSubmitting(true)
    setError(null)
    setSuccess(null)

    try {
      const payload: any = {
        trialDays: formData.trialDays,
        planType: formData.planType,
        maxUses: formData.maxUses || 1,
        usesPerUser: formData.usesPerUser || 1,
        active: formData.active,
      }

      if (formData.code) {
        payload.code = formData.code.toUpperCase()
      }

      if (formData.validUntil) {
        payload.validUntil = new Date(formData.validUntil).toISOString()
      }

      if (formData.description) {
        payload.description = formData.description
      }

      const response = await fetch('/api/admin/platform/coupons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to create coupon')
      }

      setSuccess('Coupon created successfully!')
      setGeneratedCoupon(result.data.coupon)
      setFormData({
        code: '',
        trialDays: 30,
        planType: 'starter',
        maxUses: 1,
        usesPerUser: 1,
        validUntil: '',
        description: '',
        active: true,
      })
      setShowGenerateForm(false)
      
      // Refresh coupons list
      mutate()
    } catch (err: any) {
      setError(err.message || 'Failed to create coupon')
      console.error('Error creating coupon:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    setError(null)
    try {
      // Force refresh from platform API
      await mutate()
      // Show brief success feedback
      setTimeout(() => {
        setRefreshing(false)
      }, 500)
    } catch (err: any) {
      setError('Failed to refresh coupons from platform API')
      setRefreshing(false)
      console.error('Error refreshing coupons:', err)
    }
  }

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(code)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '—'
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const coupons = data?.data?.coupons || []
  const pagination = data?.data?.pagination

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
              <Dialog.Panel className="w-full max-w-6xl transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl transition-all">
                {/* Header */}
                <div className="relative border-b border-gray-200 dark:border-gray-700 px-6 py-5 bg-gradient-to-r from-primary/5 to-primary/10">
                  <button
                    onClick={onClose}
                    className="absolute right-4 top-4 p-2 rounded-lg text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-smooth"
                  >
                    <Icon icon="solar:close-circle-bold" className="text-xl" />
                  </button>
                  <div className="flex items-center justify-between pr-12">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Icon icon="solar:ticket-bold-duotone" className="text-2xl text-primary" />
                      </div>
                      <div>
                        <Dialog.Title className="text-2xl font-bold text-gray-900 dark:text-white">
                          Coupon Management
                        </Dialog.Title>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                          Generate and manage trial coupon codes
                        </p>
                      </div>
                    </div>
                    {!showGenerateForm && (
                      <div className="flex items-center gap-3">
                        <button
                          onClick={handleRefresh}
                          disabled={isLoading || refreshing}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-smooth disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Refresh coupon details from platform API"
                        >
                          <Icon 
                            icon="solar:refresh-bold-duotone" 
                            className={`text-lg ${isLoading || refreshing ? 'animate-spin' : ''}`} 
                          />
                          <span className="hidden sm:inline">Refresh</span>
                        </button>
                        <button
                          onClick={() => setShowGenerateForm(true)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white font-medium hover:bg-primary/90 transition-smooth"
                        >
                          <Icon icon="solar:add-circle-bold" className="text-lg" />
                          Generate New Coupon
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-6">
                  {/* Success/Error Messages */}
                  {success && (
                    <div className="mb-4 p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                      <div className="flex items-center gap-2 text-green-800 dark:text-green-400">
                        <Icon icon="solar:check-circle-bold" className="text-xl" />
                        <span className="font-medium">{success}</span>
                      </div>
                      {generatedCoupon && (
                        <div className="mt-3 p-3 rounded-lg bg-white dark:bg-gray-800 border border-green-200 dark:border-green-700">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm text-gray-600 dark:text-gray-400">Coupon Code:</p>
                              <p className="text-2xl font-mono font-bold text-gray-900 dark:text-white mt-1">
                                {generatedCoupon.code}
                              </p>
                            </div>
                            <button
                              onClick={() => handleCopyCode(generatedCoupon.code)}
                              className="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary/90 transition-smooth"
                            >
                              <Icon icon="solar:copy-bold" className="text-lg" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {error && (
                    <div className="mb-4 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                      <div className="flex items-center gap-2 text-red-800 dark:text-red-400">
                        <Icon icon="solar:close-circle-bold" className="text-xl" />
                        <span className="font-medium">{error}</span>
                      </div>
                    </div>
                  )}

                  {/* Generate Form */}
                  {showGenerateForm && (
                    <div className="mb-6 p-6 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                          Generate New Coupon
                        </h3>
                        <button
                          onClick={() => setShowGenerateForm(false)}
                          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                        >
                          <Icon icon="solar:close-circle-bold" className="text-xl" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Code (optional - auto-generated if empty)
                          </label>
                          <input
                            type="text"
                            value={formData.code}
                            onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                            placeholder="TRIAL30-ABC123"
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Trial Days <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={formData.trialDays}
                            onChange={(e) => setFormData({ ...formData, trialDays: parseInt(e.target.value) || 1 })}
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Plan Type <span className="text-red-500">*</span>
                          </label>
                          <select
                            value={formData.planType}
                            onChange={(e) => setFormData({ ...formData, planType: e.target.value })}
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                          >
                            <option value="starter">Starter</option>
                            <option value="advanced">Advanced</option>
                            <option value="professional">Professional</option>
                            <option value="enterprise">Enterprise</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Max Uses
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={formData.maxUses}
                            onChange={(e) => setFormData({ ...formData, maxUses: parseInt(e.target.value) || 1 })}
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Valid Until (optional)
                          </label>
                          <input
                            type="date"
                            value={formData.validUntil}
                            onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Active
                          </label>
                          <select
                            value={formData.active ? 'true' : 'false'}
                            onChange={(e) => setFormData({ ...formData, active: e.target.value === 'true' })}
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                          >
                            <option value="true">Active</option>
                            <option value="false">Inactive</option>
                          </select>
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Description (optional)
                          </label>
                          <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            placeholder="Description for this coupon..."
                            rows={2}
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                          />
                        </div>
                      </div>

                      <div className="flex gap-3 mt-6">
                        <button
                          onClick={handleGenerateCoupon}
                          disabled={submitting}
                          className="flex-1 px-4 py-2 rounded-lg bg-primary text-white font-medium hover:bg-primary/90 transition-smooth disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {submitting ? 'Generating...' : 'Generate Coupon'}
                        </button>
                        <button
                          onClick={() => setShowGenerateForm(false)}
                          className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-smooth"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Filters */}
                  <div className="mb-4 flex flex-wrap gap-3">
                    <input
                      type="text"
                      placeholder="Search by code..."
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value)
                        setPage(1)
                      }}
                      className="flex-1 min-w-[200px] px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                    <select
                      value={planFilter}
                      onChange={(e) => {
                        setPlanFilter(e.target.value)
                        setPage(1)
                      }}
                      className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                    >
                      <option value="all">All Plans</option>
                      <option value="starter">Starter</option>
                      <option value="advanced">Advanced</option>
                      <option value="professional">Professional</option>
                      <option value="enterprise">Enterprise</option>
                    </select>
                    <select
                      value={activeFilter}
                      onChange={(e) => {
                        setActiveFilter(e.target.value)
                        setPage(1)
                      }}
                      className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
                    >
                      <option value="all">All Status</option>
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                  </div>

                  {/* Coupons List */}
                  {isLoading ? (
                    <div className="text-center py-12">
                      <Icon icon="solar:refresh-bold-duotone" className="text-4xl text-gray-400 animate-spin mx-auto mb-3" />
                      <p className="text-gray-500 dark:text-gray-400">Loading coupons...</p>
                    </div>
                  ) : coupons.length === 0 ? (
                    <div className="text-center py-12">
                      <Icon icon="solar:ticket-bold-duotone" className="text-4xl text-gray-400 mx-auto mb-3" />
                      <p className="text-gray-500 dark:text-gray-400">No coupons found</p>
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b border-gray-200 dark:border-gray-700">
                              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Code</th>
                              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Trial Days</th>
                              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Plan Type</th>
                              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Status</th>
                              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Uses</th>
                              <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Valid Until</th>
                              <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {coupons.map((coupon: Coupon) => (
                              <tr key={coupon.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-smooth">
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2">
                                    <code className="font-mono text-sm font-semibold text-gray-900 dark:text-white">
                                      {coupon.code}
                                    </code>
                                    <button
                                      onClick={() => handleCopyCode(coupon.code)}
                                      className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-smooth"
                                      title="Copy code"
                                    >
                                      <Icon 
                                        icon={copiedCode === coupon.code ? "solar:check-circle-bold" : "solar:copy-bold"} 
                                        className={`text-base ${copiedCode === coupon.code ? 'text-green-500' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}
                                      />
                                    </button>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                                  {coupon.trialDays} days
                                </td>
                                <td className="py-3 px-4 text-sm text-gray-900 dark:text-white capitalize">
                                  {coupon.planType}
                                </td>
                                <td className="py-3 px-4">
                                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                    coupon.active
                                      ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                      : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                                  }`}>
                                    {coupon.active ? 'Active' : 'Inactive'}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                                  {coupon.currentUses} / {coupon.maxUses || '∞'}
                                </td>
                                <td className="py-3 px-4 text-sm text-gray-500 dark:text-gray-400">
                                  {formatDate(coupon.validUntil)}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={() => handleCopyCode(coupon.code)}
                                    className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-smooth"
                                    title="Copy code"
                                  >
                                    <Icon 
                                      icon={copiedCode === coupon.code ? "solar:check-circle-bold" : "solar:copy-bold"} 
                                      className={`text-lg ${copiedCode === coupon.code ? 'text-green-500' : 'text-gray-400'}`}
                                    />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Pagination */}
                      {pagination && pagination.totalPages > 1 && (
                        <div className="mt-4 flex items-center justify-between">
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                          </p>
                          <div className="flex gap-2">
                            <button
                              onClick={() => setPage(p => Math.max(1, p - 1))}
                              disabled={pagination.page === 1}
                              className="px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth"
                            >
                              Previous
                            </button>
                            <button
                              onClick={() => setPage(p => p + 1)}
                              disabled={pagination.page >= pagination.totalPages}
                              className="px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}

