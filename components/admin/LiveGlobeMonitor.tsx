'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import { useAffiliateStore } from '@/store/affiliateStore'
import { useTranslations } from '@/lib/useTranslations'

const Globe = dynamic(() => import('react-globe.gl'), { ssr: false })

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  }).then((res) => res.json())

const countryCoordinates: Record<string, { lat: number; lng: number; name: string }> = {
  // North America
  US: { lat: 37.0902, lng: -95.7129, name: 'United States' },
  CA: { lat: 56.1304, lng: -106.3468, name: 'Canada' },
  MX: { lat: 23.6345, lng: -102.5528, name: 'Mexico' },
  // Europe
  GB: { lat: 55.3781, lng: -3.436, name: 'United Kingdom' },
  FR: { lat: 46.2276, lng: 2.2137, name: 'France' },
  DE: { lat: 51.1657, lng: 10.4515, name: 'Germany' },
  ES: { lat: 40.4637, lng: -3.7492, name: 'Spain' },
  IT: { lat: 41.8719, lng: 12.5674, name: 'Italy' },
  NL: { lat: 52.1326, lng: 5.2913, name: 'Netherlands' },
  BE: { lat: 50.5039, lng: 4.4699, name: 'Belgium' },
  SE: { lat: 60.1282, lng: 18.6435, name: 'Sweden' },
  NO: { lat: 60.472, lng: 8.4689, name: 'Norway' },
  DK: { lat: 56.2639, lng: 9.5018, name: 'Denmark' },
  FI: { lat: 61.9241, lng: 25.7482, name: 'Finland' },
  PL: { lat: 51.9194, lng: 19.1451, name: 'Poland' },
  PT: { lat: 39.3999, lng: -8.2245, name: 'Portugal' },
  CH: { lat: 46.8182, lng: 8.2275, name: 'Switzerland' },
  AT: { lat: 47.5162, lng: 14.5501, name: 'Austria' },
  IE: { lat: 53.1424, lng: -7.6921, name: 'Ireland' },
  GR: { lat: 39.0742, lng: 21.8243, name: 'Greece' },
  CZ: { lat: 49.8175, lng: 15.473, name: 'Czech Republic' },
  RO: { lat: 45.9432, lng: 24.9668, name: 'Romania' },
  HU: { lat: 47.1625, lng: 19.5033, name: 'Hungary' },
  UA: { lat: 48.3794, lng: 31.1656, name: 'Ukraine' },
  RU: { lat: 61.524, lng: 105.3188, name: 'Russia' },
  // Africa
  MA: { lat: 31.7917, lng: -7.0926, name: 'Morocco' },
  DZ: { lat: 28.0339, lng: 1.6596, name: 'Algeria' },
  TN: { lat: 33.8869, lng: 9.5375, name: 'Tunisia' },
  EG: { lat: 26.8206, lng: 30.8025, name: 'Egypt' },
  NG: { lat: 9.082, lng: 8.6753, name: 'Nigeria' },
  ZA: { lat: -30.5595, lng: 22.9375, name: 'South Africa' },
  KE: { lat: -0.0236, lng: 37.9062, name: 'Kenya' },
  GH: { lat: 7.9465, lng: -1.0232, name: 'Ghana' },
  SN: { lat: 14.4974, lng: -14.4524, name: 'Senegal' },
  CI: { lat: 7.54, lng: -5.5471, name: 'Ivory Coast' },
  // Middle East
  SA: { lat: 23.8859, lng: 45.0792, name: 'Saudi Arabia' },
  AE: { lat: 23.4241, lng: 53.8478, name: 'UAE' },
  IL: { lat: 31.0461, lng: 34.8516, name: 'Israel' },
  TR: { lat: 38.9637, lng: 35.2433, name: 'Turkey' },
  IR: { lat: 32.4279, lng: 53.688, name: 'Iran' },
  IQ: { lat: 33.2232, lng: 43.6793, name: 'Iraq' },
  JO: { lat: 30.5852, lng: 36.2384, name: 'Jordan' },
  LB: { lat: 33.8547, lng: 35.8623, name: 'Lebanon' },
  KW: { lat: 29.3117, lng: 47.4818, name: 'Kuwait' },
  QA: { lat: 25.3548, lng: 51.1839, name: 'Qatar' },
  BH: { lat: 26.0667, lng: 50.5577, name: 'Bahrain' },
  OM: { lat: 21.4735, lng: 55.9754, name: 'Oman' },
  // Asia
  IN: { lat: 20.5937, lng: 78.9629, name: 'India' },
  CN: { lat: 35.8617, lng: 104.1954, name: 'China' },
  JP: { lat: 36.2048, lng: 138.2529, name: 'Japan' },
  KR: { lat: 35.9078, lng: 127.7669, name: 'South Korea' },
  TH: { lat: 15.87, lng: 100.9925, name: 'Thailand' },
  SG: { lat: 1.3521, lng: 103.8198, name: 'Singapore' },
  MY: { lat: 4.2105, lng: 101.9758, name: 'Malaysia' },
  ID: { lat: -0.7893, lng: 113.9213, name: 'Indonesia' },
  PH: { lat: 12.8797, lng: 121.774, name: 'Philippines' },
  VN: { lat: 14.0583, lng: 108.2772, name: 'Vietnam' },
  PK: { lat: 30.3753, lng: 69.3451, name: 'Pakistan' },
  BD: { lat: 23.685, lng: 90.3563, name: 'Bangladesh' },
  // South America
  BR: { lat: -14.235, lng: -51.9253, name: 'Brazil' },
  AR: { lat: -38.4161, lng: -63.6167, name: 'Argentina' },
  CL: { lat: -35.6751, lng: -71.543, name: 'Chile' },
  CO: { lat: 4.5709, lng: -74.2973, name: 'Colombia' },
  PE: { lat: -9.19, lng: -75.0152, name: 'Peru' },
  VE: { lat: 6.4238, lng: -66.5897, name: 'Venezuela' },
  // Oceania
  AU: { lat: -25.2744, lng: 133.7751, name: 'Australia' },
  NZ: { lat: -40.9006, lng: 174.886, name: 'New Zealand' },
}

// Get flag emoji from country code
const getFlagEmoji = (countryCode: string) => {
  if (!countryCode || countryCode === 'Unknown') return '🌍'
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map((char) => 127397 + char.charCodeAt(0))
  return String.fromCodePoint(...codePoints)
}

export default function LiveGlobeMonitor() {
  const { token } = useAffiliateStore()
  const { t } = useTranslations('globe')
  const { t: tCommon } = useTranslations('common')
  const containerRef = useRef<HTMLDivElement>(null)
  const modalContainerRef = useRef<HTMLDivElement>(null)
  const [dims, setDims] = useState({ width: 500, height: 500 })
  const [modalDims, setModalDims] = useState({ width: 800, height: 600 })
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Responsive sizing
  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const size = Math.min(rect.width, 520)
      setDims({ width: size, height: size })
    }
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  // Modal sizing
  useEffect(() => {
    if (isModalOpen) {
      const updateModalSize = () => {
        const width = Math.min(window.innerWidth - 48, 1200)
        const height = Math.min(window.innerHeight - 120, 800)
        setModalDims({ width, height })
      }
      updateModalSize()
      window.addEventListener('resize', updateModalSize)
      return () => window.removeEventListener('resize', updateModalSize)
    }
  }, [isModalOpen])

  // Close modal on escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false)
    }
    if (isModalOpen) {
      document.addEventListener('keydown', handleEscape)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = ''
    }
  }, [isModalOpen])


  const { data } = useSWR(
    token ? ['/api/admin/global-activity?limit=20', token] : null,
    ([url, token]) => fetcher(url, token),
    {
      refreshInterval: 2000
    }
  )

  // Convert countries to globe points
  const points = useMemo(() => {
    const items = data?.stats?.activeCountries || []
    return items
      .map((country: any) => {
        const coords = countryCoordinates[country.country]
        if (!coords) return null
        const size = Math.min(0.25, Math.max(0.08, country.count / 200))
        return {
          lat: coords.lat,
          lng: coords.lng,
          size,
          color: '#ee2a7b',
          name: coords.name,
          count: country.count
        }
      })
      .filter(Boolean)
  }, [data])

  // Loading state
  if (!data) {
    return (
      <div className="glass-card p-4 lg:p-6">
        <div className="flex items-center justify-between mb-4 lg:mb-6">
          <h3 className="text-base lg:text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Icon icon="solar:global-bold-duotone" className="text-xl lg:text-2xl text-primary animate-pulse" />
            {t('liveGlobalActivity')}
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-gray-500 dark:text-gray-400">Loading...</span>
          </div>
        </div>

        <div className="flex flex-col xl:flex-row gap-4 lg:gap-6 items-center">
          {/* Countries Skeleton - Left */}
          <div className="w-full xl:w-64 2xl:w-72 flex-shrink-0 space-y-2 lg:space-y-3">
            <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-40 mb-3 lg:mb-4 animate-pulse" />
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 lg:h-14 bg-gray-200/50 dark:bg-gray-700/50 rounded-xl animate-pulse" />
            ))}
          </div>

          {/* Globe Skeleton - Right */}
          <div className="flex-1 flex items-center justify-center py-4 lg:py-8">
            <div className="w-64 h-64 lg:w-80 lg:h-80 rounded-full bg-gradient-to-br from-primary/30 via-primary/10 to-primary/5 animate-pulse" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="glass-card p-4 lg:p-6">
      <div className="flex items-center justify-between mb-4 lg:mb-6">
        <h3 className="text-base lg:text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Icon icon="solar:global-bold-duotone" className="text-xl lg:text-2xl text-primary" />
          {t('liveGlobalActivity')}
        </h3>
        <div className="flex items-center gap-2 lg:gap-3">
          <button
            onClick={() => setIsModalOpen(true)}
            className="p-1.5 lg:p-2 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary transition-all"
            title="Fullscreen Globe"
          >
            <Icon icon="solar:full-screen-bold" className="text-base lg:text-lg" />
          </button>
          <div className="flex items-center gap-1.5 lg:gap-2 text-xs">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-gray-500 dark:text-gray-400">
              {data?.stats?.liveVisitors || 0} {tCommon('online')}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-4 lg:gap-6 items-center">
        {/* Top Countries - Left Side */}
        {data?.stats?.activeCountries && data.stats.activeCountries.length > 0 && (
          <div className="w-full xl:w-64 2xl:w-72 flex-shrink-0 space-y-2 lg:space-y-3">
            <h4 className="text-xs lg:text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 lg:mb-4 flex items-center gap-2">
              <Icon icon="solar:map-bold-duotone" className="text-base lg:text-lg text-primary" />
              Top Active Countries (24h)
            </h4>
            {data.stats.activeCountries.slice(0, 5).map((country: any) => (
              <div
                key={country.country}
                className="flex items-center gap-2 lg:gap-3 px-3 lg:px-4 py-2 lg:py-3 bg-gray-50/50 dark:bg-gray-800/30 rounded-lg lg:rounded-xl hover:bg-gray-100/70 dark:hover:bg-gray-800/50 transition-all border border-transparent hover:border-primary/20"
              >
                <span className="text-lg lg:text-2xl">{getFlagEmoji(country.country)}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs lg:text-sm font-medium text-gray-900 dark:text-white truncate">
                    {countryCoordinates[country.country]?.name || country.country}
                  </div>
                  <div className="text-[10px] lg:text-xs text-gray-500 dark:text-gray-400">
                    {country.count} visits
                  </div>
                </div>
                <div className="w-12 lg:w-16 h-1.5 lg:h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, (country.count / (data.stats.activeCountries[0]?.count || 1)) * 100)}%`
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Globe - Right Side */}
        <div ref={containerRef} className="flex-1 flex items-center justify-center">
          <Globe
            width={dims.width}
            height={400}
            globeImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-blue-marble.jpg"
            bumpImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-topology.png"
            backgroundColor="rgba(0,0,0,0)"
            pointsData={points as any[]}
            pointAltitude="size"
            pointColor="color"
            pointRadius={0.7}
            pointLabel={(d: any) => `${d.name}: ${d.count} visits`}
            atmosphereColor="#ee2a7b"
            atmosphereAltitude={0.25}
            showAtmosphere
            showGlobe
            animateIn
          />
        </div>
      </div>

      {/* Fullscreen Modal - Using Portal to render at document root */}
      {isModalOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[99999]">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/85 backdrop-blur-xl"
            onClick={() => setIsModalOpen(false)}
          />
          
          {/* Close Button - Top Right */}
          <button
            onClick={() => setIsModalOpen(false)}
            className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all z-10"
          >
            <Icon icon="solar:close-circle-bold" className="text-3xl" />
          </button>

          {/* Title - Top Center */}
          <div className="absolute top-8 left-1/2 -translate-x-1/2 text-center z-10">
            <h2 className="text-2xl font-bold text-white flex items-center gap-3">
              <Icon icon="solar:global-bold-duotone" className="text-3xl text-primary" />
              {t('liveGlobalActivity')}
            </h2>
            <p className="text-sm text-white/70 mt-2 flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
              {data?.stats?.liveVisitors || 0} {t('visitorsOnlineNow')}
            </p>
          </div>

          {/* Globe - Center */}
          <div className="absolute inset-0 flex items-center justify-center" ref={modalContainerRef}>
            <Globe
              width={modalDims.width}
              height={modalDims.height}
              globeImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-blue-marble.jpg"
              bumpImageUrl="https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-topology.png"
              backgroundColor="rgba(0,0,0,0)"
              pointsData={points as any[]}
              pointAltitude={(d: any) => d.size * 2}
              pointColor="color"
              pointRadius={1.2}
              pointLabel={(d: any) => `<div class="bg-black/80 backdrop-blur px-3 py-2 rounded-lg text-white text-sm">${d.name}: ${d.count} visits</div>`}
              atmosphereColor="#ee2a7b"
              atmosphereAltitude={0.25}
              showAtmosphere
              showGlobe
              animateIn
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}
