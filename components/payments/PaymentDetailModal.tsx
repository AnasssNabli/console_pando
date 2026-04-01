'use client'

import { Fragment, useState, useEffect } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { Icon } from '@iconify/react'
import { useAffiliateStore } from '@/store/affiliateStore'
import { useToastStore } from '@/store/toastStore'
import Image from 'next/image'

// WhatsApp Options Modal Component
function WhatsAppOptionsModal({ 
  isOpen, 
  onClose, 
  phoneNumber 
}: { 
  isOpen: boolean
  onClose: () => void
  phoneNumber: string 
}) {
  const cleanNumber = phoneNumber.replace(/[^0-9]/g, '')
  
  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[60]" onClose={onClose}>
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
              <Dialog.Panel className="w-full max-w-sm transform overflow-hidden rounded-2xl bg-gray-900 border border-gray-700 p-6 shadow-xl transition-all">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-500/20 rounded-xl">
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

                <p className="text-gray-400 text-sm mb-2">Choose how to open WhatsApp for</p>
                <p className="text-white font-semibold mb-6">+{cleanNumber}</p>

                <div className="space-y-3">
                  {/* Mobile App Option */}
                  <a
                    href={`https://wa.me/${cleanNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onClose}
                    className="flex items-center justify-between p-4 bg-green-500/10 border border-green-500/30 rounded-xl hover:bg-green-500/20 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-500 rounded-lg">
                        <Icon icon="solar:smartphone-bold" className="text-xl text-white" />
                      </div>
                      <div>
                        <p className="font-medium text-white">Mobile App</p>
                        <p className="text-sm text-gray-400">wa.me</p>
                      </div>
                    </div>
                    <Icon icon="solar:arrow-right-linear" className="text-xl text-green-500 group-hover:translate-x-1 transition-transform" />
                  </a>

                  {/* WhatsApp Web Option */}
                  <a
                    href={`https://web.whatsapp.com/send?phone=${cleanNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onClose}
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
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}

interface PaymentDetail {
  id: string
  customer_name: string | null
  customer_email: string | null
  customer_country: string | null
  customer_country_code: string | null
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
  status: string
  type: string
  description: string | null
  organization_id: number | null
  client_id: string | null
  external_id: string | null
  metadata: any
  raw_payload: any
  created_at: string
  updated_at: string
  cardIssuer?: string | null
  organization?: {
    id: number
    name: string
    contactEmail: string | null
  } | null
  client?: {
    id: string
    email: string
    name: string | null
    whatsapp: string | null
    country: string | null
    country_code: string | null
  } | null
  paymentMethodConfig?: {
    name: string
    icon: string | null
  } | null
}

interface PaymentDetailModalProps {
  isOpen: boolean
  onClose: () => void
  paymentId: string | null
}

const PAYMENT_METHOD_ICONS: Record<string, { icon?: string; image?: string; label: string }> = {
  stripe: { icon: 'logos:stripe', label: 'Stripe' },
  redotpay: { image: '/images/Payment_methods/RedotPay.png', label: 'RedotPay' },
  binance: { image: '/images/Payment_methods/Binance.png', label: 'Binance' },
  cih_bank: { image: '/images/Payment_methods/CIH.png', label: 'CIH Bank' },
  paypal: { icon: 'logos:paypal', label: 'PayPal' },
}

const CARD_BRAND_ICONS: Record<string, string> = {
  visa: 'logos:visa',
  mastercard: 'logos:mastercard',
  amex: 'logos:amex',
  discover: 'logos:discover',
}

const STATUS_COLORS: Record<string, string> = {
  succeeded: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  failed: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  refunded: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  disputed: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
}

export default function PaymentDetailModal({ isOpen, onClose, paymentId }: PaymentDetailModalProps) {
  const { token } = useAffiliateStore()
  const { addToast } = useToastStore()
  const [payment, setPayment] = useState<PaymentDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [showRawPayload, setShowRawPayload] = useState(false)
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false)

  useEffect(() => {
    if (isOpen && paymentId && token) {
      loadPayment()
    }
  }, [isOpen, paymentId, token])

  useEffect(() => {
    if (!isOpen) {
      setPayment(null)
      setShowRawPayload(false)
    }
  }, [isOpen])

  const loadPayment = async () => {
    if (!paymentId || !token) return

    setLoading(true)
    try {
      const response = await fetch(`/api/admin/payments/${paymentId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) throw new Error('Failed to load payment')

      const data = await response.json()
      if (data.success) {
        setPayment(data.payment)
      } else {
        throw new Error(data.error)
      }
    } catch (err: any) {
      console.error('Error loading payment:', err)
      addToast({ type: 'error', message: err.message || 'Failed to load payment details' })
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }

  const formatCurrency = (amount: number) => amount.toFixed(2)

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    addToast({ type: 'success', message: `${label} copied to clipboard` })
  }

  const renderPaymentMethodIcon = (method: string) => {
    const config = PAYMENT_METHOD_ICONS[method]
    if (!config) return <Icon icon="solar:wallet-bold-duotone" className="text-2xl text-gray-500" />

    if (config.image) {
      return <Image src={config.image} alt={config.label} width={28} height={28} className="object-contain" />
    }
    if (config.icon) {
      return <Icon icon={config.icon} className="text-2xl" />
    }
    return <Icon icon="solar:wallet-bold-duotone" className="text-2xl text-gray-500" />
  }

  const renderCountryFlag = (code: string | null) => {
    if (!code) return <Icon icon="solar:earth-bold-duotone" className="text-xl text-gray-400" />
    return <Icon icon={`circle-flags:${code.toLowerCase()}`} className="text-xl" />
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
            <div className="pointer-events-none fixed inset-y-0 left-0 flex max-w-full">
              <Transition.Child
                as={Fragment}
                enter="transform transition ease-in-out duration-300"
                enterFrom="-translate-x-full"
                enterTo="translate-x-0"
                leave="transform transition ease-in-out duration-300"
                leaveFrom="translate-x-0"
                leaveTo="-translate-x-full"
              >
                <Dialog.Panel className="pointer-events-auto w-screen max-w-md">
                  <div className="flex h-full flex-col bg-white dark:bg-gray-900 shadow-2xl">
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                      <Dialog.Title className="text-lg font-bold text-gray-900 dark:text-white">
                        Payment Details
                      </Dialog.Title>
                      <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-all"
                      >
                        <Icon icon="solar:close-circle-bold" className="text-2xl" />
                      </button>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto">
                      {loading ? (
                        <div className="flex items-center justify-center h-64">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                        </div>
                      ) : payment ? (
                        <div className="p-6 space-y-6">
                          {/* Amount Section */}
                          <div className="text-center pb-6 border-b border-gray-200 dark:border-gray-700">
                            <div className={`text-4xl font-bold ${payment.type === 'refund' ? 'text-orange-600 dark:text-orange-400' : 'text-gray-900 dark:text-white'}`}>
                              {payment.type === 'refund' ? '-' : ''}${formatCurrency(payment.amount_usd)}
                            </div>
                            {payment.currency !== 'USD' && (
                              <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                {payment.currency} {formatCurrency(payment.amount)}
                              </div>
                            )}
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium capitalize mt-3 ${STATUS_COLORS[payment.status] || 'bg-gray-100 text-gray-800'}`}>
                              {payment.status}
                            </span>
                          </div>

                          {/* Customer Section */}
                          <div>
                            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Customer</h3>
                            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  {/* Prioritize client's country over Stripe's country */}
                                  {renderCountryFlag(payment.client?.country_code || payment.customer_country_code)}
                                  <div>
                                    <div className="font-medium text-gray-900 dark:text-white">
                                      {payment.customer_name || 'Unknown'}
                                    </div>
                                    <div className="text-sm text-gray-500 dark:text-gray-400">
                                      {payment.client?.country || payment.customer_country || '—'}
                                    </div>
                                  </div>
                                </div>
                              </div>
                              {payment.customer_email && (
                                <button
                                  onClick={() => copyToClipboard(payment.customer_email!, 'Email')}
                                  className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-primary transition-colors group w-full"
                                >
                                  <Icon icon="solar:letter-bold-duotone" className="text-lg" />
                                  <span className="font-mono truncate">{payment.customer_email}</span>
                                  <Icon icon="solar:copy-linear" className="text-sm opacity-0 group-hover:opacity-100 ml-auto" />
                                </button>
                              )}
                              {payment.client?.whatsapp && (
                                <button
                                  onClick={() => setShowWhatsAppModal(true)}
                                  className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400 hover:text-green-500 transition-colors group w-full"
                                >
                                  <Icon icon="logos:whatsapp-icon" className="text-lg" />
                                  <span className="font-mono truncate">{payment.client.whatsapp}</span>
                                  <Icon icon="solar:arrow-right-up-linear" className="text-sm opacity-0 group-hover:opacity-100 ml-auto" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Amount Breakdown */}
                          <div>
                            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Amount Breakdown</h3>
                            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-2">
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Gross</span>
                                <span className="font-medium text-gray-900 dark:text-white">${formatCurrency(payment.amount_usd)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Fees</span>
                                <span className="font-medium text-red-600 dark:text-red-400">-${formatCurrency(payment.fee_usd)}</span>
                              </div>
                              <div className="flex justify-between pt-2 border-t border-gray-200 dark:border-gray-700">
                                <span className="font-semibold text-gray-900 dark:text-white">Net</span>
                                <span className="font-bold text-primary">${formatCurrency(payment.net_amount_usd)}</span>
                              </div>
                            </div>
                          </div>

                          {/* Failure Reason (if failed) */}
                          {payment.status === 'failed' && payment.raw_payload && (
                            <div>
                              <h3 className="text-sm font-semibold text-red-500 dark:text-red-400 uppercase mb-3">Failure Reason</h3>
                              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 space-y-2">
                                {payment.raw_payload.failure_message && (
                                  <div className="flex items-start gap-2">
                                    <Icon icon="solar:danger-triangle-bold" className="text-red-500 text-lg mt-0.5" />
                                    <span className="text-red-800 dark:text-red-300 font-medium">
                                      {payment.raw_payload.failure_message}
                                    </span>
                                  </div>
                                )}
                                {payment.raw_payload.failure_code && (
                                  <div className="flex justify-between text-sm">
                                    <span className="text-red-600 dark:text-red-400">Error Code</span>
                                    <span className="font-mono text-red-800 dark:text-red-300">
                                      {payment.raw_payload.failure_code}
                                    </span>
                                  </div>
                                )}
                                {payment.raw_payload.outcome?.reason && (
                                  <div className="flex justify-between text-sm">
                                    <span className="text-red-600 dark:text-red-400">Outcome Reason</span>
                                    <span className="text-red-800 dark:text-red-300 capitalize">
                                      {payment.raw_payload.outcome.reason.replace(/_/g, ' ')}
                                    </span>
                                  </div>
                                )}
                                {payment.raw_payload.outcome?.seller_message && (
                                  <div className="text-sm text-red-700 dark:text-red-400 mt-2 pt-2 border-t border-red-200 dark:border-red-800">
                                    {payment.raw_payload.outcome.seller_message}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Payment Method */}
                          <div>
                            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Payment Method</h3>
                            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-3">
                              <div className="flex items-center gap-3">
                                {renderPaymentMethodIcon(payment.payment_method)}
                              </div>
                              
                              {/* Card Details */}
                              {payment.raw_payload?.payment_method_details?.card && (
                                <div className="pt-3 border-t border-gray-200 dark:border-gray-700 space-y-2">
                                  {/* Card Brand & Last4 */}
                                  <div className="flex items-center gap-2">
                                    {payment.card_brand && CARD_BRAND_ICONS[payment.card_brand.toLowerCase()] && (
                                      <Icon icon={CARD_BRAND_ICONS[payment.card_brand.toLowerCase()]} className="text-2xl" />
                                    )}
                                    {payment.card_last4 && (
                                      <span className="font-mono text-gray-600 dark:text-gray-300">•••• {payment.card_last4}</span>
                                    )}
                                  </div>
                                  
                                  {/* Card Expiry */}
                                  {payment.raw_payload.payment_method_details.card.exp_month && (
                                    <div className="flex justify-between text-sm">
                                      <span className="text-gray-600 dark:text-gray-400">Expiry</span>
                                      <span className="text-gray-900 dark:text-white">
                                        {String(payment.raw_payload.payment_method_details.card.exp_month).padStart(2, '0')} / {payment.raw_payload.payment_method_details.card.exp_year}
                                      </span>
                                    </div>
                                  )}
                                  
                                  {/* Card Country */}
                                  {payment.raw_payload.payment_method_details.card.country && (
                                    <div className="flex justify-between text-sm">
                                      <span className="text-gray-600 dark:text-gray-400">Card Country</span>
                                      <div className="flex items-center gap-2">
                                        <Icon icon={`circle-flags:${payment.raw_payload.payment_method_details.card.country.toLowerCase()}`} className="text-base" />
                                        <span className="text-gray-900 dark:text-white">
                                          {payment.raw_payload.payment_method_details.card.country}
                                        </span>
                                      </div>
                                    </div>
                                  )}
                                  
                                  {/* Network */}
                                  {payment.raw_payload.payment_method_details.card.network && (
                                    <div className="flex justify-between text-sm">
                                      <span className="text-gray-600 dark:text-gray-400">Network</span>
                                      <span className="text-gray-900 dark:text-white capitalize">
                                        {payment.raw_payload.payment_method_details.card.network}
                                      </span>
                                    </div>
                                  )}
                                  
                                  {/* Funding Type */}
                                  {payment.raw_payload.payment_method_details.card.funding && (
                                    <div className="flex justify-between text-sm">
                                      <span className="text-gray-600 dark:text-gray-400">Card Type</span>
                                      <span className="text-gray-900 dark:text-white capitalize">
                                        {payment.raw_payload.payment_method_details.card.funding} card
                                      </span>
                                    </div>
                                  )}
                                  
                                  {/* Authorization Code */}
                                  {payment.raw_payload.payment_method_details.card.authorization_code && (
                                    <div className="flex justify-between text-sm">
                                      <span className="text-gray-600 dark:text-gray-400">Auth Code</span>
                                      <span className="font-mono text-gray-900 dark:text-white">
                                        {payment.raw_payload.payment_method_details.card.authorization_code}
                                      </span>
                                    </div>
                                  )}
                                  
                                  {/* Bank/Issuer - only shown if available */}
                                  {(payment.raw_payload.payment_method_details.card.issuer || payment.cardIssuer) && (
                                    <div className="flex justify-between text-sm">
                                      <span className="text-gray-600 dark:text-gray-400">Bank/Issuer</span>
                                      <span className="text-gray-900 dark:text-white font-medium">
                                        {payment.raw_payload.payment_method_details.card.issuer || payment.cardIssuer}
                                      </span>
                                    </div>
                                  )}
                                  
                                  {/* Fingerprint */}
                                  {payment.raw_payload.payment_method_details.card.fingerprint && (
                                    <button
                                      onClick={() => copyToClipboard(payment.raw_payload.payment_method_details.card.fingerprint, 'Card fingerprint')}
                                      className="flex justify-between text-sm w-full group"
                                    >
                                      <span className="text-gray-600 dark:text-gray-400">Fingerprint</span>
                                      <span className="font-mono text-xs text-gray-900 dark:text-white flex items-center gap-1">
                                        {payment.raw_payload.payment_method_details.card.fingerprint}
                                        <Icon icon="solar:copy-linear" className="text-sm opacity-0 group-hover:opacity-100" />
                                      </span>
                                    </button>
                                  )}
                                </div>
                              )}
                              
                              {/* Link Payment Details */}
                              {payment.raw_payload?.payment_method_details?.link && (
                                <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
                                  <div className="flex items-center gap-2">
                                    <Icon icon="solar:link-bold" className="text-lg text-green-500" />
                                    <span className="text-gray-900 dark:text-white">Stripe Link Payment</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Transaction Details */}
                          <div>
                            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Transaction</h3>
                            <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-3">
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Type</span>
                                <span className="font-medium text-gray-900 dark:text-white capitalize">
                                  {payment.type === 'token_topup' ? 'Token Top-up' : payment.type}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Date</span>
                                <span className="text-sm text-gray-900 dark:text-white">{formatDate(payment.created_at)}</span>
                              </div>
                              {payment.external_id && (
                                <button
                                  onClick={() => copyToClipboard(payment.external_id!, 'Transaction ID')}
                                  className="flex items-center justify-between w-full group"
                                >
                                  <span className="text-gray-600 dark:text-gray-400">ID</span>
                                  <span className="font-mono text-xs text-gray-900 dark:text-white flex items-center gap-1">
                                    {payment.external_id.slice(0, 20)}...
                                    <Icon icon="solar:copy-linear" className="text-sm opacity-0 group-hover:opacity-100" />
                                  </span>
                                </button>
                              )}
                              {payment.description && (
                                <div>
                                  <span className="text-gray-600 dark:text-gray-400 text-sm">Description</span>
                                  <p className="text-sm text-gray-900 dark:text-white mt-1">{payment.description}</p>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Risk & Outcome */}
                          {payment.raw_payload?.outcome && (
                            <div>
                              <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Risk Analysis</h3>
                              <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-2">
                                {payment.raw_payload.outcome.network_status && (
                                  <div className="flex justify-between text-sm">
                                    <span className="text-gray-600 dark:text-gray-400">Network Status</span>
                                    <span className={`font-medium capitalize ${
                                      payment.raw_payload.outcome.network_status === 'approved_by_network' 
                                        ? 'text-green-600 dark:text-green-400' 
                                        : 'text-red-600 dark:text-red-400'
                                    }`}>
                                      {payment.raw_payload.outcome.network_status.replace(/_/g, ' ')}
                                    </span>
                                  </div>
                                )}
                                {payment.raw_payload.outcome.risk_level && (
                                  <div className="flex justify-between text-sm">
                                    <span className="text-gray-600 dark:text-gray-400">Risk Level</span>
                                    <span className={`font-medium capitalize ${
                                      payment.raw_payload.outcome.risk_level === 'normal' 
                                        ? 'text-green-600 dark:text-green-400' 
                                        : payment.raw_payload.outcome.risk_level === 'elevated'
                                        ? 'text-yellow-600 dark:text-yellow-400'
                                        : 'text-red-600 dark:text-red-400'
                                    }`}>
                                      {payment.raw_payload.outcome.risk_level}
                                    </span>
                                  </div>
                                )}
                                {payment.raw_payload.outcome.risk_score !== undefined && (
                                  <div className="flex justify-between text-sm">
                                    <span className="text-gray-600 dark:text-gray-400">Risk Score</span>
                                    <span className="font-medium text-gray-900 dark:text-white">
                                      {payment.raw_payload.outcome.risk_score}
                                    </span>
                                  </div>
                                )}
                                {payment.raw_payload.outcome.type && (
                                  <div className="flex justify-between text-sm">
                                    <span className="text-gray-600 dark:text-gray-400">Outcome Type</span>
                                    <span className="text-gray-900 dark:text-white capitalize">
                                      {payment.raw_payload.outcome.type.replace(/_/g, ' ')}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Organization / Client */}
                          {(payment.organization || payment.client) && (
                            <div>
                              <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">References</h3>
                              <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-3">
                                {payment.organization && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400">Organization</span>
                                    <span className="font-medium text-gray-900 dark:text-white">{payment.organization.name}</span>
                                  </div>
                                )}
                                {payment.client && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400">Client</span>
                                    <span className="font-medium text-gray-900 dark:text-white">{payment.client.name || payment.client.email}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Metadata */}
                          {payment.metadata && Object.keys(payment.metadata).length > 0 && (
                            <div>
                              <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Metadata</h3>
                              <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-2">
                                {Object.entries(payment.metadata).map(([key, value]) => (
                                  <div key={key} className="flex justify-between">
                                    <span className="text-gray-600 dark:text-gray-400 text-sm">{key}</span>
                                    <span className="font-mono text-sm text-gray-900 dark:text-white truncate max-w-[200px]">
                                      {String(value)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Raw Payload (Collapsible) */}
                          {payment.raw_payload && (
                            <div>
                              <button
                                onClick={() => setShowRawPayload(!showRawPayload)}
                                className="flex items-center gap-2 text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase hover:text-primary transition-colors"
                              >
                                <Icon
                                  icon={showRawPayload ? 'solar:alt-arrow-down-bold' : 'solar:alt-arrow-right-bold'}
                                  className="text-base"
                                />
                                Raw Payload
                              </button>
                              {showRawPayload && (
                                <div className="mt-3 bg-gray-900 dark:bg-gray-950 rounded-xl p-4 overflow-x-auto">
                                  <pre className="text-xs text-gray-300 font-mono">
                                    {JSON.stringify(payment.raw_payload, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-center h-64">
                          <p className="text-gray-500 dark:text-gray-400">Payment not found</p>
                        </div>
                      )}
                    </div>

                    {/* Footer */}
                    {payment && (
                      <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex gap-3">
                        {payment.external_id && (
                          <button
                            onClick={() => copyToClipboard(payment.external_id!, 'Payment ID')}
                            className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-all font-medium flex items-center justify-center gap-2"
                          >
                            <Icon icon="solar:copy-bold-duotone" className="text-lg" />
                            Copy ID
                          </button>
                        )}
                        <button
                          onClick={onClose}
                          className="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl hover:bg-primary/90 transition-all font-medium"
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

      {/* WhatsApp Options Modal */}
      {payment?.client?.whatsapp && (
        <WhatsAppOptionsModal
          isOpen={showWhatsAppModal}
          onClose={() => setShowWhatsAppModal(false)}
          phoneNumber={payment.client.whatsapp}
        />
      )}
    </Transition>
  )
}

