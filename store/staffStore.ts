'use client'

import { create } from 'zustand'

// Staff member interface
export interface Staff {
  id: string
  name: string
  email: string
  role: 'owner' | 'admin' | 'agent'
  status: 'active' | 'suspended'
  profileImage?: string | null
  createdAt?: string
}

interface StaffState {
  // Auth state
  staff: Staff | null
  token: string | null
  isAuthenticated: boolean
  isAdmin: boolean
  isLoading: boolean
  _hasHydrated: boolean

  // Actions
  setStaff: (staff: Staff | null) => void
  setToken: (token: string | null) => void
  signOut: () => void
  hydrate: () => void

  // Legacy aliases for backward compatibility
  affiliate: Staff | null
  setAffiliate: (staff: Staff | null) => void
}

// Helper function to check if token belongs to an admin or owner
const isAdminToken = (token: string | null): boolean => {
  if (!token) return false
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return false
    const payload = JSON.parse(atob(parts[1]))
    // Check if it's a staff token AND the role is 'admin' or 'owner'
    return !!payload.staffId && (payload.role === 'admin' || payload.role === 'owner')
  } catch {
    return false
  }
}

export const useStaffStore = create<StaffState>((set, get) => {
  const setStaff = (staff: Staff | null) => 
    set({ 
      staff, 
      affiliate: staff, // Keep alias in sync
      isAuthenticated: !!staff, 
      isAdmin: staff?.role === 'admin' || staff?.role === 'owner',
      isLoading: false 
    })

  return {
    // Initial state - starts empty, hydrated on client
    staff: null,
    affiliate: null, // Legacy alias
    token: null,
    isAuthenticated: false,
    isAdmin: false,
    isLoading: true,
    _hasHydrated: false,

    // Hydrate from localStorage on client
    hydrate: () => {
      if (get()._hasHydrated) return
      
      if (typeof window !== 'undefined') {
        // Check for new key first, then legacy key for migration
        let token = localStorage.getItem('staff_token')
        if (!token) {
          token = localStorage.getItem('affiliate_token')
          // Migrate to new key if found
          if (token) {
            localStorage.setItem('staff_token', token)
            localStorage.removeItem('affiliate_token')
          }
        }
        const isAdmin = isAdminToken(token)
        set({ 
          token, 
          isAdmin, 
          isAuthenticated: !!token,
          isLoading: false,
          _hasHydrated: true 
        })
      } else {
        set({ _hasHydrated: true, isLoading: false })
      }
    },

    // Actions
    setStaff,
    setAffiliate: setStaff, // Legacy alias

    setToken: (token) => {
      if (typeof window !== 'undefined') {
        if (token) {
          localStorage.setItem('staff_token', token)
        } else {
          localStorage.removeItem('staff_token')
        }
      }
      const isAdmin = isAdminToken(token)
      set({ token, isAdmin, isAuthenticated: !!token })
    },

    signOut: () => {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('staff_token')
        localStorage.removeItem('affiliate_token') // Clean up legacy key
      }
      set({
        staff: null,
        affiliate: null,
        token: null,
        isAuthenticated: false,
        isAdmin: false
      })
    }
  }
})

// Export alias for backward compatibility during migration
export const useAffiliateStore = useStaffStore
