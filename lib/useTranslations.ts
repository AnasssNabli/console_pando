'use client'

import { useLanguageStore } from '@/store/languageStore'
import { translate, getMessages, type Locale } from './i18n'

export function useTranslations(namespace?: string) {
  const { locale } = useLanguageStore()
  
  const t = (key: string, params?: Record<string, string | number>): string => {
    const fullKey = namespace ? `${namespace}.${key}` : key
    return translate(locale, fullKey, params)
  }
  
  return { t, locale }
}

export function useLocale(): Locale {
  const { locale } = useLanguageStore()
  return locale
}

export function useAllTranslations() {
  const { locale } = useLanguageStore()
  return getMessages(locale)
}

export default useTranslations


