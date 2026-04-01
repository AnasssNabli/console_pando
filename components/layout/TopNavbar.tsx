'use client'

import { useState, useEffect } from 'react'
import { Menu, Moon, Sun } from 'lucide-react'
import { Icon } from '@iconify/react'
import { useAffiliateStore } from '@/store/affiliateStore'
import LanguageSelector from './LanguageSelector'
import { useTheme } from '@/components/ThemeProvider'

export default function TopNavbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { isAdmin } = useAffiliateStore()
  const [mounted, setMounted] = useState(false)
  const { theme, toggleTheme } = useTheme()
  
  useEffect(() => {
    setMounted(true)
  }, [])

  const currentBalance = 0

  return (
    <header 
      className="fixed top-0 left-0 right-0 lg:left-[220px] z-50 h-[73px] bg-[#eef1f7] dark:bg-[#1a1a1a] border-b border-white/60 dark:border-white/10 shadow-[0_4px_12px_rgba(163,177,198,0.2)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.3)]"
    >
      <div className="flex items-center justify-between px-6 h-full">
        {/* Left */}
        <div className="flex items-center gap-4">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-slate-700 dark:text-slate-300"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {/* Right */}
        <div className="flex items-center gap-2">
          {/* Dark mode toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? (
              <Sun className="w-5 h-5 text-amber-500" />
            ) : (
              <Moon className="w-5 h-5 text-slate-500" />
            )}
          </button>

          {/* Language Selector */}
          <LanguageSelector />

          {/* Balance Display - Only for non-admin users */}
          {mounted && !isAdmin && (
            <div className="flex items-center gap-2.5 px-3 py-2 bg-gradient-to-r from-primary/10 to-secondary/10 border border-primary/30 rounded-xl">
              <Icon 
                icon="solar:wallet-money-bold-duotone" 
                className="w-5 h-5 text-primary" 
              />
              <span className="text-lg font-bold text-primary">${currentBalance.toFixed(2)}</span>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
