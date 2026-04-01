'use client'

import { useState, useEffect, useRef } from 'react'
import { Icon } from '@iconify/react'
import Select, { SelectOption } from '@/components/ui/Select'

// Helper to format date as DD/MM/YYYY
const formatDateDisplay = (date: Date): string => {
  const day = date.getDate().toString().padStart(2, '0')
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

// Helper to parse DD/MM/YYYY to ISO date string
const parseDisplayDate = (displayDate: string): string => {
  const parts = displayDate.split('/')
  if (parts.length !== 3) return ''
  const [day, month, year] = parts
  if (!day || !month || !year || year.length !== 4) return ''
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

// Helper to format ISO date to DD/MM/YYYY
const isoToDisplay = (isoDate: string): string => {
  if (!isoDate) return formatDateDisplay(new Date())
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
}

const CATEGORIES: SelectOption[] = [
  { value: 'servers', label: 'Servers' },
  { value: 'ai_openai', label: 'AI Solution' },
  { value: 'staff_payments', label: 'Staff Payments' },
  { value: 'tech_charges', label: 'Tech Charges' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'advertising', label: 'Advertising' },
  { value: 'office_rent', label: 'Office Rent' },
  { value: 'other', label: 'Other' }
]

const ENTRY_TYPES: SelectOption[] = [
  { value: 'expense', label: '💸 Expense' },
  { value: 'income', label: '💰 Funds Received' }
]

interface ChargeModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (data: any) => Promise<void>
  charge?: any
  token: string
}

export default function ChargeModal({ isOpen, onClose, onSave, charge, token }: ChargeModalProps) {
  const [formData, setFormData] = useState({
    category: '',
    description: '',
    amount: '',
    currency: 'USD',
    date: new Date().toISOString().split('T')[0],
    type: 'expense',
    is_recurring: false
  })
  const [dateDisplay, setDateDisplay] = useState(formatDateDisplay(new Date()))
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const dateInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (charge) {
      const isoDate = charge.date ? new Date(charge.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
      setFormData({
        category: charge.category || '',
        description: charge.description || '',
        amount: charge.amount?.toString() || '',
        currency: charge.currency || 'USD',
        date: isoDate,
        type: charge.type || 'expense',
        is_recurring: charge.is_recurring || false
      })
      setDateDisplay(isoToDisplay(isoDate))
    } else {
      const today = new Date().toISOString().split('T')[0]
      setFormData({
        category: '',
        description: '',
        amount: '',
        currency: 'USD',
        date: today,
        type: 'expense',
        is_recurring: false
      })
      setDateDisplay(isoToDisplay(today))
    }
    setError('')
  }, [charge, isOpen])

  // Handle date input with mask DD/MM/YYYY
  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const cursorPos = input.selectionStart || 0
    const prevValue = dateDisplay
    const newValue = e.target.value
    
    // Extract only digits from the new value
    let digits = newValue.replace(/\D/g, '')
    if (digits.length > 8) digits = digits.slice(0, 8)
    
    // Apply mask
    let masked = ''
    if (digits.length > 0) {
      masked = digits.slice(0, 2)
      if (digits.length > 2) {
        masked += '/' + digits.slice(2, 4)
        if (digits.length > 4) {
          masked += '/' + digits.slice(4, 8)
        }
      }
    }
    
    setDateDisplay(masked)
    
    // Calculate new cursor position
    // Count digits before cursor in the new input
    const digitsBeforeCursor = newValue.slice(0, cursorPos).replace(/\D/g, '').length
    
    // Find where that many digits lands in the masked string
    let newCursorPos = 0
    let digitCount = 0
    for (let i = 0; i < masked.length && digitCount < digitsBeforeCursor; i++) {
      newCursorPos = i + 1
      if (/\d/.test(masked[i])) {
        digitCount++
      }
    }
    
    // If we just typed a digit that triggered a slash, move cursor past the slash
    if (masked[newCursorPos] === '/') {
      newCursorPos++
    }
    
    // Set cursor position after React updates the input
    requestAnimationFrame(() => {
      if (dateInputRef.current) {
        dateInputRef.current.setSelectionRange(newCursorPos, newCursorPos)
      }
    })
    
    // If complete date, convert to ISO
    if (digits.length === 8) {
      const day = digits.slice(0, 2)
      const month = digits.slice(2, 4)
      const year = digits.slice(4, 8)
      const isoDate = `${year}-${month}-${day}`
      
      // Validate the date
      const dateObj = new Date(isoDate)
      if (!isNaN(dateObj.getTime()) && dateObj.toISOString().startsWith(isoDate)) {
        setFormData(prev => ({ ...prev, date: isoDate }))
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if ((formData.type === 'expense' && !formData.category) || !formData.description || !formData.amount) {
      setError('Please fill in all required fields')
      return
    }

    setIsSubmitting(true)
    try {
      const url = charge 
        ? `/api/admin/charges/${charge.id}`
        : '/api/admin/charges'
      
      const method = charge ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      })

      const data = await response.json()
      
      if (data.success) {
        await onSave(data.charge)
        onClose()
      } else {
        setError(data.error || 'Failed to save charge')
      }
    } catch (err) {
      setError('An error occurred while saving')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="glass-card w-full max-w-md p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
        >
          <Icon icon="solar:close-circle-bold" className="text-2xl" />
        </button>

        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
          {charge ? 'Edit Charge' : 'Add New Charge'}
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400 rounded-lg text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Entry Type Toggle */}
          <div className="flex gap-2 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg">
            <button
              type="button"
              onClick={() => setFormData({ ...formData, type: 'expense' })}
              className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                formData.type === 'expense'
                  ? 'bg-red-500 text-white shadow-md'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <Icon icon="solar:card-send-bold-duotone" className="inline mr-2" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => setFormData({ ...formData, type: 'income' })}
              className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                formData.type === 'income'
                  ? 'bg-green-500 text-white shadow-md'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <Icon icon="solar:card-recive-bold-duotone" className="inline mr-2" />
              Funds Received
            </button>
          </div>

          {formData.type === 'expense' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Category *
            </label>
            <Select
              value={formData.category}
              options={CATEGORIES}
              onChange={(value) => setFormData({ ...formData, category: value })}
              placeholder="Select category..."
              size="md"
            />
          </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Description *
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary"
              rows={3}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Amount *
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Currency
              </label>
              <input
                type="text"
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Date
            </label>
            <div className="relative">
              <input
                ref={dateInputRef}
                type="text"
                value={dateDisplay}
                onChange={handleDateChange}
                placeholder="DD/MM/YYYY"
                maxLength={10}
                className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary font-mono"
              />
              <Icon 
                icon="solar:calendar-bold-duotone" 
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-xl pointer-events-none" 
              />
            </div>
          </div>

          {/* Recurring Toggle */}
          <div 
            className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all ${
              formData.is_recurring 
                ? 'border-primary bg-primary/10 dark:bg-primary/20' 
                : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 hover:border-gray-400 dark:hover:border-gray-500'
            }`}
            onClick={() => setFormData({ ...formData, is_recurring: !formData.is_recurring })}
          >
            <div className="flex items-center gap-3">
              <Icon 
                icon="solar:refresh-circle-bold-duotone" 
                className={`text-2xl ${formData.is_recurring ? 'text-primary' : 'text-gray-400'}`} 
              />
              <div>
                <p className={`text-sm font-medium ${formData.is_recurring ? 'text-primary' : 'text-gray-700 dark:text-gray-300'}`}>
                  Recurring Charge
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Mark as a monthly recurring expense
                </p>
              </div>
            </div>
            <div className={`w-12 h-6 rounded-full transition-all relative ${
              formData.is_recurring ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-600'
            }`}>
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-md transition-all ${
                formData.is_recurring ? 'left-7' : 'left-1'
              }`} />
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-smooth"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-smooth disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Icon icon="solar:loader-bold" className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Icon icon="solar:check-circle-bold" />
                  {charge ? 'Update' : 'Save'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

