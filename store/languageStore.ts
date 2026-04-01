'use client'

import { create } from 'zustand'
import type { Locale } from '@/lib/i18n'

export type { Locale }

export interface LanguageInfo {
  code: Locale
  name: string
  nativeName: string
  flag: string
}

export const languages: LanguageInfo[] = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', flag: '🇳🇱' },
]

interface LanguageState {
  locale: Locale
  _hasHydrated: boolean
  setLocale: (locale: Locale) => void
  hydrate: () => void
}

export const useLanguageStore = create<LanguageState>((set, get) => ({
  locale: 'en',
  _hasHydrated: false,
  
  setLocale: (locale) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('panddo-language', JSON.stringify({ state: { locale } }))
    }
    set({ locale })
  },
  
  hydrate: () => {
    if (get()._hasHydrated) return
    
    if (typeof window !== 'undefined') {
      try {
        const stored =
          localStorage.getItem('panddo-language') ||
          localStorage.getItem('qunvert-language')
        if (stored) {
          const parsed = JSON.parse(stored)
          const locale = parsed?.state?.locale
          if (locale && ['en', 'fr', 'es', 'it', 'nl'].includes(locale)) {
            set({ locale, _hasHydrated: true })
            return
          }
        }
      } catch (e) {
        // Ignore parse errors
      }
    }
    set({ _hasHydrated: true })
  }
}))
