'use client'

import { useState, useEffect } from 'react'
import { Icon } from '@iconify/react'
import Sidebar from './Sidebar'
import TopNavbar from './TopNavbar'
import ToastContainer from '@/components/ui/ToastContainer'
import GlobalActivityFeed from '@/components/admin/GlobalActivityFeed'
import { useAffiliateStore } from '@/store/affiliateStore'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activityOpen, setActivityOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const { token, affiliate, setAffiliate } = useAffiliateStore()

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const fetchProfile = async () => {
      if (!token || affiliate?.profileImage !== undefined) return
      
      try {
        const response = await fetch('/api/staff/auth/me', {
          headers: { Authorization: `Bearer ${token}` }
        })
        const data = await response.json()
        
        if (data.success && data.staff) {
          setAffiliate({
            id: data.staff.id,
            name: data.staff.name,
            email: data.staff.email,
            role: 'admin',
            isAdmin: true,
            profileImage: data.staff.profileImage || null,
            commissionRate: 0,
            status: 'active',
            createdAt: data.staff.createdAt
          })
        }
      } catch (error) {
        console.error('Failed to fetch profile:', error)
      }
    }

    if (mounted && token) {
      fetchProfile()
    }
  }, [mounted, token, affiliate?.profileImage, setAffiliate])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('activitySidebarOpen')
      if (saved !== null) {
        setActivityOpen(saved === 'true')
      }
    }
  }, [])

  const toggleActivity = (newState: boolean) => {
    setActivityOpen(newState)
    if (typeof window !== 'undefined') {
      localStorage.setItem('activitySidebarOpen', String(newState))
    }
  }

  const getMainPadding = () => {
    if (!mounted) return ''
    if (!activityOpen) return ''
    return 'xl:pr-[364px] 2xl:pr-[432px]'
  }

  return (
    <div className="min-h-screen bg-[#eef1f7] dark:bg-[#181818] relative">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      {/* Global Activity Sidebar */}
      {mounted && (
        <>
          {activityOpen && (
            <div 
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 xl:hidden"
              onClick={() => toggleActivity(false)}
            />
          )}
          
          <aside 
            className={`fixed top-[73px] right-0 z-50 xl:z-30 h-[calc(100vh-73px)] bg-white border-l border-slate-200 transition-all duration-300 ${
              activityOpen 
                ? 'w-[320px] xl:w-[340px] 2xl:w-[400px] translate-x-0 shadow-lg' 
                : 'w-[320px] translate-x-full'
            }`}
          >
            <div className={`h-full overflow-y-auto transition-opacity duration-300 ${
              activityOpen ? "p-4 xl:p-5 2xl:p-6 opacity-100" : "p-0 opacity-0"
            }`}>
              <GlobalActivityFeed />
            </div>
          </aside>
        </>
      )}
      
      <ToastContainer />
      
      {/* Floating Activity Toggle Button */}
      {mounted && (
        <button
          onClick={() => toggleActivity(!activityOpen)}
          className="fixed bottom-6 right-6 z-40 w-12 h-12 xl:w-14 xl:h-14 panddo-gradient text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center group hover:scale-105"
          title={activityOpen ? "Hide Activity Feed" : "Show Activity Feed"}
        >
          <Icon 
            icon={activityOpen ? "solar:close-circle-bold" : "solar:planet-bold-duotone"} 
            className="w-5 h-5 xl:w-6 xl:h-6 transition-transform group-hover:scale-110" 
          />
        </button>
      )}
      
      <div className="lg:pl-[220px] relative z-10">
        <TopNavbar onMenuClick={() => setSidebarOpen(true)} />
        
        <main className={`mt-[73px] p-4 lg:p-6 xl:p-8 transition-all duration-300 ${getMainPadding()}`}>
          {children}
        </main>
      </div>
    </div>
  )
}
