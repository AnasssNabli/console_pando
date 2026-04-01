'use client'

import { useEffect } from 'react'
import { Icon } from '@iconify/react'
import { X } from 'lucide-react'

interface ToastProps {
  message: string
  type?: 'success' | 'error' | 'warning' | 'info'
  onClose: () => void
  duration?: number
}

export default function Toast({ message, type = 'info', onClose, duration = 3000 }: ToastProps) {
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(onClose, duration)
      return () => clearTimeout(timer)
    }
  }, [duration, onClose])

  const styles = {
    success: {
      bg: 'bg-green-500/10 dark:bg-green-500/20',
      border: 'border-green-500/50',
      text: 'text-green-700 dark:text-green-400',
      icon: 'solar:check-circle-bold',
      iconColor: 'text-green-500'
    },
    error: {
      bg: 'bg-red-500/10 dark:bg-red-500/20',
      border: 'border-red-500/50',
      text: 'text-red-700 dark:text-red-400',
      icon: 'solar:close-circle-bold',
      iconColor: 'text-red-500'
    },
    warning: {
      bg: 'bg-yellow-500/10 dark:bg-yellow-500/20',
      border: 'border-yellow-500/50',
      text: 'text-yellow-700 dark:text-yellow-400',
      icon: 'solar:danger-triangle-bold',
      iconColor: 'text-yellow-500'
    },
    info: {
      bg: 'bg-blue-500/10 dark:bg-blue-500/20',
      border: 'border-blue-500/50',
      text: 'text-blue-700 dark:text-blue-400',
      icon: 'solar:info-circle-bold',
      iconColor: 'text-blue-500'
    }
  }

  const style = styles[type]

  return (
    <div className={`w-full max-w-md animate-slide-up`}>
      <div className={`flex items-start gap-3 p-4 rounded-xl border ${style.bg} ${style.border} backdrop-blur-xl shadow-2xl`}
        style={{
          backdropFilter: 'blur(16px) saturate(150%)',
          WebkitBackdropFilter: 'blur(16px) saturate(150%)',
        }}
      >
        <Icon icon={style.icon} className={`text-2xl ${style.iconColor} flex-shrink-0 mt-0.5`} />
        <p className={`${style.text} text-sm font-medium flex-1`}>
          {message}
        </p>
        <button
          onClick={onClose}
          className={`${style.text} hover:opacity-70 transition-opacity flex-shrink-0`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

