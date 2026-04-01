'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'

export default function Home() {
  const router = useRouter()
  const { token } = useAffiliateStore()

  useEffect(() => {
    // Redirect based on authentication status
    if (token) {
      router.push('/dashboard')
    } else {
      router.push('/auth')
    }
  }, [token, router])

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#f8f9fb]">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4" />
        <p className="text-slate-500">Redirecting...</p>
      </div>
    </div>
  )
}


