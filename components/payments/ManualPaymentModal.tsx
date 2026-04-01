'use client'

import { Fragment, useState, useEffect } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { Icon } from '@iconify/react'
import { useAffiliateStore } from '@/store/affiliateStore'
import { useToastStore } from '@/store/toastStore'
import Image from 'next/image'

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

interface ManualPaymentModalProps {
  isOpen: boolean
  onClose: () => void
  transaction: ManualTransaction | null
  initialAction?: 'review' | 'approve' | 'reject'
  onActionComplete: () => void
}

const PLAN_TOKENS: Record<string, number> = {
  starter: 1000,
  advanced: 5000,
  professional: 20000,
  enterprise: 70000,
}

const PLAN_COLORS: Record<string, string> = {
  starter: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  advanced: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  professional: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  enterprise: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
}

const METHOD_CONFIG: Record<string, { image?: string; icon?: string; label: string; color: string }> = {
  redotpay: { image: '/images/Payment_methods/RedotPay.png', label: 'RedotPay', color: 'text-red-500' },
  bank_transfer: { icon: 'solar:bank-bold-duotone', label: 'Bank Transfer', color: 'text-blue-500' },
}

export default function ManualPaymentModal({
  isOpen,
  onClose,
  transaction,
  initialAction = 'review',
  onActionComplete,
}: ManualPaymentModalProps) {
  const { token } = useAffiliateStore()
  const { addToast } = useToastStore()

  const [approving, setApproving] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [showRejectForm, setShowRejectForm] = useState(false)
  const [showApproveConfirm, setShowApproveConfirm] = useState(false)
  const [adminNotes, setAdminNotes] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [approvalResult, setApprovalResult] = useState<any>(null)

  useEffect(() => {
    if (!isOpen) {
      setShowRejectForm(false)
      setShowApproveConfirm(false)
      setAdminNotes('')
      setRejectReason('')
      setApprovalResult(null)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    if (initialAction === 'approve') {
      setShowApproveConfirm(true)
      setShowRejectForm(false)
    } else if (initialAction === 'reject') {
      setShowRejectForm(true)
      setShowApproveConfirm(false)
    } else {
      setShowApproveConfirm(false)
      setShowRejectForm(false)
    }
  }, [isOpen, initialAction])

  if (!transaction) return null

  const method = transaction.paymentMethodType || transaction.metadata?.paymentMethod
  const methodInfo = METHOD_CONFIG[method || '']
  const planType = transaction.metadata?.planDetails?.planType || transaction.metadata?.planName || 'unknown'
  const billingCycle = transaction.metadata?.planDetails?.billingCycle || 'monthly'
  const bonusTokens = PLAN_TOKENS[planType] || 0
  const orgName = transaction.subscription?.organization?.name || 'Unknown Org'
  const currentTokens = transaction.subscription?.organization?.aiTokens || 0

  const handleApprove = async () => {
    if (!token) return
    setApproving(true)
    try {
      const response = await fetch(`/api/admin/manual-payments/${transaction.id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ adminNotes: adminNotes || undefined }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to approve payment')
      }

      setApprovalResult(data.data)
      addToast({ type: 'success', message: `Payment approved! ${orgName}'s plan activated.` })
      onActionComplete()
    } catch (err: any) {
      addToast({ type: 'error', message: err.message || 'Failed to approve payment' })
    } finally {
      setApproving(false)
      setShowApproveConfirm(false)
    }
  }

  const handleReject = async () => {
    if (!token || !rejectReason.trim()) return
    setRejecting(true)
    try {
      const response = await fetch(`/api/admin/manual-payments/${transaction.id}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: rejectReason }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to reject payment')
      }

      addToast({ type: 'success', message: 'Payment rejected.' })
      onActionComplete()
      onClose()
    } catch (err: any) {
      addToast({ type: 'error', message: err.message || 'Failed to reject payment' })
    } finally {
      setRejecting(false)
    }
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    addToast({ type: 'success', message: `${label} copied` })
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
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-hidden">
          <div className="absolute inset-0 overflow-hidden">
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full">
              <Transition.Child
                as={Fragment}
                enter="transform transition ease-in-out duration-300"
                enterFrom="translate-x-full"
                enterTo="translate-x-0"
                leave="transform transition ease-in-out duration-300"
                leaveFrom="translate-x-0"
                leaveTo="translate-x-full"
              >
                <Dialog.Panel className="pointer-events-auto w-screen max-w-md">
                  <div className="flex h-full flex-col bg-white dark:bg-gray-900 shadow-2xl">
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-yellow-500/10 rounded-xl">
                          <Icon icon="solar:clock-circle-bold-duotone" className="text-xl text-yellow-500" />
                        </div>
                        <div>
                          <Dialog.Title className="text-lg font-bold text-gray-900 dark:text-white">
                            Manual Payment
                          </Dialog.Title>
                          <p className="text-xs text-gray-500">#{transaction.id}</p>
                        </div>
                      </div>
                      <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-all"
                      >
                        <Icon icon="solar:close-circle-bold" className="text-2xl" />
                      </button>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                      {/* Approval Result */}
                      {approvalResult && (
                        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4 space-y-3">
                          <div className="flex items-center gap-2">
                            <Icon icon="solar:check-circle-bold" className="text-2xl text-green-500" />
                            <span className="font-semibold text-green-800 dark:text-green-300">Payment Approved</span>
                          </div>
                          {approvalResult.subscription && (
                            <div className="text-sm space-y-1 text-green-700 dark:text-green-400">
                              <p>Plan: <span className="font-medium capitalize">{approvalResult.subscription.planType}</span> ({approvalResult.subscription.billingCycle})</p>
                              <p>Period: {formatDate(approvalResult.subscription.currentPeriodStart)} - {formatDate(approvalResult.subscription.currentPeriodEnd)}</p>
                            </div>
                          )}
                          {approvalResult.bonusTokensAdded > 0 && (
                            <div className="flex items-center gap-2 text-sm">
                              <Icon icon="solar:stars-bold-duotone" className="text-yellow-500" />
                              <span className="text-green-700 dark:text-green-400">
                                +{approvalResult.bonusTokensAdded.toLocaleString()} tokens added (balance: {approvalResult.newTokenBalance?.toLocaleString()})
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Amount */}
                      <div className="text-center pb-5 border-b border-gray-200 dark:border-gray-700">
                        <div className="text-4xl font-bold text-gray-900 dark:text-white">
                          ${transaction.amount.toFixed(2)}
                        </div>
                        <span className="text-sm text-gray-500 uppercase">{transaction.currency}</span>
                        <div className="mt-3">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 capitalize">
                            {transaction.status}
                          </span>
                        </div>
                      </div>

                      {/* Organization */}
                      <div>
                        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Organization</h3>
                        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Name</span>
                            <span className="font-medium text-gray-900 dark:text-white">{orgName}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Current Tokens</span>
                            <span className="font-medium text-gray-900 dark:text-white">{currentTokens.toLocaleString()}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Subscription</span>
                            <span className={`font-medium capitalize ${
                              transaction.subscription?.status === 'active' 
                                ? 'text-green-600 dark:text-green-400' 
                                : 'text-yellow-600 dark:text-yellow-400'
                            }`}>
                              {transaction.subscription?.status || 'N/A'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Payment Details */}
                      <div>
                        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Payment Info</h3>
                        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Method</span>
                            <div className="flex items-center gap-2">
                              {methodInfo?.image ? (
                                <Image src={methodInfo.image} alt={methodInfo.label} width={20} height={20} className="object-contain" />
                              ) : methodInfo?.icon ? (
                                <Icon icon={methodInfo.icon} className={`text-lg ${methodInfo.color}`} />
                              ) : null}
                              <span className="font-medium text-gray-900 dark:text-white">{methodInfo?.label || method || 'Unknown'}</span>
                            </div>
                          </div>

                          {transaction.metadata?.manualTransactionId && (
                            <div className="flex items-center justify-between">
                              <span className="text-gray-600 dark:text-gray-400">Transaction ID</span>
                              <button
                                onClick={() => copyToClipboard(transaction.metadata.manualTransactionId!, 'Transaction ID')}
                                className="flex items-center gap-1.5 group"
                              >
                                <span className="font-mono text-sm text-gray-900 dark:text-white max-w-[180px] truncate">
                                  {transaction.metadata.manualTransactionId}
                                </span>
                                <Icon icon="solar:copy-linear" className="text-sm text-gray-400 opacity-0 group-hover:opacity-100" />
                              </button>
                            </div>
                          )}

                          <div className="flex items-center justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Submitted</span>
                            <span className="text-sm text-gray-900 dark:text-white">
                              {formatDate(transaction.metadata?.submittedAt || transaction.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Plan Details */}
                      <div>
                        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Plan</h3>
                        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Plan Type</span>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${PLAN_COLORS[planType] || 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'}`}>
                              {planType}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Billing Cycle</span>
                            <span className="font-medium text-gray-900 dark:text-white capitalize">{billingCycle}</span>
                          </div>
                          {bonusTokens > 0 && (
                            <div className="flex items-center justify-between">
                              <span className="text-gray-600 dark:text-gray-400">Bonus Tokens</span>
                              <div className="flex items-center gap-1.5">
                                <Icon icon="solar:stars-bold-duotone" className="text-yellow-500" />
                                <span className="font-medium text-yellow-600 dark:text-yellow-400">+{bonusTokens.toLocaleString()}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Notes */}
                      {transaction.notes && (
                        <div>
                          <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Notes</h3>
                          <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4">
                            <p className="text-sm text-gray-700 dark:text-gray-300">{transaction.notes}</p>
                          </div>
                        </div>
                      )}

                      {/* Approve Confirmation */}
                      {showApproveConfirm && !approvalResult && (
                        <div className="bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800 rounded-xl p-4 space-y-3">
                          <div className="flex items-center gap-2 text-green-800 dark:text-green-300">
                            <Icon icon="solar:check-circle-bold-duotone" className="text-xl" />
                            <span className="font-semibold">Confirm Approval</span>
                          </div>
                          <p className="text-sm text-green-700 dark:text-green-400">
                            This will activate <span className="font-semibold capitalize">{planType}</span> plan for <span className="font-semibold">{orgName}</span> and add <span className="font-semibold">{bonusTokens.toLocaleString()}</span> bonus tokens.
                          </p>
                          <div>
                            <label className="text-sm text-gray-600 dark:text-gray-400 block mb-1">Admin Notes (optional)</label>
                            <input
                              type="text"
                              value={adminNotes}
                              onChange={(e) => setAdminNotes(e.target.value)}
                              placeholder="e.g. Verified on RedotPay dashboard"
                              className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-green-500/50 focus:border-green-500 outline-none"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={handleApprove}
                              disabled={approving}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-medium rounded-xl transition-colors"
                            >
                              {approving ? (
                                <Icon icon="svg-spinners:ring-resize" className="text-lg" />
                              ) : (
                                <Icon icon="solar:check-circle-bold" className="text-lg" />
                              )}
                              {approving ? 'Approving...' : 'Confirm Approve'}
                            </button>
                            <button
                              onClick={() => setShowApproveConfirm(false)}
                              className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Reject Form */}
                      {showRejectForm && (
                        <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800 rounded-xl p-4 space-y-3">
                          <div className="flex items-center gap-2 text-red-800 dark:text-red-300">
                            <Icon icon="solar:close-circle-bold-duotone" className="text-xl" />
                            <span className="font-semibold">Reject Payment</span>
                          </div>
                          <div>
                            <label className="text-sm text-gray-600 dark:text-gray-400 block mb-1">Reason (required)</label>
                            <textarea
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="e.g. Could not verify transaction ID on dashboard"
                              rows={3}
                              className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:ring-2 focus:ring-red-500/50 focus:border-red-500 outline-none resize-none"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={handleReject}
                              disabled={rejecting || !rejectReason.trim()}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-medium rounded-xl transition-colors"
                            >
                              {rejecting ? (
                                <Icon icon="svg-spinners:ring-resize" className="text-lg" />
                              ) : (
                                <Icon icon="solar:close-circle-bold" className="text-lg" />
                              )}
                              {rejecting ? 'Rejecting...' : 'Confirm Reject'}
                            </button>
                            <button
                              onClick={() => { setShowRejectForm(false); setRejectReason('') }}
                              className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    {transaction.status === 'pending' && !approvalResult && !showApproveConfirm && !showRejectForm && (
                      <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex gap-3">
                        <button
                          onClick={() => setShowRejectForm(true)}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-medium"
                        >
                          <Icon icon="solar:close-circle-bold-duotone" className="text-lg" />
                          Reject
                        </button>
                        <button
                          onClick={() => setShowApproveConfirm(true)}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl transition-colors font-medium"
                        >
                          <Icon icon="solar:check-circle-bold" className="text-lg" />
                          Approve
                        </button>
                      </div>
                    )}

                    {/* Close button for already-processed or after approval */}
                    {(transaction.status !== 'pending' || approvalResult) && (
                      <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
                        <button
                          onClick={onClose}
                          className="w-full px-4 py-2.5 bg-primary text-white rounded-xl hover:bg-primary/90 transition-all font-medium"
                        >
                          Close
                        </button>
                      </div>
                    )}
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
