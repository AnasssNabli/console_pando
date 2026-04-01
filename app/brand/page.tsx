'use client'

import { useState } from 'react'
import Image from 'next/image'

interface AssetCard {
  name: string
  description: string
  preview: string
  downloadUrl: string
  type: 'image' | 'svg' | 'color'
  colorValue?: string
}

const logoAssets: AssetCard[] = [
  {
    name: 'Logo PNG',
    description: 'High resolution PNG format',
    preview: '/images/LOGO_HD.png',
    downloadUrl: '/images/LOGO_HD.png',
    type: 'image',
  },
  {
    name: 'Logo Animated',
    description: 'Animated GIF version',
    preview: '/images/logo.gif',
    downloadUrl: '/images/logo.gif',
    type: 'image',
  },
]

const integrationAssets: AssetCard[] = [
  {
    name: 'WhatsApp',
    description: 'WhatsApp integration icon',
    preview: '/images/whatsapp.svg',
    downloadUrl: '/images/whatsapp.svg',
    type: 'svg',
  },
  {
    name: 'Instagram',
    description: 'Instagram integration icon',
    preview: '/images/instagram.svg',
    downloadUrl: '/images/instagram.svg',
    type: 'svg',
  },
  {
    name: 'Facebook',
    description: 'Facebook integration icon',
    preview: '/images/facebook.svg',
    downloadUrl: '/images/facebook.svg',
    type: 'svg',
  },
  {
    name: 'Shopify',
    description: 'Shopify e-commerce integration',
    preview: '/images/shopify.svg',
    downloadUrl: '/images/shopify.svg',
    type: 'svg',
  },
  {
    name: 'WooCommerce',
    description: 'WooCommerce integration',
    preview: '/images/woo.svg',
    downloadUrl: '/images/woo.svg',
    type: 'svg',
  },
  {
    name: 'YouCan',
    description: 'YouCan e-commerce integration',
    preview: '/images/youcan.svg',
    downloadUrl: '/images/youcan.svg',
    type: 'svg',
  },
  {
    name: 'LightFunnels',
    description: 'LightFunnels integration',
    preview: '/images/lightfunnel.svg',
    downloadUrl: '/images/lightfunnel.svg',
    type: 'svg',
  },
]

const colorAssets: AssetCard[] = [
  {
    name: 'Primary Color',
    description: 'Main brand color - Pink',
    preview: '#ee2a7b',
    downloadUrl: '',
    type: 'color',
    colorValue: '#ee2a7b',
  },
]

function DownloadIcon() {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="18" 
      height="18" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  )
}

function CopyIcon() {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="18" 
      height="18" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="18" 
      height="18" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function AssetCardComponent({ asset }: { asset: AssetCard }) {
  const [copied, setCopied] = useState(false)

  const handleDownload = async () => {
    if (asset.type === 'color' && asset.colorValue) {
      await navigator.clipboard.writeText(asset.colorValue)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      return
    }

    // For images and SVGs, trigger download
    const link = document.createElement('a')
    link.href = asset.downloadUrl
    link.download = asset.downloadUrl.split('/').pop() || 'download'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="group relative bg-white dark:bg-gray-800/60 rounded-2xl border border-gray-200 dark:border-gray-700/50 overflow-hidden transition-all duration-300 hover:shadow-xl hover:shadow-primary/10 hover:border-primary/50 hover:-translate-y-1">
      {/* Preview Area */}
      <div className="relative h-40 flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900/50 dark:to-gray-800/50 p-6">
        {asset.type === 'color' ? (
          <div 
            className="w-24 h-24 rounded-2xl shadow-lg transition-transform group-hover:scale-110"
            style={{ backgroundColor: asset.colorValue }}
          />
        ) : (
          <div className="relative w-full h-full flex items-center justify-center">
            <Image
              src={asset.preview}
              alt={asset.name}
              width={120}
              height={120}
              className="object-contain max-h-28 transition-transform group-hover:scale-110"
              unoptimized={asset.type === 'svg' || asset.preview.endsWith('.gif')}
            />
          </div>
        )}
        
        {/* Decorative gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-white/20 to-transparent dark:from-gray-800/20 pointer-events-none" />
      </div>

      {/* Content */}
      <div className="p-5">
        <h3 className="font-semibold text-gray-900 dark:text-white text-lg mb-1">
          {asset.name}
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          {asset.description}
        </p>
        
        {asset.type === 'color' && asset.colorValue && (
          <div className="mb-4 flex items-center gap-2">
            <code className="px-3 py-1.5 bg-gray-100 dark:bg-gray-700 rounded-lg text-sm font-mono text-gray-700 dark:text-gray-300">
              {asset.colorValue}
            </code>
          </div>
        )}

        <button
          onClick={handleDownload}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white font-medium rounded-xl transition-all duration-200 hover:shadow-lg hover:shadow-primary/25 active:scale-[0.98]"
        >
          {asset.type === 'color' ? (
            copied ? (
              <>
                <CheckIcon />
                Copied!
              </>
            ) : (
              <>
                <CopyIcon />
                Copy Color
              </>
            )
          ) : (
            <>
              <DownloadIcon />
              Download
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default function BrandAssetsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100 dark:from-gray-900 dark:via-gray-900 dark:to-gray-800">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-40 dark:opacity-20">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-primary/30 rounded-full blur-3xl" />
        </div>
        
        <div className="relative max-w-6xl mx-auto px-6 pt-16 pb-12">
          {/* Logo */}
          <div className="flex justify-center mb-8">
            <Image
              src="/images/LOGO_HD.png"
              alt="Panddo"
              width={96}
              height={96}
              className="h-24 w-24 object-contain"
            />
          </div>
          
          <h1 className="text-4xl md:text-5xl font-bold text-center text-gray-900 dark:text-white mb-4">
            Brand Assets
          </h1>
          <p className="text-lg text-center text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Download official Panddo logos, integration icons, and brand colors for your content and promotions.
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-6 pb-20">
        {/* Logo Section */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                <circle cx="9" cy="9" r="2"/>
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Logo
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {logoAssets.map((asset) => (
              <AssetCardComponent key={asset.name} asset={asset} />
            ))}
          </div>
        </section>

        {/* Integrations Section */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
                <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/>
                <path d="m9 12 2 2 4-4"/>
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Integrations
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {integrationAssets.map((asset) => (
              <AssetCardComponent key={asset.name} asset={asset} />
            ))}
          </div>
        </section>

        {/* Colors Section */}
        <section>
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
                <circle cx="13.5" cy="6.5" r="2.5"/>
                <circle cx="6.5" cy="12" r="2.5"/>
                <circle cx="13.5" cy="17.5" r="2.5"/>
                <path d="M16 6.5h5"/>
                <path d="M9 12h8"/>
                <path d="M16 17.5h5"/>
                <path d="M3 6.5h1"/>
                <path d="M3 12h1"/>
                <path d="M3 17.5h1"/>
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Brand Colors
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {colorAssets.map((asset) => (
              <AssetCardComponent key={asset.name} asset={asset} />
            ))}
          </div>
        </section>

        {/* Footer Note */}
        <div className="mt-16 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary">
              <circle cx="12" cy="12" r="10"/>
              <path d="M12 16v-4"/>
              <path d="M12 8h.01"/>
            </svg>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Please use these assets responsibly and in accordance with our brand guidelines.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

