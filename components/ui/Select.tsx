'use client'

import { Fragment, useRef, useState, useEffect } from 'react'
import { Listbox, Transition, Portal } from '@headlessui/react'
import { Check, ChevronDown } from 'lucide-react'

export interface SelectOption {
  value: string
  label: string
  icon?: React.ReactNode
}

interface SelectProps {
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
  disabled?: boolean
}

export default function Select({
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  size = 'md',
  className = '',
  disabled = false,
}: SelectProps) {
  const selected = options.find(option => option.value === value) || null
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [mounted, setMounted] = useState(false)

  const handleChange = (option: SelectOption | null) => {
    if (option) {
      onChange(option.value)
    }
  }

  // For Listbox, we need a value. Use selected or a placeholder option
  const listboxValue = selected || { value: '', label: placeholder }

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  const getDropdownPosition = () => {
    if (!buttonRef.current) return { top: 0, left: 0, width: 0 }
    const rect = buttonRef.current.getBoundingClientRect()
    return {
      top: rect.bottom + 8,
      left: rect.left,
      width: rect.width,
    }
  }

  const sizeClasses = {
    sm: {
      button: 'py-2 pl-3 pr-8 rounded-lg text-sm',
      icon: 'h-4 w-4',
      option: 'py-2 px-3 text-sm',
    },
    md: {
      button: 'py-2.5 pl-3.5 pr-9 rounded-xl text-sm',
      icon: 'h-4 w-4',
      option: 'py-2.5 px-3.5 text-sm',
    },
    lg: {
      button: 'py-3 pl-4 pr-10 rounded-xl text-base',
      icon: 'h-5 w-5',
      option: 'py-3 px-4',
    },
  }

  const sizes = sizeClasses[size]

  if (!mounted) {
    // Return a placeholder during SSR to prevent hydration mismatch
    return (
      <div className={`relative ${className}`}>
        <div className={`relative w-full bg-white dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600 text-left shadow-sm ${sizes.button}`}>
          <span className="flex items-center gap-2.5">
            {selected?.icon && <span className="flex-shrink-0">{selected.icon}</span>}
            <span className={`block truncate font-medium ${selected ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
              {selected?.label || placeholder}
            </span>
          </span>
          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5">
            <ChevronDown className={`${sizes.icon} text-gray-400`} aria-hidden="true" />
          </span>
        </div>
      </div>
    )
  }

  return (
    <Listbox value={listboxValue} onChange={handleChange} disabled={disabled}>
      {({ open }) => {
        const dropdownPosition = open ? getDropdownPosition() : { top: 0, left: 0, width: 0 }
        
        return (
          <div className={`relative ${className}`}>
            <Listbox.Button
              ref={buttonRef}
              className={`relative w-full cursor-pointer bg-white dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600 text-left shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all hover:border-primary/50 dark:hover:border-primary/50 disabled:opacity-50 disabled:cursor-not-allowed ${sizes.button}`}
            >
              <span className="flex items-center gap-2.5">
                {selected?.icon && <span className="flex-shrink-0">{selected.icon}</span>}
                <span className={`block truncate font-medium ${selected ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
                  {selected?.label || placeholder}
                </span>
              </span>
              <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5">
                <ChevronDown
                  className={`${sizes.icon} text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </span>
            </Listbox.Button>

            <Portal>
              <Transition
                as={Fragment}
                show={open}
                leave="transition ease-in duration-100"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
              >
                <Listbox.Options 
                  static
                  className="fixed z-[9999] max-h-60 overflow-auto rounded-xl bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 shadow-2xl ring-1 ring-black ring-opacity-5 focus:outline-none"
                  style={{
                    top: dropdownPosition.top,
                    left: dropdownPosition.left,
                    width: dropdownPosition.width,
                  }}
                >
                  <div className="py-1.5">
                    {options.map((option) => (
                      <Listbox.Option
                        key={option.value}
                        value={option}
                        className={({ active }) =>
                          `relative cursor-pointer select-none mx-1.5 rounded-lg transition-all ${sizes.option} ${
                            active ? 'bg-primary/10 dark:bg-primary/20' : 'text-gray-900 dark:text-white'
                          }`
                        }
                      >
                        {({ selected: isSelected }) => (
                          <div className="flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5">
                              {option.icon && <span className="flex-shrink-0">{option.icon}</span>}
                              <span
                                className={`block truncate font-medium ${
                                  isSelected ? 'text-primary' : 'text-gray-900 dark:text-white'
                                }`}
                              >
                                {option.label}
                              </span>
                            </div>
                            {isSelected && (
                              <Check className={`${sizes.icon} text-primary animate-scale-in flex-shrink-0`} aria-hidden="true" />
                            )}
                          </div>
                        )}
                      </Listbox.Option>
                    ))}
                  </div>
                </Listbox.Options>
              </Transition>
            </Portal>
          </div>
        )
      }}
    </Listbox>
  )
}








