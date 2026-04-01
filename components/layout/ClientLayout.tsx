'use client'

import { useEffect } from 'react'
import { ThemeProvider } from '@/components/ThemeProvider'
import { NavigationLoadingProvider } from '@/components/layout/NavigationLoadingProvider'
import { useStaffStore } from '@/store/staffStore'
import { useLanguageStore } from '@/store/languageStore'

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const hydrateStaff = useStaffStore((state) => state.hydrate)
  const hydrateLanguage = useLanguageStore((state) => state.hydrate)

  // Hydrate stores from localStorage on client mount
  useEffect(() => {
    hydrateStaff()
    hydrateLanguage()
  }, [hydrateStaff, hydrateLanguage])

  return (
    <ThemeProvider>
      <NavigationLoadingProvider>
        {children}
      </NavigationLoadingProvider>
    </ThemeProvider>
  )
}








