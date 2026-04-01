'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import SignInForm from '@/components/auth/SignInForm'
import { useAffiliateStore } from '@/store/affiliateStore'

export default function AuthPage() {
  const router = useRouter()
  const { token } = useAffiliateStore()

  useEffect(() => {
    if (token) {
      router.push('/dashboard')
    }
  }, [token, router])

  return (
    <div className="min-h-screen flex bg-[#f8f9fb]">
      {/* Left panel - branding */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden items-center justify-center"
        style={{ background: 'linear-gradient(135deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)' }}>
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 25% 25%, white 1px, transparent 1px), radial-gradient(circle at 75% 75%, white 1px, transparent 1px)', backgroundSize: '50px 50px' }} />
        <div className="relative z-10 text-center px-12 max-w-lg">
          <div className="w-24 h-24 mx-auto mb-8 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
            <img src="/images/LOGO_HD.png" alt="Panddo" className="w-16 h-16 object-contain" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-4">Panddo Console</h1>
          <p className="text-white/80 text-lg leading-relaxed">Manage your Instagram automation platform. Monitor clients, affiliates, analytics, and revenue from one dashboard.</p>
          <div className="mt-12 grid grid-cols-3 gap-6 text-white/90">
            <div><p className="text-3xl font-bold">24/7</p><p className="text-sm text-white/60 mt-1">Monitoring</p></div>
            <div><p className="text-3xl font-bold">Real-time</p><p className="text-sm text-white/60 mt-1">Analytics</p></div>
            <div><p className="text-3xl font-bold">Secure</p><p className="text-sm text-white/60 mt-1">Staff Access</p></div>
          </div>
        </div>
      </div>

      {/* Right panel - form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <div className="lg:hidden text-center mb-8">
            <img src="/images/LOGO_HD.png" alt="Panddo" className="w-20 h-20 mx-auto mb-4 object-contain" />
            <h1 className="text-2xl font-bold text-slate-800">Panddo Console</h1>
          </div>
          <div className="hidden lg:block mb-8">
            <h2 className="text-3xl font-bold text-slate-800">Welcome back</h2>
            <p className="text-slate-500 mt-2">Sign in to your staff account to continue</p>
          </div>
          <SignInForm />
          <p className="text-center text-sm text-slate-400 mt-8">
            Need help? <a href="mailto:support@panddo.com" className="text-primary hover:underline">support@panddo.com</a>
          </p>
        </div>
      </div>
    </div>
  )
}
