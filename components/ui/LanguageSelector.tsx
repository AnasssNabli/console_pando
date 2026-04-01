'use client'

import { Fragment, useState } from 'react'
import { Listbox, Transition } from '@headlessui/react'
import { Check, ChevronDown } from 'lucide-react'

export interface Language {
  code: string
  name: string
  flag: string
}

const languages: Language[] = [
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'es', name: 'Spanish', flag: '🇪🇸' },
  { code: 'fr', name: 'French', flag: '🇫🇷' },
  { code: 'de', name: 'German', flag: '🇩🇪' },
  { code: 'ar', name: 'Arabic', flag: '🇸🇦' },
  { code: 'zh', name: 'Chinese', flag: '🇨🇳' },
  { code: 'pt', name: 'Portuguese', flag: '🇵🇹' },
]

interface LanguageSelectorProps {
  value?: string
  onChange?: (language: Language) => void
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

export default function LanguageSelector({ value = 'en', onChange, className = '', size = 'md' }: LanguageSelectorProps) {
  const [selected, setSelected] = useState<Language>(
    languages.find(lang => lang.code === value) || languages[0]
  )

  const handleChange = (language: Language) => {
    setSelected(language)
    onChange?.(language)
  }

  const sizeClasses = {
    sm: {
      button: 'py-2 pl-3 pr-8 rounded-lg text-sm',
      flag: 'text-lg',
      icon: 'h-4 w-4',
      option: 'py-2 px-3 text-sm',
    },
    md: {
      button: 'py-2.5 pl-3.5 pr-9 rounded-xl text-base',
      flag: 'text-xl',
      icon: 'h-4 w-4',
      option: 'py-2.5 px-3.5',
    },
    lg: {
      button: 'py-3 pl-4 pr-10 rounded-xl text-base',
      flag: 'text-2xl',
      icon: 'h-5 w-5',
      option: 'py-3 px-4',
    },
  }

  const sizes = sizeClasses[size]

  return (
    <Listbox value={selected} onChange={handleChange}>
      <div className={`relative ${className}`}>
        <Listbox.Button className={`relative w-full cursor-pointer bg-white dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600 text-left shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all hover:border-primary/50 dark:hover:border-primary/50 ${sizes.button}`}>
          <span className="flex items-center gap-2.5">
            <span className={sizes.flag}>{selected.flag}</span>
            <span className="block truncate font-medium text-gray-900 dark:text-white">
              {selected.name}
            </span>
          </span>
          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5">
            <ChevronDown className={`${sizes.icon} text-gray-400 transition-transform ui-open:rotate-180`} aria-hidden="true" />
          </span>
        </Listbox.Button>

        <Transition
          as={Fragment}
          leave="transition ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <Listbox.Options className="absolute z-50 mt-2 max-h-72 w-full overflow-auto rounded-xl bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 shadow-2xl ring-1 ring-black ring-opacity-5 focus:outline-none">
            <div className="py-1.5">
              {languages.map((language) => (
                <Listbox.Option
                  key={language.code}
                  value={language}
                  className={({ active }) =>
                    `relative cursor-pointer select-none mx-1.5 rounded-lg transition-all ${sizes.option} ${
                      active
                        ? 'bg-primary/10 dark:bg-primary/20'
                        : 'text-gray-900 dark:text-white'
                    }`
                  }
                >
                  {({ selected, active }) => (
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className={sizes.flag}>{language.flag}</span>
                        <span
                          className={`block truncate font-medium ${
                            selected ? 'text-primary' : 'text-gray-900 dark:text-white'
                          }`}
                        >
                          {language.name}
                        </span>
                      </div>
                      {selected && (
                        <Check className={`${sizes.icon} text-primary animate-scale-in`} aria-hidden="true" />
                      )}
                    </div>
                  )}
                </Listbox.Option>
              ))}
            </div>
          </Listbox.Options>
        </Transition>
      </div>
    </Listbox>
  )
}

