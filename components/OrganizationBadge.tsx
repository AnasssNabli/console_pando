'use client'

import { useOrganizationStore } from '@/store/organizationStore'
import { Building2 } from 'lucide-react'

export default function OrganizationBadge() {
  const { currentOrganization } = useOrganizationStore()

  if (!currentOrganization) return null

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 text-primary rounded-lg text-sm">
      <Building2 className="w-3.5 h-3.5" />
      <span className="font-medium">{currentOrganization.name}</span>
    </div>
  )
}




















