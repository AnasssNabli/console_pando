'use client'

import { X } from 'lucide-react'
import ActivityFeed from '@/components/affiliate/ActivityFeed'
import { useToastStore } from '@/store/toastStore'
import clsx from 'clsx'

export default function RightSidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { isModalOpen } = useToastStore()
  return (
    <>
      {/* Backdrop for mobile/tablet */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={clsx(
          'fixed top-[73px] right-0 z-50 h-[calc(100vh-73px)] w-80 backdrop-blur-xl bg-white/95 dark:bg-gray-900/95 border-l border-gray-200/50 dark:border-white/10 transition-all duration-300',
          // On mobile/tablet: slide over with backdrop
          'lg:z-30',
          // Slide animation
          isOpen && !isModalOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full lg:translate-x-0 lg:w-0 lg:border-0',
          // Hide when modal is open
          isModalOpen && 'opacity-0 pointer-events-none'
        )}
        style={{
          backdropFilter: 'blur(16px) saturate(150%)',
          WebkitBackdropFilter: 'blur(16px) saturate(150%)',
        }}
      >
        {/* Close button for mobile */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-background rounded-lg transition-smooth text-gray-600 dark:text-white z-10"
        >
          <X className="w-5 h-5" />
        </button>

        <div className={clsx(
          "h-full overflow-y-auto transition-all duration-300",
          isOpen ? "p-6 opacity-100" : "p-0 opacity-0 lg:opacity-0"
        )}>
          <ActivityFeed />
        </div>
      </aside>
    </>
  )
}

