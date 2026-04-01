'use client'

import { createContext, useContext, useState, ReactNode, useEffect } from 'react'

interface NavigationLoadingContextType {
  showLoading: () => void
  hideLoading: () => void
  isLoading: boolean
}

const NavigationLoadingContext = createContext<NavigationLoadingContextType>({
  showLoading: () => {},
  hideLoading: () => {},
  isLoading: false,
})

export const useNavigationLoading = () => useContext(NavigationLoadingContext)

export function NavigationLoadingProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(false)
  const [progressWidth, setProgressWidth] = useState(0)

  const showLoading = () => {
    setIsLoading(true)
    setProgressWidth(0)
  }

  const hideLoading = () => {
    setProgressWidth(100)
    // Small delay to show complete progress before hiding
    setTimeout(() => {
      setIsLoading(false)
      setProgressWidth(0)
    }, 150)
  }

  // Animate progress bar
  useEffect(() => {
    if (!isLoading) return
    
    // Fast initial progress, then slow down
    const intervals = [
      { delay: 0, width: 30 },
      { delay: 100, width: 50 },
      { delay: 300, width: 65 },
      { delay: 600, width: 75 },
      { delay: 1000, width: 85 },
      { delay: 2000, width: 90 },
      { delay: 3000, width: 95 },
    ]
    
    const timeouts = intervals.map(({ delay, width }) => 
      setTimeout(() => setProgressWidth(width), delay)
    )
    
    return () => timeouts.forEach(clearTimeout)
  }, [isLoading])

  return (
    <NavigationLoadingContext.Provider value={{ showLoading, hideLoading, isLoading }}>
      {/* Top Progress Bar - Always visible when loading */}
      {isLoading && (
        <div className="fixed top-0 left-0 right-0 z-[10000] h-1 bg-slate-200/30">
          <div 
            className="h-full bg-gradient-to-r from-[#f9ce34] via-primary to-secondary transition-all duration-300 ease-out shadow-[0_0_10px_rgba(238,42,123,0.6),0_0_20px_rgba(238,42,123,0.3)]"
            style={{ width: `${progressWidth}%` }}
          />
          {/* Animated shine effect */}
          <div 
            className="absolute top-0 h-full w-32 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-[shimmer_1.5s_infinite]"
            style={{ left: `${Math.min(progressWidth - 10, 90)}%` }}
          />
        </div>
      )}
      
      {children}
    </NavigationLoadingContext.Provider>
  )
}





