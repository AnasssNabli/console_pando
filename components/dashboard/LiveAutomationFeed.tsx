'use client'

import { useEffect, useState } from 'react'
import { Icon } from '@iconify/react'
import Image from 'next/image'

export interface AutomationEvent {
  id: string
  type: 'ai_response' | 'shopify_order' | 'google_sheets' | 'whatsapp_sent' | 'campaign_sent' | 'flow_triggered'
  title: string
  description: string
  timestamp: Date
  icon: string
  color: string
}

interface LiveAutomationFeedProps {
  events: AutomationEvent[]
}

// Returns the SVG image path for event types that have custom icons
const getEventSvgIcon = (type: string): string | null => {
  switch (type) {
    case 'shopify_order':
      return '/images/shopify.svg'
    case 'google_sheets':
      return '/images/apps/Google_Sheets.svg'
    case 'whatsapp_sent':
      return '/images/whatsapp.svg'
    default:
      return null
  }
}

const getEventIcon = (type: string): { icon: string; color: string } => {
  switch (type) {
    case 'ai_response':
      return { icon: 'solar:dialog-bold-duotone', color: 'text-primary' }
    case 'shopify_order':
      return { icon: 'solar:bag-4-bold-duotone', color: 'text-green-500' }
    case 'google_sheets':
      return { icon: 'solar:document-add-bold-duotone', color: 'text-blue-500' }
    case 'whatsapp_sent':
      return { icon: 'solar:chat-dots-bold-duotone', color: 'text-primary' }
    case 'campaign_sent':
      return { icon: 'solar:letter-bold-duotone', color: 'text-yellow-500' }
    case 'flow_triggered':
      return { icon: 'solar:branching-paths-down-bold-duotone', color: 'text-primary' }
    default:
      return { icon: 'solar:check-circle-bold-duotone', color: 'text-gray-500' }
  }
}

const formatTime = (date: Date, isMounted: boolean): string => {
  // Return static text during SSR to prevent hydration mismatch
  if (!isMounted) return '...'
  
  const now = new Date()
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000) // seconds

  if (diff < 60) return 'Just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export default function LiveAutomationFeed({ events: initialEvents }: LiveAutomationFeedProps) {
  const [mounted, setMounted] = useState(false)
  const [events, setEvents] = useState<AutomationEvent[]>(initialEvents.slice(0, 8))
  
  // Mark component as mounted (client-side only)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    setEvents(initialEvents.slice(0, 8))
  }, [initialEvents])

  // Simulate new events coming in
  useEffect(() => {
    if (initialEvents.length === 0) return

    const interval = setInterval(() => {
      setEvents(prevEvents => {
        // Add a "new" event from the initial events pool
        const randomIndex = Math.floor(Math.random() * initialEvents.length)
        const newEvent = {
          ...initialEvents[randomIndex],
          id: `${initialEvents[randomIndex].id}-${Date.now()}`,
          timestamp: new Date(),
        }
        
        // Keep only the latest 8 events
        const updatedEvents = [newEvent, ...prevEvents].slice(0, 8)
        return updatedEvents
      })
    }, 8000) // New event every 8 seconds

    return () => clearInterval(interval)
  }, [initialEvents])

  return (
    <>
      {events.map((event, index) => {
        const { icon, color } = getEventIcon(event.type)
        
        return (
          <div
            key={event.id}
            className="flex items-start gap-2.5 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-smooth border border-gray-200 dark:border-gray-700 animate-slide-in"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className={`p-1.5 rounded-lg bg-white dark:bg-gray-900 flex-shrink-0`}>
              {getEventSvgIcon(event.type) ? (
                <Image 
                  src={getEventSvgIcon(event.type)!} 
                  alt={event.title}
                  width={16}
                  height={16}
                  className="w-4 h-4"
                />
              ) : (
                <Icon icon={icon} className={`w-4 h-4 ${color}`} />
              )}
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-1 mb-1">
                <p className="text-xs font-semibold text-gray-900 dark:text-white line-clamp-1">
                  {event.title}
                </p>
                <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0 mt-1 animate-pulse-dot" />
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 mb-1">
                {event.description}
              </p>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {formatTime(event.timestamp, mounted)}
              </span>
            </div>
          </div>
        )
      })}
      
      {events.length === 0 && (
        <div className="text-center py-12 text-gray-500 dark:text-gray-400">
          <Icon icon="solar:clock-circle-bold-duotone" className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm">No recent automation events</p>
        </div>
      )}
    </>
  )
}

