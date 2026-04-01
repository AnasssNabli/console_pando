'use client'

import { usePathname, useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { Icon } from '@iconify/react'
import clsx from 'clsx'
import UserMenu from './UserMenu'
import { useState, useTransition, useEffect } from 'react'
import { useNavigationLoading } from './NavigationLoadingProvider'
import { useTranslations } from '@/lib/useTranslations'
import { useAffiliateStore } from '@/store/affiliateStore'

const allNavigation = [
  { key: 'dashboard', href: '/dashboard', icon: 'solar:graph-up-bold-duotone', adminOnly: false, ownerOnly: false },
  { key: 'analytics', href: '/analytics', icon: 'solar:chart-bold-duotone', adminOnly: false, ownerOnly: false },
  { key: 'clients', href: '/clients', icon: 'solar:users-group-two-rounded-bold-duotone', adminOnly: false, ownerOnly: false },
  { key: 'affiliates', href: '/affiliates', icon: 'solar:shop-2-bold-duotone', adminOnly: false, ownerOnly: false },
  { key: 'payments', href: '/payments', icon: 'solar:wallet-money-bold-duotone', adminOnly: false, ownerOnly: false },
  { key: 'payouts', href: '/payouts', icon: 'solar:banknote-2-bold-duotone', adminOnly: false, ownerOnly: false },
  { key: 'withdrawals', href: '/withdrawals', icon: 'solar:card-send-bold-duotone', adminOnly: false, ownerOnly: false },
  { key: 'charges', href: '/charges', icon: 'solar:widget-4-bold-duotone', adminOnly: false, ownerOnly: false },
  { key: 'tickets', href: '/tickets', icon: 'solar:ticket-bold-duotone', adminOnly: false, ownerOnly: false },
  { key: 'notifications', href: '/notifications', icon: 'solar:bell-bold-duotone', adminOnly: true, ownerOnly: false },
  { key: 'users', href: '/users', icon: 'solar:user-id-bold-duotone', adminOnly: false, ownerOnly: true },
  { key: 'stakeholders', href: '/stakeholders', icon: 'solar:hand-money-bold-duotone', adminOnly: false, ownerOnly: true },
  { key: 'logs', href: '/logs', icon: 'solar:history-bold-duotone', adminOnly: true, ownerOnly: false },
]

export default function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [loadingPath, setLoadingPath] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const { showLoading, hideLoading } = useNavigationLoading()
  const { t } = useTranslations('nav')
  const { token } = useAffiliateStore()

  const userRole = (() => {
    if (!token) return null
    try {
      const parts = token.split('.')
      if (parts.length !== 3) return null
      const payload = JSON.parse(atob(parts[1]))
      if (!payload.staffId) return null
      return payload.role as string
    } catch {
      return null
    }
  })()

  const isOwner = userRole === 'owner'
  const isAdmin = userRole === 'admin' || userRole === 'owner'

  useEffect(() => {
    setMounted(true)
  }, [])

  const navigation = mounted 
    ? allNavigation.filter(item => {
        if (item.ownerOnly && !isOwner) return false
        if (item.adminOnly && !isAdmin) return false
        return true
      })
    : allNavigation.filter(item => !item.adminOnly && !item.ownerOnly)

  useEffect(() => {
    hideLoading()
    setLoadingPath(null)
  }, [pathname, hideLoading])

  const handleNavigation = (href: string) => {
    if (pathname === href) return
    
    setLoadingPath(href)
    showLoading()
    
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onClose()
    }
    
    startTransition(() => {
      router.push(href)
    })
  }

  const docActive = pathname === '/documentation'
  const docLoading = loadingPath === '/documentation'

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Desktop: sidebar with text labels */}
      <aside
        className={clsx(
          'fixed top-0 left-0 z-50 h-full bg-[#eef1f7] dark:bg-[#1a1a1a] border-r border-white/60 dark:border-white/10 transition-all duration-300',
          'hidden lg:flex lg:flex-col lg:w-[220px]'
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 h-[73px] border-b border-slate-100 dark:border-slate-800">
          <button
            onClick={() => handleNavigation('/')}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity"
          >
            <img 
              src="/images/LOGO_HD.png" 
              alt="Panddo" 
              className="w-12 h-12 object-contain"
            />
            <span className="text-xl font-bold bg-gradient-to-r from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] bg-clip-text text-transparent">
              Panddo
            </span>
          </button>
        </div>

        {/* Navigation with labels */}
        <nav className="flex-1 px-3 py-3 overflow-y-auto scrollbar-hide">
          <div className="space-y-0.5">
            {navigation.map((item) => {
              const isActive = pathname === item.href
              const isLoading = loadingPath === item.href
              const itemName = t(item.key)
              return (
                <button
                  key={item.key}
                  onClick={() => handleNavigation(item.href)}
                  disabled={isLoading}
                  className={clsx(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-left transition-all duration-150',
                    isActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200',
                    isLoading && 'bg-primary/10 text-primary animate-pulse'
                  )}
                >
                  <Icon 
                    icon={item.icon as string} 
                    className={clsx("w-5 h-5 shrink-0", isActive ? "text-primary" : "text-slate-400 dark:text-slate-500")}
                  />
                  <span className="text-sm truncate">{itemName}</span>
                </button>
              )
            })}
          </div>
        </nav>

        {/* Bottom section: Documentation + User */}
        <div className="px-3 pb-2 border-t border-slate-100 dark:border-slate-800 pt-3 space-y-0.5">
          <button
            onClick={() => handleNavigation('/documentation')}
            disabled={docLoading}
            className={clsx(
              'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-left transition-all duration-150',
              docActive
                ? 'bg-primary/10 text-primary'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200',
              docLoading && 'bg-primary/10 text-primary animate-pulse'
            )}
          >
            <Icon icon="solar:document-text-bold-duotone" className={clsx("w-5 h-5 shrink-0", docActive ? "text-primary" : "text-slate-400 dark:text-slate-500")} />
            <span className="text-sm">{t('documentation')}</span>
          </button>
          <div className="pt-1">
            <UserMenu isSidebarOpen={true} />
          </div>
        </div>
      </aside>

      {/* Mobile: full sidebar with labels */}
      <aside
        className={clsx(
          'fixed top-0 left-0 z-50 h-full w-72 bg-[#eef1f7] dark:bg-[#1a1a1a] border-r border-white/60 dark:border-white/10 transition-transform duration-300 lg:hidden',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex flex-col h-full">
          {/* Mobile header */}
          <div className="flex items-center justify-between px-5 h-[73px] border-b border-slate-100">
            <button
              onClick={() => handleNavigation('/')}
              className="flex items-center gap-3 hover:opacity-80 transition-opacity"
            >
              <img 
                src="/images/LOGO_HD.png" 
                alt="Panddo" 
                className="w-12 h-12 object-contain"
              />
              <span className="text-xl font-bold bg-gradient-to-r from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] bg-clip-text text-transparent">
                Panddo
              </span>
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mobile navigation with labels */}
          <nav className="flex-1 px-3 py-4 overflow-y-auto">
            <div className="space-y-0.5">
              {navigation.map((item) => {
                const isActive = pathname === item.href
                const isLoading = loadingPath === item.href
                const itemName = t(item.key)
                return (
                  <button
                    key={item.key}
                    onClick={() => handleNavigation(item.href)}
                    disabled={isLoading}
                    className={clsx(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-left transition-all duration-150',
                      isActive
                        ? 'bg-pink-50 text-primary'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800',
                      isLoading && 'bg-pink-50 text-primary animate-pulse'
                    )}
                  >
                    <Icon 
                      icon={item.icon as string} 
                      className={clsx("w-5 h-5", isActive ? "text-primary" : "text-slate-400")}
                    />
                    <span className="text-sm">{itemName}</span>
                  </button>
                )
              })}
            </div>
          </nav>

          {/* Mobile bottom */}
          <div className="px-3 pb-3">
            <button
              onClick={() => handleNavigation('/documentation')}
              disabled={docLoading}
              className={clsx(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-left transition-all duration-150',
                docActive
                  ? 'bg-pink-50 text-primary'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800',
                docLoading && 'bg-pink-50 text-primary animate-pulse'
              )}
            >
              <Icon icon="solar:document-text-bold-duotone" className={clsx("w-5 h-5", docActive ? "text-primary" : "text-slate-400")} />
              <span className="text-sm">{t('documentation')}</span>
            </button>
          </div>

          <div className="p-3 border-t border-slate-100">
            <UserMenu isSidebarOpen={true} />
          </div>
        </div>
      </aside>
    </>
  )
}
