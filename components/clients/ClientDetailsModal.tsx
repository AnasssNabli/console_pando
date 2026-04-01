'use client'

import { Fragment, useState, useEffect } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { Icon } from '@iconify/react'
import { useAffiliateStore } from '@/store/affiliateStore'

interface BillingItem {
  id: string
  date: string
  amount: number
  currency: string
  plan: string
  status: string
  invoice: string
  receiptUrl: string | null
  type: string
  source?: 'stripe' | 'console' | 'payments'
  paymentMethod?: string
  cardBrand?: string
  cardLast4?: string
}

interface ClientDetailsModalProps {
  isOpen: boolean
  onClose: () => void
  client: any
  onRefresh: () => void
}

export default function ClientDetailsModal({ 
  isOpen, 
  onClose, 
  client,
}: ClientDetailsModalProps) {
  const { token } = useAffiliateStore()
  const [billingHistory, setBillingHistory] = useState<BillingItem[]>([])
  const [billingLoading, setBillingLoading] = useState(false)

  useEffect(() => {
    if (isOpen && client && token) {
      setBillingLoading(true)
      fetch(`/api/admin/clients/${client.id}/billing`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          if (data.billingHistory) {
            setBillingHistory(data.billingHistory)
          }
        })
        .catch(err => {
          console.error('Error fetching billing:', err)
        })
        .finally(() => setBillingLoading(false))
    }
  }, [isOpen, client, token])

  useEffect(() => {
    if (!isOpen) {
      setBillingHistory([])
    }
  }, [isOpen])

  if (!client) return null

  const formatDate = (date: string) => {
    if (!date) return '—'
    return new Date(date).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    })
  }

  const formatDateTime = (date: string) => {
    if (!date) return '—'
    const d = new Date(date)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + 
           ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
  }

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'active': return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'inactive': return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
      case 'past_due': return 'bg-red-500/20 text-red-400 border-red-500/30'
      default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  const getPaymentStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'paid':
      case 'succeeded':
        return 'text-green-400'
      case 'refunded':
      case 'refund':
        return 'text-orange-400'
      case 'failed':
        return 'text-red-400'
      default:
        return 'text-gray-400'
    }
  }

  const getPaymentMethodIcon = (method: string) => {
    const lower = method?.toLowerCase() || ''
    if (lower.includes('stripe') || lower.includes('card')) return 'logos:stripe'
    if (lower.includes('bank')) return 'solar:bank-bold-duotone'
    if (lower.includes('manual')) return 'solar:hand-money-bold-duotone'
    return 'solar:wallet-bold-duotone'
  }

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

        <div className="fixed inset-0 overflow-hidden">
          <div className="absolute inset-0 overflow-hidden">
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <Transition.Child
                as={Fragment}
                enter="transform transition ease-in-out duration-300"
                enterFrom="translate-x-full"
                enterTo="translate-x-0"
                leave="transform transition ease-in-out duration-200"
                leaveFrom="translate-x-0"
                leaveTo="translate-x-full"
              >
                <Dialog.Panel className="pointer-events-auto w-screen max-w-md">
                  <div className="flex h-full flex-col bg-gray-900 shadow-2xl overflow-y-auto">
                    {/* Header */}
                    <div className="sticky top-0 z-10 bg-gray-900/95 backdrop-blur-sm border-b border-gray-800 px-5 py-4">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center border border-primary/20">
                            <Icon icon="solar:user-bold-duotone" className="text-2xl text-primary" />
                          </div>
                          <div>
                            <Dialog.Title className="text-lg font-bold text-white font-mono">
                              {client.email}
                            </Dialog.Title>
                            {client.country_code && (
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <Icon icon={`circle-flags:${client.country_code.toLowerCase()}`} className="text-base" />
                                <span className="text-xs text-gray-400">{client.country || client.country_code}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={onClose}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-gray-300 hover:bg-gray-800 transition-colors"
                        >
                          <Icon icon="solar:close-circle-bold" className="text-xl" />
                        </button>
                      </div>
                      
                      {/* Status badges */}
                      <div className="flex gap-2 mt-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium capitalize border ${getStatusColor(client.subscription_status)}`}>
                          {client.subscription_status}
                        </span>
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium capitalize bg-primary/20 text-primary border border-primary/30">
                          {client.plan_type}
                        </span>
                        {client.onboarded && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-green-500/20 text-green-400 border border-green-500/30">
                            Onboarded
                          </span>
                        )}
                        {client.onboarded === false && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                            Not Onboarded
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 px-5 py-5 space-y-6">
                          
                      {/* Quick Stats */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-gray-800/50 border border-gray-700/50">
                          <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">Joined</p>
                          <p className="text-sm font-semibold text-white">{formatDate(client.created_at)}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-gray-800/50 border border-gray-700/50">
                          <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">Onboarded</p>
                          <p className="text-sm font-semibold text-white">{client.onboarded ? 'Yes' : 'No'}</p>
                        </div>
                        {client.stripe_customer_id && (
                          <div className="col-span-2 p-3 rounded-xl bg-gray-800/50 border border-gray-700/50">
                            <p className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">Stripe Customer</p>
                            <p className="text-xs font-mono text-white truncate">{client.stripe_customer_id}</p>
                          </div>
                        )}
                      </div>

                      {/* Usage Stats */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <Icon icon="solar:chart-2-bold-duotone" className="text-lg text-primary" />
                          <h3 className="text-sm font-semibold text-white">Usage</h3>
                        </div>
                        <div className="space-y-3">
                          {usageItems.map((item) => {
                            const percentage = item.limit > 0 ? Math.min((item.used / item.limit) * 100, 100) : 0
                            const isOverLimit = item.limit > 0 && item.used >= item.limit
                            return (
                              <div key={item.label} className="p-3 rounded-xl bg-gray-800/30 border border-gray-700/30">
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    <Icon icon={item.icon} className={`text-base ${
                                      item.color === 'blue' ? 'text-blue-400' :
                                      item.color === 'purple' ? 'text-purple-400' :
                                      'text-amber-400'
                                    }`} />
                                    <span className="text-xs font-medium text-gray-300">{item.label}</span>
                                  </div>
                                  <span className={`text-xs font-bold ${isOverLimit ? 'text-red-400' : 'text-gray-300'}`}>
                                    {item.used.toLocaleString()} / {item.limit > 0 ? item.limit.toLocaleString() : '∞'}
                                  </span>
                                </div>
                                {item.limit > 0 && (
                                  <div className="w-full h-1.5 rounded-full bg-gray-700 overflow-hidden">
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
                      </div>

                      {/* Affiliate Info */}
                      {client.affiliate && (
                        <div className="p-3 rounded-xl bg-gray-800/50 border border-gray-700/50">
                          <div className="flex items-center gap-2 mb-2">
                            <Icon icon="solar:user-hand-up-bold-duotone" className="text-lg text-primary" />
                            <p className="text-[10px] uppercase tracking-wider text-gray-500">Referred by</p>
                          </div>
                          <p className="text-sm font-semibold text-white">{client.affiliate.name}</p>
                          <p className="text-xs text-gray-400">{client.affiliate.email}</p>
                          {client.affiliate.commission_rate != null && (
                            <p className="text-xs text-gray-500 mt-1">{(client.affiliate.commission_rate * 100).toFixed(0)}% commission</p>
                          )}
                        </div>
                      )}

                      {/* Billing History */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <Icon icon="solar:bill-list-bold-duotone" className="text-lg text-primary" />
                          <h3 className="text-sm font-semibold text-white">Billing History</h3>
                        </div>
                        
                        {billingLoading ? (
                          <div className="space-y-2">
                            {[1, 2, 3].map((i) => (
                              <div key={i} className="p-3 rounded-xl bg-gray-800/30 border border-gray-700/30 animate-pulse">
                                <div className="flex justify-between">
                                    <div className="space-y-2">
                                    <div className="h-4 w-16 bg-gray-700 rounded" />
                                    <div className="h-3 w-24 bg-gray-700/50 rounded" />
                                  </div>
                                  <div className="h-4 w-12 bg-gray-700 rounded" />
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : billingHistory.length > 0 ? (
                          <div className="space-y-2">
                            {billingHistory.map((bill) => (
                              <div key={bill.id} className="p-3 rounded-xl bg-gray-800/30 border border-gray-700/30 hover:border-gray-600/50 transition-colors">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                    <div className="w-8 h-8 rounded-lg bg-gray-700/50 flex items-center justify-center flex-shrink-0">
                                    <Icon 
                                        icon={getPaymentMethodIcon(bill.paymentMethod || bill.source || '')} 
                                        className="text-base text-gray-400" 
                                    />
                                  </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-2">
                                        <span className={`text-sm font-bold ${getPaymentStatusColor(bill.status)}`}>
                                          {(bill.status === 'refunded' || bill.type === 'refund') ? '-' : ''}
                                          ${typeof bill.amount === 'number' ? bill.amount.toFixed(2) : '0.00'}
                                          </span>
                                        {bill.cardLast4 && (
                                          <span className="text-[10px] text-gray-500">•••• {bill.cardLast4}</span>
                                        )}
                                      </div>
                                      <p className="text-xs text-gray-500 truncate">{bill.plan}</p>
                                      <p className="text-[10px] text-gray-600">{formatDateTime(bill.date)}</p>
                                    </div>
                                  </div>
                                  {bill.receiptUrl && (
                                    <a 
                                      href={bill.receiptUrl} 
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                      className="text-[10px] text-primary hover:underline flex-shrink-0"
                                    >
                                      Receipt
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                            </div>
                        ) : (
                          <div className="text-center py-8 text-gray-500">
                            <Icon icon="solar:bill-cross-bold-duotone" className="text-3xl mx-auto mb-2 opacity-50" />
                            <p className="text-xs">No billing history</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
            </div>
          </div>
        </Dialog>
      </Transition>
  )
}
