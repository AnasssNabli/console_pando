'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@iconify/react'
import { useAffiliateStore } from '@/store/affiliateStore'
import { useRouter } from 'next/navigation'
import { useTranslations } from '@/lib/useTranslations'

interface UserMenuProps {
  isSidebarOpen?: boolean
}

export default function UserMenu({ isSidebarOpen = true }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const { affiliate, signOut } = useAffiliateStore()
  const router = useRouter()
  const { t } = useTranslations('userMenu')
  const { t: tAuth } = useTranslations('auth')
  const { t: tCommon } = useTranslations('common')
  
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }
  
  const displayName = affiliate?.name || 'Staff Member'
  const displayEmail = affiliate?.email || 'staff@panddo.com'
  const profileImage = affiliate?.profileImage || ''
  const initials = getInitials(displayName)

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem('affiliate_token')
      if (token) {
        await fetch('/api/auth/signout', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        })
      }
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      signOut()
      setShowLogoutModal(false)
      router.push('/auth')
    }
  }

  const avatarElement = profileImage ? (
    <img
      src={profileImage}
      alt={displayName}
      className="w-9 h-9 rounded-full object-cover flex-shrink-0 ring-2 ring-transparent group-hover:ring-primary/30 transition-all"
    />
  ) : (
    <div className="w-9 h-9 bg-gradient-to-br from-primary to-secondary rounded-full flex items-center justify-center flex-shrink-0 ring-2 ring-transparent group-hover:ring-primary/30 transition-all">
      <span className="text-xs font-bold text-white">{initials}</span>
    </div>
  )

  return (
    <>
      <div className="relative">
        {/* Icon-only mode (desktop slim sidebar) */}
        {!isSidebarOpen && (
          <div className="relative group">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="w-11 h-11 flex items-center justify-center rounded-xl transition-all duration-150 hover:bg-slate-100"
              title={displayName}
            >
              {avatarElement}
            </button>
            {/* Tooltip */}
            <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 px-2.5 py-1.5 bg-slate-800 text-white text-xs font-medium rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 whitespace-nowrap z-[60] pointer-events-none">
              {displayName}
              <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-800" />
            </div>
          </div>
        )}

        {/* Full mode (mobile sidebar) */}
        {isSidebarOpen && (
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="w-full p-3 flex items-center gap-3 hover:bg-slate-50 rounded-xl transition-colors group"
            title={displayName}
          >
            {avatarElement}
            <div className="flex-1 text-left">
              <p className="text-sm font-semibold text-slate-800">{displayName}</p>
              <p className="text-xs text-slate-500">{displayEmail}</p>
            </div>
            <Icon
              icon="solar:alt-arrow-up-bold-duotone"
              className={`w-4 h-4 text-slate-400 transition-transform ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        )}

        {/* Dropdown Menu */}
        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />
            <div className={`absolute mb-2 glass-card rounded-2xl shadow-2xl overflow-hidden z-50 animate-slide-up min-w-[260px] ${
              isSidebarOpen ? 'bottom-full left-0 w-full' : 'bottom-full left-0'
            }`}>
              <div className="p-4">
                <div className="flex items-center gap-3 p-3 bg-pink-50 rounded-xl mb-3 border border-pink-100">
                  {profileImage ? (
                    <img
                      src={profileImage}
                      alt={displayName}
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-primary/30 flex-shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 bg-gradient-to-br from-primary to-secondary rounded-full flex items-center justify-center ring-2 ring-primary/30 flex-shrink-0">
                      <span className="text-xs font-bold text-white">{initials}</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-800 text-sm">{displayName}</p>
                    <p className="text-xs text-slate-500 truncate max-w-[180px]">{displayEmail}</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <button 
                    onClick={() => {
                      setIsOpen(false)
                      router.push('/settings')
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 rounded-xl transition-colors"
                  >
                    <Icon icon="solar:settings-bold-duotone" className="w-5 h-5 text-primary" />
                    <span className="font-medium">{t('settings')}</span>
                  </button>
                  <a 
                    href="mailto:support@panddo.com" 
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 rounded-xl transition-colors"
                    onClick={() => setIsOpen(false)}
                  >
                    <Icon icon="solar:question-circle-bold-duotone" className="w-5 h-5 text-slate-400" />
                    <span>{t('helpCenter')}</span>
                  </a>
                </div>

                <div className="h-px bg-slate-200 my-3" />

                <button
                  onClick={() => {
                    setIsOpen(false)
                    setShowLogoutModal(true)
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-red-500 hover:bg-red-50 rounded-xl transition-colors font-medium"
                >
                  <Icon icon="solar:logout-2-bold-duotone" className="w-5 h-5" />
                  <span>{t('logout')}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl animate-scale-in">
            <div className="p-6">
              <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mb-4">
                <Icon icon="solar:logout-bold-duotone" className="w-6 h-6 text-red-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">
                {tAuth('logout')} Panddo?
              </h3>
              <p className="text-slate-600 mb-6">
                {tAuth('logoutConfirm')}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowLogoutModal(false)}
                  className="flex-1 px-4 py-2.5 bg-slate-100 text-slate-800 rounded-lg font-medium hover:bg-slate-200 transition-colors"
                >
                  {tCommon('cancel')}
                </button>
                <button
                  onClick={handleLogout}
                  className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
                >
                  {tCommon('yes')}, {tAuth('logout')}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
