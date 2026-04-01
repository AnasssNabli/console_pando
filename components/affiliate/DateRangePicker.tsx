'use client'

import { useState, useRef, useEffect } from 'react'
import { Icon } from '@iconify/react'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'

interface DateRangePickerProps {
  onDateChange?: (range: string, startDate?: string, endDate?: string) => void
}

export default function DateRangePicker({ onDateChange }: DateRangePickerProps) {
  const [selectedRange, setSelectedRange] = useState('7d')
  const [showCustomPicker, setShowCustomPicker] = useState(false)
  const [startDate, setStartDate] = useState<Date | null>(null)
  const [endDate, setEndDate] = useState<Date | null>(null)
  const pickerRef = useRef<HTMLDivElement>(null)

  // Load saved range from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('dateRange')
      if (saved) {
        setSelectedRange(saved)
        // If it was custom range, also load the dates
        if (saved === 'custom') {
          const savedStart = localStorage.getItem('dateRangeStart')
          const savedEnd = localStorage.getItem('dateRangeEnd')
          if (savedStart && savedEnd) {
            setStartDate(new Date(savedStart))
            setEndDate(new Date(savedEnd))
            onDateChange?.('custom', savedStart, savedEnd)
          }
        } else {
          onDateChange?.(saved)
        }
      }
    }
  }, [])

  const ranges = [
    { value: '7d', label: 'Last 7 Days' },
    { value: '30d', label: 'Last 30 Days' },
    { value: '90d', label: 'Last 90 Days' },
    { value: 'custom', label: 'Custom Range' }
  ]

  // Close picker when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setShowCustomPicker(false)
      }
    }

    if (showCustomPicker) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showCustomPicker])

  const handleRangeChange = (range: string) => {
    if (range === 'custom') {
      setShowCustomPicker(true)
      setSelectedRange(range)
      // Save to localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem('dateRange', range)
      }
    } else {
      setSelectedRange(range)
      setShowCustomPicker(false)
      // Save to localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem('dateRange', range)
      }
      onDateChange?.(range)
    }
  }

  const handleApplyCustomRange = () => {
    if (startDate && endDate) {
      setShowCustomPicker(false)
      const startStr = startDate.toISOString().split('T')[0]
      const endStr = endDate.toISOString().split('T')[0]
      // Save to localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem('dateRange', 'custom')
        localStorage.setItem('dateRangeStart', startStr)
        localStorage.setItem('dateRangeEnd', endStr)
      }
      onDateChange?.('custom', startStr, endStr)
    }
  }

  const handleCancelCustomRange = () => {
    setShowCustomPicker(false)
    setStartDate(null)
    setEndDate(null)
    // Reset to previous range if no dates selected
    if (!startDate || !endDate) {
      setSelectedRange('7d')
    }
  }

  // Format date for display
  const formatDateDisplay = () => {
    if (selectedRange === 'custom' && startDate && endDate) {
      const start = startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      const end = endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      return `${start} - ${end}`
    }
    return ranges.find(r => r.value === selectedRange)?.label || 'Last 7 Days'
  }

  return (
    <div className="relative w-full sm:w-auto">
      {/* Mobile: Dropdown style */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        {/* Label - Hidden on mobile */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800/50 text-gray-700 dark:text-gray-300">
          <Icon icon="solar:calendar-bold-duotone" className="text-lg text-primary" />
          <span className="text-sm font-medium whitespace-nowrap">Date Range:</span>
        </div>
        
        {/* Buttons - Scrollable on mobile */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-gray-100 dark:bg-gray-800/50 overflow-x-auto scrollbar-hide">
          {ranges.map((range) => (
            <button
              key={range.value}
              onClick={() => handleRangeChange(range.value)}
              className={`px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-all duration-200 whitespace-nowrap flex-shrink-0 ${
                selectedRange === range.value
                  ? 'bg-primary text-white shadow-md'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              {range.value === 'custom' && startDate && endDate && selectedRange === 'custom'
                ? <span className="hidden sm:inline">{formatDateDisplay()}</span>
                : <span className="hidden sm:inline">{range.label}</span>
              }
              {/* Mobile: Show abbreviated labels */}
              <span className="sm:hidden">
                {range.value === '7d' && '7D'}
                {range.value === '30d' && '30D'}
                {range.value === '90d' && '90D'}
                {range.value === 'custom' && (startDate && endDate ? '📅' : 'Custom')}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Custom Date Picker Modal */}
      {showCustomPicker && (
        <div 
          ref={pickerRef}
          className="absolute top-full right-0 mt-3 p-6 rounded-2xl border-2 border-gray-200/50 dark:border-white/10 shadow-2xl z-50 min-w-[360px] backdrop-blur-xl bg-white/95 dark:bg-gray-800/95"
          style={{
            backdropFilter: 'blur(16px) saturate(150%)',
            WebkitBackdropFilter: 'blur(16px) saturate(150%)',
          }}
        >
          <div className="space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b-2 border-gray-100 dark:border-gray-700">
              <div className="p-2 rounded-xl bg-primary/10">
                <Icon icon="solar:calendar-bold-duotone" className="text-2xl text-primary" />
              </div>
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">Select Custom Range</h3>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Start Date
                </label>
                <div className="relative">
                  <DatePicker
                    selected={startDate}
                    onChange={(date) => setStartDate(date)}
                    selectsStart
                    startDate={startDate}
                    endDate={endDate}
                    maxDate={endDate || new Date()}
                    dateFormat="MMM d, yyyy"
                    placeholderText="Select start date"
                    className="w-full px-4 py-2.5 pl-10 border-2 border-gray-200 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all placeholder-gray-400 dark:placeholder-gray-500"
                    calendarClassName="custom-datepicker"
                  />
                  <Icon icon="solar:calendar-bold" className="absolute left-3 top-1/2 -translate-y-1/2 text-primary text-lg pointer-events-none z-10" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  End Date
                </label>
                <div className="relative">
                  <DatePicker
                    selected={endDate}
                    onChange={(date) => setEndDate(date)}
                    selectsEnd
                    startDate={startDate}
                    endDate={endDate}
                    minDate={startDate}
                    maxDate={new Date()}
                    dateFormat="MMM d, yyyy"
                    placeholderText="Select end date"
                    className="w-full px-4 py-2.5 pl-10 border-2 border-gray-200 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all placeholder-gray-400 dark:placeholder-gray-500"
                    calendarClassName="custom-datepicker"
                  />
                  <Icon icon="solar:calendar-bold" className="absolute left-3 top-1/2 -translate-y-1/2 text-primary text-lg pointer-events-none z-10" />
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-3">
              <button
                onClick={handleCancelCustomRange}
                className="flex-1 px-5 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyCustomRange}
                disabled={!startDate || !endDate}
                className="flex-1 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-primary to-primary/90 rounded-xl hover:shadow-lg hover:shadow-primary/30 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:shadow-none"
              >
                <span className="flex items-center justify-center gap-2">
                  <Icon icon="solar:check-circle-bold" className="text-lg" />
                  Apply Range
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

