'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'

export default function LinksPage() {
  const router = useRouter()
  const { affiliate, token } = useAffiliateStore()
  const [baseUrl, setBaseUrl] = useState('https://yourapp.com')
  const [utmSource, setUtmSource] = useState('')
  const [utmMedium, setUtmMedium] = useState('')
  const [utmCampaign, setUtmCampaign] = useState('')
  const [copied, setCopied] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && (!token || !affiliate)) {
      router.push('/auth')
    }
  }, [mounted, token, affiliate, router])

  if (!mounted || !token || !affiliate) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  const generatedLink = () => {
    const params = new URLSearchParams()
    params.append('aff', affiliate.id)
    if (utmSource) params.append('utm_source', utmSource)
    if (utmMedium) params.append('utm_medium', utmMedium)
    if (utmCampaign) params.append('utm_campaign', utmCampaign)
    return `${baseUrl}?${params.toString()}`
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedLink())
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <DashboardLayout>
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Generate Tracking Links
        </h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          Create custom affiliate links with UTM parameters
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Link Builder */}
        <div className="glass-card p-6 space-y-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Link Builder
          </h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Base URL
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://yourapp.com"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              UTM Source
            </label>
            <input
              type="text"
              value={utmSource}
              onChange={(e) => setUtmSource(e.target.value)}
              placeholder="facebook, twitter, email, etc."
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              UTM Medium
            </label>
            <input
              type="text"
              value={utmMedium}
              onChange={(e) => setUtmMedium(e.target.value)}
              placeholder="social, cpc, email, etc."
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              UTM Campaign
            </label>
            <input
              type="text"
              value={utmCampaign}
              onChange={(e) => setUtmCampaign(e.target.value)}
              placeholder="summer_sale, launch, etc."
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
        </div>

        {/* Generated Link */}
        <div className="glass-card p-6 space-y-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Your Tracking Link
          </h2>

          <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 font-medium">
              Generated URL:
            </p>
            <p className="text-sm text-gray-900 dark:text-white font-mono break-all">
              {generatedLink()}
            </p>
          </div>

          <button
            onClick={copyToClipboard}
            className="w-full px-6 py-3 bg-primary hover:bg-primary/90 text-white font-medium rounded-lg transition-smooth flex items-center justify-center gap-2"
          >
            <Icon icon={copied ? "solar:check-circle-bold" : "solar:copy-bold"} className="text-xl" />
            {copied ? 'Copied!' : 'Copy Link'}
          </button>

          <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
              Quick Links
            </h3>
            <div className="space-y-2">
              {[
                { name: 'Facebook', source: 'facebook', medium: 'social' },
                { name: 'Twitter', source: 'twitter', medium: 'social' },
                { name: 'Email Newsletter', source: 'email', medium: 'email' },
                { name: 'Blog Post', source: 'blog', medium: 'referral' }
              ].map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => {
                    setUtmSource(preset.source)
                    setUtmMedium(preset.medium)
                    setUtmCampaign('')
                  }}
                  className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-smooth"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="glass-card p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          How to Use Your Affiliate Links
        </h2>
        <div className="space-y-3 text-sm text-gray-600 dark:text-gray-400">
          <div className="flex gap-3">
            <Icon icon="solar:check-circle-bold" className="text-xl text-green-500 flex-shrink-0 mt-0.5" />
            <p>
              Share your tracking link on social media, blog posts, or anywhere online
            </p>
          </div>
          <div className="flex gap-3">
            <Icon icon="solar:check-circle-bold" className="text-xl text-green-500 flex-shrink-0 mt-0.5" />
            <p>
              Use different UTM parameters to track performance across different channels
            </p>
          </div>
          <div className="flex gap-3">
            <Icon icon="solar:check-circle-bold" className="text-xl text-green-500 flex-shrink-0 mt-0.5" />
            <p>
              When someone clicks your link and signs up, you'll earn a commission
            </p>
          </div>
          <div className="flex gap-3">
            <Icon icon="solar:check-circle-bold" className="text-xl text-green-500 flex-shrink-0 mt-0.5" />
            <p>
              Track your clicks and conversions in real-time from your dashboard
            </p>
          </div>
        </div>
      </div>
    </div>
    </DashboardLayout>
  )
}

