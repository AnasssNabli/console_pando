import { create } from 'zustand'

export interface Organization {
  id: string
  name: string
  logo?: string
  createdAt: string
  role: 'owner' | 'admin' | 'member'
}

interface OrganizationState {
  organizations: Organization[]
  currentOrganization: Organization | null
  setCurrentOrganization: (org: Organization) => void
  addOrganization: (org: Organization) => void
}

const mockOrganizations: Organization[] = [
  { id: '1', name: 'My Organization', logo: '/images/logo.gif', role: 'owner', createdAt: '2024-01-15' },
  { id: '2', name: 'E-commerce Store', logo: '/images/shopify.svg', role: 'admin', createdAt: '2024-02-20' },
  { id: '3', name: 'Marketing Agency', logo: '/images/instagram.svg', role: 'member', createdAt: '2024-03-10' },
]

// Load current organization from localStorage
const loadCurrentOrganization = (): Organization => {
  if (typeof window === 'undefined') return mockOrganizations[0]
  
  try {
    const savedOrgId = localStorage.getItem('currentOrganization')
    if (savedOrgId) {
      const org = mockOrganizations.find(o => o.id === savedOrgId)
      if (org) return org
    }
  } catch (error) {
    console.error('Error loading organization:', error)
  }
  
  return mockOrganizations[0]
}

export const useOrganizationStore = create<OrganizationState>((set) => ({
  organizations: mockOrganizations,
  currentOrganization: loadCurrentOrganization(),
  
  setCurrentOrganization: (org) => {
    set({ currentOrganization: org })
    if (typeof window !== 'undefined') {
      localStorage.setItem('currentOrganization', org.id)
    }
  },
  
  addOrganization: (org) => set((state) => ({
    organizations: [...state.organizations, org]
  })),
}))

