'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import { useToastStore } from '@/store/toastStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import { X } from 'lucide-react'
import useSWR from 'swr'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

export default function WithdrawsPage() {
  const router = useRouter()
  const { affiliate, token } = useAffiliateStore()
  const { addToast, setModalOpen } = useToastStore()
  const [mounted, setMounted] = useState(false)
  const [showBankModal, setShowBankModal] = useState(false)
  const [showPayPalModal, setShowPayPalModal] = useState(false)
  const [showUSDTModal, setShowUSDTModal] = useState(false)

  // Form states
  const [bankDetails, setBankDetails] = useState({
    accountHolder: '',
    accountNumber: '',
    routingNumber: '',
    bankName: ''
  })
  
  const [paypalEmail, setPaypalEmail] = useState('')
  
  const [usdtDetails, setUsdtDetails] = useState({
    walletAddress: '',
    network: 'TRC20'
  })

  const { data: statsData } = useSWR(
    token ? ['/api/affiliate/stats', token] : null,
    ([url, token]) => fetcher(url, token)
  )

  const { data: paymentMethodsData, mutate: mutatePaymentMethods } = useSWR(
    token ? ['/api/affiliate/payment-methods', token] : null,
    ([url, token]) => fetcher(url, token)
  )

  const { data: withdrawalsData, mutate: mutateWithdrawals } = useSWR(
    token ? ['/api/affiliate/withdrawals', token] : null,
    ([url, token]) => fetcher(url, token)
  )

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && (!token || !affiliate)) {
      router.push('/auth')
    }
  }, [mounted, token, affiliate, router])

  if (!mounted || !token || !affiliate) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  const stats = statsData?.stats
  const availableBalance = stats?.availableBalance || 0
  const totalCommission = stats?.totalCommission || 0
  const totalWithdrawn = stats?.totalWithdrawn || 0
  const paymentMethods = paymentMethodsData?.paymentMethods || []
  const withdrawals = withdrawalsData?.withdrawals || []

  // Get configured payment methods
  const bankMethod = paymentMethods.find((pm: any) => pm.type === 'bank')
  const paypalMethod = paymentMethods.find((pm: any) => pm.type === 'paypal')
  const usdtMethod = paymentMethods.find((pm: any) => pm.type === 'usdt')
  
  const hasBank = !!bankMethod
  const hasPayPal = !!paypalMethod
  const hasUSDT = !!usdtMethod

  // Check which is active (only one can be active)
  const activeBankMethod = paymentMethods.find((pm: any) => pm.type === 'bank' && pm.isActive)
  const activePaypalMethod = paymentMethods.find((pm: any) => pm.type === 'paypal' && pm.isActive)
  const activeUsdtMethod = paymentMethods.find((pm: any) => pm.type === 'usdt' && pm.isActive)

  // Helper functions to mask sensitive data
  const maskBankAccount = (account: string) => {
    if (!account || account.length < 4) return '****'
    return '****' + account.slice(-4)
  }

  const maskWalletAddress = (address: string) => {
    if (!address || address.length < 10) return address
    return address.slice(0, 6) + '...' + address.slice(-4)
  }

  // Load existing data when opening modals
  const openBankModal = () => {
    if (bankMethod) {
      setBankDetails({
        accountHolder: bankMethod.accountHolder || '',
        accountNumber: bankMethod.accountNumber || '',
        routingNumber: bankMethod.routingNumber || '',
        bankName: bankMethod.bankName || ''
      })
    }
    setShowBankModal(true)
  }

  const openPayPalModal = () => {
    if (paypalMethod) {
      setPaypalEmail(paypalMethod.paypalEmail || '')
    }
    setShowPayPalModal(true)
  }

  const openUSDTModal = () => {
    if (usdtMethod) {
      setUsdtDetails({
        walletAddress: usdtMethod.usdtAddress || '',
        network: usdtMethod.usdtNetwork || 'TRC20'
      })
    }
    setShowUSDTModal(true)
  }

  // Update global modal state when any modal opens/closes
  const anyModalOpen = showBankModal || showPayPalModal || showUSDTModal
  
  // Effect to sync modal state
  if (typeof window !== 'undefined') {
    if (anyModalOpen !== useToastStore.getState().isModalOpen) {
      setModalOpen(anyModalOpen)
    }
  }

  const handleSaveBankDetails = async () => {
    try {
      const response = await fetch('/api/affiliate/payment-methods', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          type: 'bank',
          ...bankDetails
        })
      })

      if (response.ok) {
        mutatePaymentMethods()
        setShowBankModal(false)
        addToast('Bank account saved successfully!', 'success')
      } else {
        const error = await response.json()
        addToast(error.error || 'Failed to save bank account', 'error')
      }
    } catch (error) {
      addToast('Failed to save bank account', 'error')
    }
  }

  const handleSavePayPal = async () => {
    try {
      const response = await fetch('/api/affiliate/payment-methods', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          type: 'paypal',
          paypalEmail
        })
      })

      if (response.ok) {
        mutatePaymentMethods()
        setShowPayPalModal(false)
        addToast('PayPal email saved successfully!', 'success')
      } else {
        const error = await response.json()
        addToast(error.error || 'Failed to save PayPal email', 'error')
      }
    } catch (error) {
      addToast('Failed to save PayPal email', 'error')
    }
  }

  const handleSaveUSDT = async () => {
    try {
      const response = await fetch('/api/affiliate/payment-methods', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          type: 'usdt',
          usdtAddress: usdtDetails.walletAddress,
          usdtNetwork: usdtDetails.network
        })
      })

      if (response.ok) {
        mutatePaymentMethods()
        setShowUSDTModal(false)
        addToast('USDT wallet saved successfully!', 'success')
      } else {
        const error = await response.json()
        addToast(error.error || 'Failed to save USDT wallet', 'error')
      }
    } catch (error) {
      addToast('Failed to save USDT wallet', 'error')
    }
  }

  const handleRequestWithdrawal = async () => {
    if (availableBalance < 50) {
      addToast('Minimum withdrawal amount is $50.00', 'warning')
      return
    }

    // Check if any payment method is configured
    if (paymentMethods.length === 0) {
      addToast('Please configure at least one payment method first', 'warning')
      return
    }

    const method = hasBank ? 'bank' : hasPayPal ? 'paypal' : hasUSDT ? 'usdt' : null
    if (!method) {
      addToast('No payment method configured', 'warning')
      return
    }

    try {
      const response = await fetch('/api/affiliate/withdrawals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          amount: availableBalance,
          method
        })
      })

      if (response.ok) {
        mutateWithdrawals()
        addToast('Withdrawal request submitted successfully! 🎉', 'success')
      } else {
        const error = await response.json()
        addToast(error.error || 'Failed to create withdrawal request', 'error')
      }
    } catch (error) {
      addToast('Failed to create withdrawal request', 'error')
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Withdraws
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Request payouts and view withdrawal history
          </p>
        </div>

        {/* Available Balance */}
        <div className="glass-card p-8 text-center">
          <div className="inline-flex p-4 rounded-2xl bg-primary/10 mb-4">
            <Icon icon="solar:wallet-money-bold-duotone" className="text-5xl text-primary" />
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
            Available Balance
          </p>
          <p className="text-5xl font-bold text-gray-900 dark:text-white mb-1">
            ${availableBalance.toFixed(2)}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Minimum withdrawal: $50.00
          </p>

          <button
            onClick={handleRequestWithdrawal}
            disabled={availableBalance < 50}
            className="mt-6 px-8 py-3 bg-primary hover:bg-primary/90 text-white font-semibold rounded-lg transition-smooth disabled:opacity-50 disabled:!cursor-not-allowed flex items-center gap-2 mx-auto"
          >
            <Icon icon="solar:card-transfer-bold" className="text-xl" />
            Request Withdrawal
          </button>
        </div>

        {/* Withdrawal Methods */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Bank Transfer */}
          <div className="rounded-2xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-6 shadow-lg hover:shadow-xl transition-all">
            <div className="flex items-start justify-between mb-4">
              <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-lg">
                <Icon icon="solar:card-bold-duotone" className="text-2xl text-white" />
              </div>
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                activeBankMethod
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                  : hasBank
                  ? 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400'
                  : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400'
              }`}>
                {activeBankMethod ? 'Active' : hasBank ? 'Configured' : 'Not Set'}
              </span>
            </div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-2">
              Bank Transfer
            </h3>
            {hasBank ? (
              <div className="mb-4 space-y-1">
                <p className="text-sm text-gray-900 dark:text-white font-medium">
                  {bankMethod.bankName}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Account: {maskBankAccount(bankMethod.accountNumber)}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {bankMethod.accountHolder}
                </p>
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Direct deposit to your bank account (3-5 business days)
              </p>
            )}
            <button 
              onClick={openBankModal}
              className="w-full px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-smooth text-sm flex items-center justify-center gap-2"
            >
              <Icon icon="solar:settings-bold-duotone" className="text-lg" />
              {hasBank ? 'Edit Details' : 'Configure Bank Account'}
            </button>
          </div>

          {/* PayPal */}
          <div className="rounded-2xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-6 shadow-lg hover:shadow-xl transition-all">
            <div className="flex items-start justify-between mb-4">
              <div className="p-3 rounded-xl bg-gradient-to-br from-[#0070ba] to-[#1546a0] shadow-lg">
                <Icon icon="logos:paypal" className="text-2xl" />
              </div>
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                activePaypalMethod
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                  : hasPayPal
                  ? 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400'
                  : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400'
              }`}>
                {activePaypalMethod ? 'Active' : hasPayPal ? 'Configured' : 'Not Set'}
              </span>
            </div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-2">
              PayPal
            </h3>
            {hasPayPal ? (
              <div className="mb-4">
                <p className="text-sm text-gray-900 dark:text-white font-medium">
                  {paypalMethod.paypalEmail}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Instant transfer
                </p>
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Instant transfer to your PayPal account
              </p>
            )}
            <button 
              onClick={openPayPalModal}
              className="w-full px-4 py-2 bg-primary hover:bg-primary/90 text-white font-medium rounded-lg transition-smooth text-sm flex items-center justify-center gap-2"
            >
              <Icon icon={hasPayPal ? "solar:pen-bold" : "solar:add-circle-bold"} className="text-lg" />
              {hasPayPal ? 'Edit Email' : 'Add PayPal Email'}
            </button>
          </div>

          {/* USDT */}
          <div className="rounded-2xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl p-6 shadow-lg hover:shadow-xl transition-all">
            <div className="flex items-start justify-between mb-4">
              <div className="p-3 rounded-xl bg-gradient-to-br from-[#26A17B] to-[#50AF95] shadow-lg">
                <Icon icon="cryptocurrency:usdt" className="text-2xl" />
              </div>
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                activeUsdtMethod
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                  : hasUSDT
                  ? 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400'
                  : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400'
              }`}>
                {activeUsdtMethod ? 'Active' : hasUSDT ? 'Configured' : 'Not Set'}
              </span>
            </div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-2">
              USDT Payment
            </h3>
            {hasUSDT ? (
              <div className="mb-4">
                <p className="text-xs text-gray-900 dark:text-white font-mono font-medium">
                  {maskWalletAddress(usdtMethod.usdtAddress)}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Network: {usdtMethod.usdtNetwork}
                </p>
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Crypto payment to your USDT wallet address
              </p>
            )}
            <button 
              onClick={openUSDTModal}
              className="w-full px-4 py-2 bg-primary hover:bg-primary/90 text-white font-medium rounded-lg transition-smooth text-sm flex items-center justify-center gap-2"
            >
              <Icon icon={hasUSDT ? "solar:pen-bold" : "solar:add-circle-bold"} className="text-lg" />
              {hasUSDT ? 'Edit Wallet' : 'Add USDT Wallet'}
            </button>
          </div>
        </div>

        {/* Withdrawal History */}
        <div className="rounded-2xl border border-gray-200/50 dark:border-white/10 bg-white/50 dark:bg-gray-800/50 backdrop-blur-xl overflow-hidden shadow-lg">
          <div className="p-6 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Withdrawal History
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Transaction ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Method
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <Icon icon="solar:wallet-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                      <p className="text-gray-500 dark:text-gray-400 mb-2">
                        No withdrawals yet
                      </p>
                      <p className="text-sm text-gray-400 dark:text-gray-500">
                        Request your first payout once you reach $50.00
                      </p>
                    </td>
                  </tr>
                ) : (
                  withdrawals.map((withdrawal: any) => (
                    <tr key={withdrawal.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                        {new Date(withdrawal.createdAt).toLocaleDateString('en-US', { 
                          year: 'numeric', 
                          month: 'short', 
                          day: 'numeric' 
                        })}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-600 dark:text-gray-400">
                        {withdrawal.transactionId || withdrawal.id}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                        <div className="flex items-center gap-2">
                          <Icon 
                            icon={
                              withdrawal.method === 'bank' 
                                ? 'solar:card-bold-duotone' 
                                : withdrawal.method === 'paypal'
                                ? 'logos:paypal'
                                : 'cryptocurrency:usdt'
                            } 
                            className="text-lg" 
                          />
                          {withdrawal.method === 'bank' ? 'Bank Transfer' : withdrawal.method === 'paypal' ? 'PayPal' : 'USDT'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900 dark:text-white">
                        ${withdrawal.amount.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          withdrawal.status === 'completed'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : withdrawal.status === 'processing'
                            ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                            : withdrawal.status === 'pending'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                            : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                        }`}>
                          {withdrawal.status.charAt(0).toUpperCase() + withdrawal.status.slice(1)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment Info */}
        <div className="glass-card p-6">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">
            Payment Information
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  Minimum Payout
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Required balance to withdraw
                </p>
              </div>
              <span className="text-lg font-bold text-primary">$50.00</span>
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  Payment Schedule
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Processed on
                </p>
              </div>
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                1st & 15th of month
              </span>
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  Processing Fee
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Deducted from payout
                </p>
              </div>
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                Free
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bank Transfer Modal */}
      {showBankModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                Configure Bank Account
              </h3>
              <button onClick={() => setShowBankModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-smooth">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Account Holder Name
                </label>
                <input
                  type="text"
                  value={bankDetails.accountHolder}
                  onChange={(e) => setBankDetails({...bankDetails, accountHolder: e.target.value})}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="John Doe"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Account Number
                </label>
                <input
                  type="text"
                  value={bankDetails.accountNumber}
                  onChange={(e) => setBankDetails({...bankDetails, accountNumber: e.target.value})}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="1234567890"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Routing Number
                </label>
                <input
                  type="text"
                  value={bankDetails.routingNumber}
                  onChange={(e) => setBankDetails({...bankDetails, routingNumber: e.target.value})}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="021000021"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Bank Name
                </label>
                <input
                  type="text"
                  value={bankDetails.bankName}
                  onChange={(e) => setBankDetails({...bankDetails, bankName: e.target.value})}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Bank of America"
                />
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowBankModal(false)}
                className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-smooth"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveBankDetails}
                className="flex-1 px-4 py-2 bg-primary text-white font-medium rounded-lg hover:bg-primary/90 transition-smooth"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PayPal Modal */}
      {showPayPalModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <Icon icon="logos:paypal" className="text-3xl" />
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                  Add PayPal Email
                </h3>
              </div>
              <button onClick={() => setShowPayPalModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-smooth">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  PayPal Email Address
                </label>
                <input
                  type="email"
                  value={paypalEmail}
                  onChange={(e) => setPaypalEmail(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="your-email@paypal.com"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Enter the email address associated with your PayPal account
                </p>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowPayPalModal(false)}
                className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-smooth"
              >
                Cancel
              </button>
              <button
                onClick={handleSavePayPal}
                className="flex-1 px-4 py-2 bg-primary text-white font-medium rounded-lg hover:bg-primary/90 transition-smooth"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* USDT Modal */}
      {showUSDTModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <Icon icon="cryptocurrency:usdt" className="text-3xl" />
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                  Add USDT Wallet
                </h3>
              </div>
              <button onClick={() => setShowUSDTModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-smooth">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  USDT Wallet Address
                </label>
                <input
                  type="text"
                  value={usdtDetails.walletAddress}
                  onChange={(e) => setUsdtDetails({...usdtDetails, walletAddress: e.target.value})}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm"
                  placeholder="0x..."
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Network
                </label>
                <select
                  value={usdtDetails.network}
                  onChange={(e) => setUsdtDetails({...usdtDetails, network: e.target.value})}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="TRC20">TRC20 (Tron)</option>
                  <option value="ERC20">ERC20 (Ethereum)</option>
                  <option value="BEP20">BEP20 (BSC)</option>
                </select>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Make sure to select the correct network for your wallet
                </p>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowUSDTModal(false)}
                className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-smooth"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveUSDT}
                className="flex-1 px-4 py-2 bg-primary text-white font-medium rounded-lg hover:bg-primary/90 transition-smooth"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}

