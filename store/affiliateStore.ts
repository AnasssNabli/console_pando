// DEPRECATED: This file is kept for backward compatibility
// Use '@/store/staffStore' for new code

// Re-export everything from staffStore
export { useStaffStore, useStaffStore as useAffiliateStore, type Staff } from './staffStore'

// Legacy type alias for compatibility
export type Affiliate = import('./staffStore').Staff
