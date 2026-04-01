'use client'

import { Fragment, useState, useEffect } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { Icon } from '@iconify/react'
import { useAffiliateStore } from '@/store/affiliateStore'

interface ClientSettingsModalProps {
  isOpen: boolean
  onClose: () => void
  client: any
  onRefresh?: () => void
}

export default function ClientSettingsModal({
  isOpen,
  onClose,
  client,
  onRefresh,
}: ClientSettingsModalProps) {
  const { token } = useAffiliateStore()
  const [activeTab, setActiveTab] = useState<'subscription' | 'usage'>('subscription')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [subscriptionForm, setSubscriptionForm] = useState({
    planType: 'starter',
    commentDmLimit: 100,
    aiRepliesLimit: 50,
    automationsLimit: 5,
    paymentMethod: 'manual',
    paymentAmount: '',
  })

  useEffect(() => {
    if (isOpen && client) {
      setSubscriptionForm({
        planType: client.plan_type || 'starter',
        commentDmLimit: client.comment_dm_limit || 100,
        aiRepliesLimit: client.ai_replies_limit || 50,
        automationsLimit: client.automations_limit || 5,
        paymentMethod: 'manual',
        paymentAmount: '',
      })
      setActiveTab('subscription')
      setError(null)
      setSuccess(null)
    }
  }, [isOpen, client])

  const handleSubmitSubscription = async () => {
    if (!client?.id || !token) return

    setSubmitting(true)
    setError(null)
    setSuccess(null)

    try {
      const payload: any = {
        plan_type: subscriptionForm.planType,
        payment_method: subscriptionForm.paymentMethod,
      }

      if (subscriptionForm.planType === 'custom') {
        payload.comment_dm_limit = subscriptionForm.commentDmLimit
        payload.ai_replies_limit = subscriptionForm.aiRepliesLimit
        payload.automations_limit = subscriptionForm.automationsLimit
      }

      if (subscriptionForm.paymentAmount) {
        payload.payment_amount = parseFloat(subscriptionForm.paymentAmount)
      }

      const response = await fetch(`/api/admin/clients/${client.id}/subscription`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to update subscription')
      }

      setSuccess('Subscription updated successfully!')
      if (onRefresh) {
        setTimeout(() => onRefresh(), 1500)
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update subscription')
    } finally {
      setSubmitting(false)
    }
  }

  if (!client) return null

  const usageItems = [
    {
      label: 'Comment DM',
      used: client.comment_dm_used_total || 0,
      limit: client.comment_dm_limit || 0,
      icon: 'solar:chat-round-dots-bold-duotone',
      color: 'blue',
    },
    {
      label: 'AI Replies',
      used: client.ai_replies_used_total || 0,
      limit: client.ai_replies_limit || 0,
      icon: 'solar:magic-stick-3-bold-duotone',
      color: 'purple',
    },
    {
      label: 'Automations',
      used: client.automations_created_total || 0,
      limit: client.automations_limit || 0,
      icon: 'solar:bolt-bold-duotone',
      color: 'amber',
    },
  ]

  const getProgressColor = (color: string) => {
    switch (color) {
      case 'blue': return 'bg-blue-500'
      case 'purple': return 'bg-purple-500'
      case 'amber': return 'bg-amber-500'
      default: return 'bg-primary'
    }
  }

  const getProgressBg = (color: string) => {
    switch (color) {
      case 'blue': return 'bg-blue-500/10 dark:bg-blue-500/20'
      case 'purple': return 'bg-purple-500/10 dark:bg-purple-500/20'
      case 'amber': return 'bg-amber-500/10 dark:bg-amber-500/20'
      default: return 'bg-primary/10'
    }
  }

  const getIconColor = (color: string) => {
    switch (color) {
      case 'blue': return 'text-blue-500'
      case 'purple': return 'text-purple-500'
      case 'amber': return 'text-amber-500'
      default: return 'text-primary'
    }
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
              <Dialog.Panel className="w-full max-w-2xl transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl transition-all">
                {/* Header */}
                <div className="relative border-b border-gray-200 dark:border-gray-700 px-6 py-5 bg-gradient-to-r from-primary/5 to-primary/10">
                  <button
                    onClick={onClose}
                    className="absolute right-4 top-4 p-2 rounded-lg text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-smooth"
                  >
                    <Icon icon="solar:close-circle-bold" className="text-xl" />
                  </button>

                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-xl bg-primary/10">
                      <Icon icon="solar:settings-bold-duotone" className="text-3xl text-primary" />
                    </div>
                    <div className="flex-1">
                      <Dialog.Title className="text-2xl font-bold text-gray-900 dark:text-white">
                        User Settings
                      </Dialog.Title>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 font-mono">
                        {client.email}
                      </p>
                      <div className="flex gap-2 mt-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize bg-primary/10 text-primary">
                          {client.role === 'admin' ? 'admin' : client.plan_type}
                        </span>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                          client.subscription_status === 'active'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                        }`}>
                          {client.subscription_status}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tabs */}
                <div className="border-b border-gray-200 dark:border-gray-700">
                  <div className="flex px-6">
                    <button
                      onClick={() => setActiveTab('subscription')}
                      className={`px-4 py-3 text-sm font-medium border-b-2 transition-smooth ${
                        activeTab === 'subscription'
                          ? 'border-primary text-primary'
                          : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon icon="solar:card-bold-duotone" className="text-lg" />
                        Subscription
                      </span>
                    </button>
                    <button
                      onClick={() => setActiveTab('usage')}
                      className={`px-4 py-3 text-sm font-medium border-b-2 transition-smooth ${
                        activeTab === 'usage'
                          ? 'border-primary text-primary'
                          : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon icon="solar:chart-2-bold-duotone" className="text-lg" />
                        Usage
                      </span>
                    </button>
                  </div>
                </div>

                {/* Messages */}
                {error && (
                  <div className="mx-6 mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-sm flex items-center gap-2">
                    <Icon icon="solar:danger-triangle-bold" className="text-lg flex-shrink-0" />
                    {error}
                  </div>
                )}
                {success && (
                  <div className="mx-6 mt-4 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200 text-sm flex items-center gap-2">
                    <Icon icon="solar:check-circle-bold" className="text-lg flex-shrink-0" />
                    {success}
                  </div>
                )}

                {/* Content */}
                <div className="px-6 py-6 max-h-[60vh] overflow-y-auto">
                  {activeTab === 'subscription' && (
                    <div className="space-y-5">
                      {/* Current plan info */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-700/30 border border-gray-100 dark:border-gray-700">
                          <p className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">Current Plan</p>
                          <p className="text-sm font-semibold text-gray-900 dark:text-white capitalize">{client.role === 'admin' ? 'admin' : client.plan_type}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-700/30 border border-gray-100 dark:border-gray-700">
                          <p className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">Status</p>
                          <p className="text-sm font-semibold text-gray-900 dark:text-white capitalize">{client.subscription_status}</p>
                        </div>
                      </div>

                      <div className="border-t border-gray-200 dark:border-gray-700 pt-5">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Change Plan</h3>

                        <div className="space-y-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              Plan Type
                            </label>
                            <select
                              value={subscriptionForm.planType}
                              onChange={(e) => setSubscriptionForm({ ...subscriptionForm, planType: e.target.value })}
                              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                            >
                              <option value="starter">Starter</option>
                              <option value="growth">Growth</option>
                              <option value="professional">Professional</option>
                              <option value="custom">Custom</option>
                            </select>
                          </div>

                          {subscriptionForm.planType === 'custom' && (
                            <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30">
                              <div>
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                  Comment DM Limit
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={subscriptionForm.commentDmLimit}
                                  onChange={(e) => setSubscriptionForm({ ...subscriptionForm, commentDmLimit: parseInt(e.target.value) || 0 })}
                                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                  AI Replies Limit
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={subscriptionForm.aiRepliesLimit}
                                  onChange={(e) => setSubscriptionForm({ ...subscriptionForm, aiRepliesLimit: parseInt(e.target.value) || 0 })}
                                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                  Automations Limit
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={subscriptionForm.automationsLimit}
                                  onChange={(e) => setSubscriptionForm({ ...subscriptionForm, automationsLimit: parseInt(e.target.value) || 0 })}
                                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              Payment Method
                            </label>
                            <select
                              value={subscriptionForm.paymentMethod}
                              onChange={(e) => setSubscriptionForm({ ...subscriptionForm, paymentMethod: e.target.value, paymentAmount: '' })}
                              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                            >
                              <option value="manual">Manual</option>
                              <option value="bank_transfer">Bank Transfer</option>
                            </select>
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                              Grants an active subscription for 30 days.
                            </p>
                          </div>

                          <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              Payment Amount (USD)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={subscriptionForm.paymentAmount}
                              onChange={(e) => setSubscriptionForm({ ...subscriptionForm, paymentAmount: e.target.value })}
                              placeholder="Optional (e.g., 29.99)"
                              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                            />
                          </div>

                          <button
                            onClick={handleSubmitSubscription}
                            disabled={submitting}
                            className="w-full px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary/90 transition-smooth font-medium disabled:opacity-50 disabled:!cursor-not-allowed flex items-center justify-center gap-2"
                          >
                            {submitting ? (
                              <>
                                <Icon icon="solar:refresh-bold-duotone" className="text-lg animate-spin" />
                                Updating...
                              </>
                            ) : (
                              <>
                                <Icon icon="solar:check-circle-bold" className="text-lg" />
                                Update Subscription
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'usage' && (
                    <div className="space-y-5">
                      {usageItems.map((item) => {
                        const percentage = item.limit > 0 ? Math.min((item.used / item.limit) * 100, 100) : 0
                        const isOverLimit = item.limit > 0 && item.used >= item.limit
                        return (
                          <div key={item.label} className="p-4 rounded-xl bg-gray-50 dark:bg-gray-700/30 border border-gray-100 dark:border-gray-700">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg ${getProgressBg(item.color)}`}>
                                  <Icon icon={item.icon} className={`text-xl ${getIconColor(item.color)}`} />
                                </div>
                                <div>
                                  <p className="text-sm font-semibold text-gray-900 dark:text-white">{item.label}</p>
                                  <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {item.used.toLocaleString()} / {item.limit > 0 ? item.limit.toLocaleString() : '∞'}
                                  </p>
                                </div>
                              </div>
                              <span className={`text-sm font-bold ${isOverLimit ? 'text-red-500' : 'text-gray-700 dark:text-gray-300'}`}>
                                {item.limit > 0 ? `${Math.round(percentage)}%` : '—'}
                              </span>
                            </div>
                            {item.limit > 0 && (
                              <div className="w-full h-2.5 rounded-full bg-gray-200 dark:bg-gray-600 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${isOverLimit ? 'bg-red-500' : getProgressColor(item.color)}`}
                                  style={{ width: `${percentage}%` }}
                                />
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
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
