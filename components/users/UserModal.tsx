'use client'

import { Fragment, useState, useEffect } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { Icon } from '@iconify/react'
import { useAffiliateStore } from '@/store/affiliateStore'
import Select from '@/components/ui/Select'

interface UserModalProps {
  isOpen: boolean
  onClose: () => void
  user?: any
  onSuccess: () => void
}

const ROLES = [
  { value: 'owner', label: 'Owner' },
  { value: 'admin', label: 'Admin' },
  { value: 'agent', label: 'Agent' }
]

const STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' }
]

export default function UserModal({ isOpen, onClose, user, onSuccess }: UserModalProps) {
  const { token } = useAffiliateStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('admin') // Default to admin (string value)
  const [status, setStatus] = useState('active') // Default to active (string value)
  const [canBeAssigned, setCanBeAssigned] = useState(true)
  const [isStakeholder, setIsStakeholder] = useState(false)
  const [stakeholderPct, setStakeholderPct] = useState('0')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user) {
      setName(user.name || '')
      setEmail(user.email || '')
      setPassword('')
      setRole(user.role || 'admin')
      setStatus(user.status || 'active')
      setCanBeAssigned(user.can_be_assigned !== undefined ? user.can_be_assigned : true)
      setIsStakeholder(!!user.is_stakeholder)
      setStakeholderPct(
        user.stakeholder_pct !== undefined && user.stakeholder_pct !== null
          ? String(user.stakeholder_pct)
          : '0'
      )
    } else {
      setName('')
      setEmail('')
      setPassword('')
      setRole('admin')
      setStatus('active')
      setCanBeAssigned(true)
      setIsStakeholder(false)
      setStakeholderPct('0')
    }
    setError('')
  }, [user, isOpen])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const url = user 
        ? `/api/staff/manage/${user.id}`
        : '/api/staff/manage'

      const pctValue = Math.max(0, Math.min(100, parseFloat(stakeholderPct || '0')))
      const body: any = {
        name,
        email,
        role,
        status,
        can_be_assigned: canBeAssigned,
        is_stakeholder: isStakeholder,
        stakeholder_pct: Number.isFinite(pctValue) ? pctValue : 0
      }

      // Only include password if provided
      if (password) {
        body.password = password
      }

      console.log('Submitting user:', body) // Debug log

      const response = await fetch(url, {
        method: user ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(body)
      })

      const data = await response.json()

      if (response.ok && data.success) {
        onSuccess()
      } else {
        setError(data.error || 'Failed to save user')
      }
    } catch (error) {
      console.error('Error saving user:', error)
      setError('Failed to save user')
    } finally {
      setIsSubmitting(false)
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
              <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl transition-all">
                <form onSubmit={handleSubmit}>
                  {/* Header */}
                  <div className="border-b border-gray-200 dark:border-gray-700 px-6 py-4 bg-gradient-to-r from-primary/5 to-primary/10">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-primary/10">
                          <Icon icon="solar:user-bold-duotone" className="text-2xl text-primary" />
                        </div>
                        <div>
                          <Dialog.Title className="text-lg font-bold text-gray-900 dark:text-white">
                            {user ? 'Edit Team Member' : 'Add Team Member'}
                          </Dialog.Title>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {user ? 'Update team member information' : 'Create a new team member'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-lg text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-smooth"
                      >
                        <Icon icon="solar:close-circle-bold" className="text-xl" />
                      </button>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="px-6 py-4 space-y-4">
                    {error && (
                      <div className="p-3 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-800 rounded-lg">
                        <p className="text-sm text-red-800 dark:text-red-400">{error}</p>
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                        required
                        placeholder="Enter full name"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                        required
                        placeholder="email@example.com"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Password {user ? '(leave empty to keep current)' : '*'}
                      </label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                        required={!user}
                        minLength={8}
                        placeholder="Minimum 8 characters"
                      />
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {user ? 'Only fill this if you want to change the password' : 'Minimum 8 characters'}
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Role *
                      </label>
                      <Select
                        options={ROLES}
                        value={role}
                        onChange={(val) => setRole(val)}
                        placeholder="Select role"
                      />
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Owner: Full + User Management | Admin: Full access | Agent: Read-only
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Status *
                      </label>
                      <Select
                        options={STATUSES}
                        value={status}
                        onChange={(val) => setStatus(val)}
                        placeholder="Select status"
                      />
                    </div>

                    <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-200 dark:border-gray-700">
                      <input
                        type="checkbox"
                        id="canBeAssigned"
                        checked={canBeAssigned}
                        onChange={(e) => setCanBeAssigned(e.target.checked)}
                        className="w-5 h-5 text-primary bg-gray-100 border-gray-300 rounded focus:ring-primary focus:ring-2"
                      />
                      <label htmlFor="canBeAssigned" className="flex-1 cursor-pointer">
                        <div className="text-sm font-semibold text-gray-900 dark:text-white">
                          Available for Ticket Assignment
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          When enabled, this user will appear in the ticket assignment dropdown
                        </div>
                      </label>
                    </div>

                    <div className="space-y-3 p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-200 dark:border-gray-700">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          id="isStakeholder"
                          checked={isStakeholder}
                          onChange={(e) => setIsStakeholder(e.target.checked)}
                          className="w-5 h-5 text-primary bg-gray-100 border-gray-300 rounded focus:ring-primary focus:ring-2"
                        />
                        <label htmlFor="isStakeholder" className="flex-1 cursor-pointer">
                          <div className="text-sm font-semibold text-gray-900 dark:text-white">
                            Stakeholder
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            Enable share calculation for this team member
                          </div>
                        </label>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">
                          Share Percentage
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={stakeholderPct}
                            onChange={(e) => setStakeholderPct(e.target.value)}
                            disabled={!isStakeholder}
                            className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent transition-all disabled:opacity-60"
                            placeholder="0"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500 dark:text-gray-400">%</span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Used to calculate monthly partner share from net benefice
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="border-t border-gray-200 dark:border-gray-700 px-6 py-4 flex gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={isSubmitting}
                      className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition-smooth disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 px-4 py-2.5 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-smooth disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? (
                        <>
                          <Icon icon="svg-spinners:ring-resize" className="text-lg" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Icon icon="solar:check-circle-bold" className="text-lg" />
                          {user ? 'Update' : 'Create'} User
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}

