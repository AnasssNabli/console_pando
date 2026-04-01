'use client'

import { useEffect, useState } from 'react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import dynamic from 'next/dynamic'

// Dynamically import SwaggerUI to avoid SSR issues
const SwaggerUI = dynamic(() => import('swagger-ui-react'), { ssr: false })
import 'swagger-ui-react/swagger-ui.css'

export default function DocumentationPage() {
  const [spec, setSpec] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [serverUrl, setServerUrl] = useState<string>('http://localhost:3000')
  const [customSpec, setCustomSpec] = useState<any>(null)

  useEffect(() => {
    // Load the OpenAPI spec from the public folder
    fetch('/api-docs.json')
      .then(res => res.json())
      .then(data => {
        setSpec(data)
        // Initialize with default server URL
        if (data.servers && data.servers.length > 0) {
          const defaultServer = data.servers.find((s: any) => s.url === 'http://localhost:3000') || data.servers[0]
          const initialUrl = defaultServer?.url || 'http://localhost:3000'
          setServerUrl(initialUrl)
          
          // Set initial custom spec
          const updatedSpec = {
            ...data,
            servers: [
              {
                url: initialUrl,
                description: 'Custom Server'
              }
            ]
          }
          setCustomSpec(updatedSpec)
        } else {
          setCustomSpec(data)
        }
        setLoading(false)
      })
      .catch(err => {
        console.error('Failed to load API documentation:', err)
        setLoading(false)
      })
  }, [])

  const handleServerUrlChange = (value: string) => {
    setServerUrl(value)
  }

  const handleUpdateServer = () => {
    if (!spec) return
    
    let finalUrl = serverUrl.trim()
    
    // If just a port number, prepend http://localhost:
    if (/^\d+$/.test(finalUrl)) {
      finalUrl = `http://localhost:${finalUrl}`
      setServerUrl(finalUrl)
    }
    
    // If no protocol, prepend http://
    if (finalUrl && !finalUrl.match(/^https?:\/\//)) {
      finalUrl = `http://${finalUrl}`
      setServerUrl(finalUrl)
    }
    
    const updatedSpec = {
      ...spec,
      servers: [
        {
          url: finalUrl,
          description: 'Custom Server'
        }
      ]
    }
    setCustomSpec(updatedSpec)
  }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleUpdateServer()
    }
  }

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            API Documentation
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Complete API reference for WhatsApp API integration
          </p>
        </div>

        {loading ? (
          <div className="glass-card p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-gray-600 dark:text-gray-400">Loading documentation...</p>
          </div>
        ) : customSpec ? (
          <div className="glass-card p-6">
            {/* Server URL Input */}
            <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-white/10">
              <label htmlFor="server-url" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Server URL / Port
              </label>
              <div className="flex gap-2">
                <input
                  id="server-url"
                  type="text"
                  value={serverUrl}
                  onChange={(e) => handleServerUrlChange(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="http://localhost:3000 or 3000"
                  className="flex-1 px-4 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                />
                <button
                  onClick={handleUpdateServer}
                  className="px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg transition-colors duration-200 font-medium"
                >
                  Update
                </button>
              </div>
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                Enter a server URL (e.g., http://localhost:3000) or just a port number (e.g., 3000)
              </p>
            </div>

            <style jsx global>{`
              /* Custom Swagger UI styling to match dark theme with primary color */
              .swagger-ui {
                font-family: inherit;
                color: rgb(17 24 39);
                background: transparent !important;
              }
              .dark .swagger-ui {
                color: rgb(229 231 235) !important;
                background: transparent !important;
              }
              /* Force dark background for all Swagger UI containers */
              .dark .swagger-ui .wrapper {
                background: transparent !important;
                color: rgb(229 231 235) !important;
              }
              .dark .swagger-ui .scheme-container {
                background: transparent !important;
              }
              .dark .swagger-ui .info {
                background: transparent !important;
              }
              .dark .swagger-ui .info .title {
                color: rgb(255 255 255) !important;
              }
              .dark .swagger-ui .info .description p,
              .dark .swagger-ui .info .description {
                color: rgb(209 213 219) !important;
              }
              /* Fix headers in Swagger UI */
              .swagger-ui h1,
              .swagger-ui h2,
              .swagger-ui h3,
              .swagger-ui h4,
              .swagger-ui h5,
              .swagger-ui h6 {
                color: rgb(17 24 39);
              }
              .dark .swagger-ui h1,
              .dark .swagger-ui h2,
              .dark .swagger-ui h3,
              .dark .swagger-ui h4,
              .dark .swagger-ui h5,
              .dark .swagger-ui h6 {
                color: rgb(255 255 255) !important;
              }
              /* Fix section headers */
              .swagger-ui .opblock-section-header {
                background: hsla(0, 0%, 100%, 0.8) !important;
              }
              .dark .swagger-ui .opblock-section-header {
                background: rgba(31, 41, 55, 0.8) !important;
                border-color: rgba(255, 255, 255, 0.1) !important;
              }
              .swagger-ui .opblock-section-header h4,
              .swagger-ui .opblock-section-header label {
                color: rgb(17 24 39) !important;
              }
              .dark .swagger-ui .opblock-section-header h4,
              .dark .swagger-ui .opblock-section-header label {
                color: rgb(255 255 255) !important;
              }
              .dark .swagger-ui .opblock-section-header .tab-header {
                color: rgb(229 231 235) !important;
              }
              .dark .swagger-ui .opblock-section-header .tab-header.active {
                color: rgb(238 42 123) !important;
              }
              /* Fix response headers */
              .swagger-ui .response-col_description,
              .swagger-ui .response-col_links {
                color: rgb(17 24 39);
              }
              .dark .swagger-ui .response-col_description,
              .dark .swagger-ui .response-col_links {
                color: rgb(255 255 255) !important;
              }
              .swagger-ui .topbar {
                display: none;
              }
              .swagger-ui .info {
                margin: 0 0 30px 0;
              }
              .swagger-ui .info .title {
                color: rgb(17 24 39);
                font-size: 2rem;
                font-weight: 700;
              }
              .dark .swagger-ui .info .title {
                color: rgb(255 255 255);
              }
              .swagger-ui .scheme-container {
                background: transparent;
                box-shadow: none;
                padding: 0;
                margin: 0 0 20px 0;
              }
              /* Use primary color for all HTTP methods */
              .swagger-ui .opblock.opblock-get {
                border-color: rgb(238 42 123);
                background: rgba(238, 42, 123, 0.1);
              }
              .swagger-ui .opblock.opblock-post {
                border-color: rgb(238 42 123);
                background: rgba(238, 42, 123, 0.1);
              }
              .swagger-ui .opblock.opblock-put {
                border-color: rgb(238 42 123);
                background: rgba(238, 42, 123, 0.1);
              }
              .swagger-ui .opblock.opblock-delete {
                border-color: rgb(238 42 123);
                background: rgba(238, 42, 123, 0.1);
              }
              .swagger-ui .opblock {
                border-radius: 8px;
                margin: 0 0 15px 0;
                border: 1px solid;
              }
              .swagger-ui .opblock .opblock-summary {
                border-radius: 8px;
                color: rgb(17 24 39);
              }
              .dark .swagger-ui .opblock .opblock-summary {
                color: rgb(255 255 255);
              }
              .swagger-ui .opblock .opblock-section {
                background: transparent;
              }
              .swagger-ui .opblock-body {
                background: rgba(255, 255, 255, 0.5) !important;
              }
              .dark .swagger-ui .opblock-body {
                background: rgba(31, 41, 55, 0.8) !important;
                border-color: rgba(255, 255, 255, 0.1) !important;
              }
              /* Fix opblock section backgrounds */
              .dark .swagger-ui .opblock .opblock-section {
                background: transparent !important;
              }
              .dark .swagger-ui .opblock-tag {
                color: rgb(229 231 235) !important;
                border-color: rgba(255, 255, 255, 0.1) !important;
              }
              .dark .swagger-ui .opblock-tag:hover {
                background: rgba(255, 255, 255, 0.05) !important;
              }
              .dark .swagger-ui .opblock-tag small {
                color: rgb(209 213 219) !important;
              }
              /* Fix text colors for readability */
              .swagger-ui .parameter__name,
              .swagger-ui .response-col_status,
              .swagger-ui .response-col_description,
              .swagger-ui .opblock-summary,
              .swagger-ui .opblock-description-wrapper,
              .swagger-ui .opblock-description,
              .swagger-ui .opblock-title {
                color: rgb(17 24 39);
              }
              .dark .swagger-ui .parameter__name,
              .dark .swagger-ui .response-col_status,
              .dark .swagger-ui .response-col_description,
              .dark .swagger-ui .opblock-summary,
              .dark .swagger-ui .opblock-description-wrapper,
              .dark .swagger-ui .opblock-description,
              .dark .swagger-ui .opblock-title {
                color: rgb(255 255 255) !important;
              }
              .swagger-ui .btn.execute {
                background-color: rgb(238 42 123);
                border-color: rgb(238 42 123);
              }
              .swagger-ui .btn.execute:hover {
                background-color: rgb(45 150 144);
                border-color: rgb(45 150 144);
              }
              .swagger-ui .response-col_links {
                min-width: 6em;
                padding-left: 1em;
              }
              .swagger-ui table thead tr td,
              .swagger-ui table thead tr th {
                background: rgba(238, 42, 123, 0.1) !important;
                color: rgb(17 24 39) !important;
              }
              .dark .swagger-ui table thead tr td,
              .dark .swagger-ui table thead tr th {
                background: rgba(238, 42, 123, 0.2) !important;
                color: rgb(255 255 255) !important;
                border-color: rgba(255, 255, 255, 0.1) !important;
              }
              .dark .swagger-ui table {
                background: transparent !important;
                border-color: rgba(255, 255, 255, 0.1) !important;
              }
              .dark .swagger-ui table tbody tr {
                border-color: rgba(255, 255, 255, 0.05) !important;
              }
              .dark .swagger-ui table tbody tr:hover {
                background: rgba(255, 255, 255, 0.05) !important;
              }
              /* Fix all headers in Swagger UI */
              .swagger-ui h1,
              .swagger-ui h2,
              .swagger-ui h3,
              .swagger-ui h4,
              .swagger-ui h5,
              .swagger-ui h6 {
                color: rgb(17 24 39);
              }
              .dark .swagger-ui h1,
              .dark .swagger-ui h2,
              .dark .swagger-ui h3,
              .dark .swagger-ui h4,
              .dark .swagger-ui h5,
              .dark .swagger-ui h6 {
                color: rgb(255 255 255) !important;
              }
              .swagger-ui .model-box {
                background: rgba(255, 255, 255, 0.5) !important;
                border-color: rgb(209 213 219) !important;
              }
              .dark .swagger-ui .model-box {
                background: rgba(31, 41, 55, 0.8) !important;
                border-color: rgba(255, 255, 255, 0.1) !important;
              }
              .swagger-ui .model-title {
                color: rgb(17 24 39) !important;
              }
              .dark .swagger-ui .model-title {
                color: rgb(255 255 255) !important;
              }
              .dark .swagger-ui .model {
                color: rgb(229 231 235) !important;
              }
              .dark .swagger-ui .model .property {
                color: rgb(229 231 235) !important;
              }
              .dark .swagger-ui .model .property.primitive {
                color: rgb(209 213 219) !important;
              }
              .dark .swagger-ui .prop {
                color: rgb(229 231 235) !important;
              }
              .dark .swagger-ui .prop-name {
                color: rgb(255 255 255) !important;
              }
              .dark .swagger-ui .prop-type {
                color: rgb(238 42 123) !important;
              }
              .swagger-ui .info .description p,
              .swagger-ui .info .description {
                color: rgb(107 114 128);
              }
              .dark .swagger-ui .info .description p,
              .dark .swagger-ui .info .description {
                color: rgb(209 213 219);
              }
              /* Remove blue colors and use primary */
              .swagger-ui a {
                color: rgb(238 42 123) !important;
              }
              .swagger-ui a:hover {
                color: rgb(45 150 144) !important;
              }
              /* Fix code blocks */
              .swagger-ui .highlight-code,
              .swagger-ui .microlight {
                background: rgba(0, 0, 0, 0.05) !important;
                color: rgb(17 24 39) !important;
                border-color: rgb(209 213 219) !important;
              }
              .dark .swagger-ui .highlight-code,
              .dark .swagger-ui .microlight {
                background: rgba(17, 24, 39, 0.8) !important;
                color: rgb(229 231 235) !important;
                border-color: rgba(255, 255, 255, 0.1) !important;
              }
              .dark .swagger-ui pre {
                background: rgba(17, 24, 39, 0.8) !important;
                color: rgb(229 231 235) !important;
                border-color: rgba(255, 255, 255, 0.1) !important;
              }
              .dark .swagger-ui code {
                background: rgba(17, 24, 39, 0.6) !important;
                color: rgb(229 231 235) !important;
              }
              /* Fix table text */
              .swagger-ui table tbody tr td {
                color: rgb(17 24 39);
              }
              .dark .swagger-ui table tbody tr td {
                color: rgb(255 255 255);
              }
              /* Fix input fields */
              .swagger-ui input[type=text],
              .swagger-ui input[type=password],
              .swagger-ui textarea,
              .swagger-ui select {
                background: rgba(255, 255, 255, 0.9) !important;
                color: rgb(17 24 39) !important;
                border-color: rgb(209 213 219) !important;
              }
              .dark .swagger-ui input[type=text],
              .dark .swagger-ui input[type=password],
              .dark .swagger-ui textarea,
              .dark .swagger-ui select {
                background: rgba(31, 41, 55, 0.9) !important;
                color: rgb(229 231 235) !important;
                border-color: rgba(255, 255, 255, 0.2) !important;
              }
              .dark .swagger-ui input[type=text]:focus,
              .dark .swagger-ui input[type=password]:focus,
              .dark .swagger-ui textarea:focus,
              .dark .swagger-ui select:focus {
                border-color: rgb(238 42 123) !important;
                outline: none !important;
                box-shadow: 0 0 0 2px rgba(238, 42, 123, 0.2) !important;
              }
              /* Fix buttons */
              .dark .swagger-ui .btn {
                background: rgba(31, 41, 55, 0.9) !important;
                color: rgb(229 231 235) !important;
                border-color: rgba(255, 255, 255, 0.2) !important;
              }
              .dark .swagger-ui .btn:hover {
                background: rgba(238, 42, 123, 0.2) !important;
                border-color: rgb(238 42 123) !important;
              }
              .dark .swagger-ui .btn.cancel {
                background: transparent !important;
                color: rgb(229 231 235) !important;
              }
              /* Fix response content */
              .dark .swagger-ui .response-content-type {
                color: rgb(229 231 235) !important;
              }
              .dark .swagger-ui .response-content-type select {
                background: rgba(31, 41, 55, 0.9) !important;
                color: rgb(229 231 235) !important;
              }
              /* Fix expand/collapse icons */
              .dark .swagger-ui .opblock-summary-control svg {
                fill: rgb(229 231 235) !important;
              }
              /* Fix try it out section */
              .dark .swagger-ui .btn.try-out__btn {
                background: transparent !important;
                color: rgb(238 42 123) !important;
                border-color: rgb(238 42 123) !important;
              }
              .dark .swagger-ui .btn.try-out__btn:hover {
                background: rgba(238, 42, 123, 0.1) !important;
              }
              .dark .swagger-ui .btn.cancel {
                color: rgb(229 231 235) !important;
              }
              /* Fix response codes */
              .swagger-ui .response .response-col_status {
                color: rgb(17 24 39);
              }
              .dark .swagger-ui .response .response-col_status {
                color: rgb(255 255 255) !important;
              }
              /* Remove default Swagger blue colors */
              .swagger-ui .opblock-summary-control {
                color: rgb(17 24 39) !important;
              }
              .dark .swagger-ui .opblock-summary-control {
                color: rgb(229 231 235) !important;
              }
              .swagger-ui .opblock-summary-method {
                background: rgb(238 42 123) !important;
                color: rgb(255 255 255) !important;
              }
              /* Fix label colors */
              .dark .swagger-ui label {
                color: rgb(229 231 235) !important;
              }
              .dark .swagger-ui .parameter__name,
              .dark .swagger-ui .parameter__type {
                color: rgb(255 255 255) !important;
              }
              .dark .swagger-ui .parameter__extension,
              .dark .swagger-ui .parameter__in {
                color: rgb(209 213 219) !important;
              }
              /* Fix markdown content */
              .dark .swagger-ui .markdown p,
              .dark .swagger-ui .markdown code,
              .dark .swagger-ui .markdown pre {
                color: rgb(229 231 235) !important;
              }
              .dark .swagger-ui .markdown code {
                background: rgba(17, 24, 39, 0.6) !important;
              }
              /* Fix filter input */
              .dark .swagger-ui .filter-container input {
                background: rgba(31, 41, 55, 0.9) !important;
                color: rgb(229 231 235) !important;
                border-color: rgba(255, 255, 255, 0.2) !important;
              }
              /* Force all text to be visible in dark mode */
              .dark .swagger-ui * {
                border-color: rgba(255, 255, 255, 0.1) !important;
              }
              .dark .swagger-ui .opblock-summary,
              .dark .swagger-ui .opblock-description-wrapper,
              .dark .swagger-ui .opblock-description {
                color: rgb(229 231 235) !important;
              }
              /* Make authorization modal full-page */
              .swagger-ui .auth-container {
                position: fixed !important;
                top: 0 !important;
                left: 0 !important;
                right: 0 !important;
                bottom: 0 !important;
                width: 100vw !important;
                height: 100vh !important;
                max-width: 100vw !important;
                max-height: 100vh !important;
                margin: 0 !important;
                padding: 2rem !important;
                z-index: 9999 !important;
                background: rgba(0, 0, 0, 0.8) !important;
                backdrop-filter: blur(8px) !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
              }
              .swagger-ui .auth-container .auth-btn-wrapper {
                position: relative !important;
                width: 90% !important;
                max-width: 800px !important;
                background: rgba(255, 255, 255, 0.95) !important;
                border-radius: 12px !important;
                padding: 2rem !important;
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3) !important;
              }
              .dark .swagger-ui .auth-container .auth-btn-wrapper {
                background: rgba(22, 27, 34, 0.95) !important;
                border: 1px solid rgba(255, 255, 255, 0.1) !important;
              }
              .swagger-ui .auth-container .close-modal {
                position: absolute !important;
                top: 1rem !important;
                right: 1rem !important;
                width: 2.5rem !important;
                height: 2.5rem !important;
                border-radius: 50% !important;
                background: rgba(0, 0, 0, 0.1) !important;
                border: none !important;
                cursor: pointer !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                font-size: 1.5rem !important;
                color: rgb(17 24 39) !important;
                transition: all 0.2s !important;
              }
              .dark .swagger-ui .auth-container .close-modal {
                background: rgba(255, 255, 255, 0.1) !important;
                color: rgb(255 255 255) !important;
              }
              .swagger-ui .auth-container .close-modal:hover {
                background: rgba(0, 0, 0, 0.2) !important;
                transform: scale(1.1) !important;
              }
              .dark .swagger-ui .auth-container .close-modal:hover {
                background: rgba(255, 255, 255, 0.2) !important;
              }
              .swagger-ui .auth-container h4 {
                color: rgb(17 24 39) !important;
                font-size: 1.5rem !important;
                font-weight: 700 !important;
                margin-bottom: 1.5rem !important;
              }
              .dark .swagger-ui .auth-container h4 {
                color: rgb(255 255 255) !important;
              }
              .swagger-ui .auth-container .auth-wrapper {
                margin-top: 1.5rem !important;
              }
              .swagger-ui .auth-container .auth-wrapper label {
                color: rgb(17 24 39) !important;
                font-weight: 500 !important;
              }
              .dark .swagger-ui .auth-container .auth-wrapper label {
                color: rgb(255 255 255) !important;
              }
              .swagger-ui .auth-container .auth-wrapper input {
                width: 100% !important;
                padding: 0.75rem !important;
                margin-top: 0.5rem !important;
                background: rgba(255, 255, 255, 0.9) !important;
                border: 1px solid rgb(209 213 219) !important;
                border-radius: 8px !important;
                color: rgb(17 24 39) !important;
              }
              .dark .swagger-ui .auth-container .auth-wrapper input {
                background: rgba(31, 41, 55, 0.9) !important;
                border-color: rgb(75 85 99) !important;
                color: rgb(255 255 255) !important;
              }
              .swagger-ui .auth-container .btn-done {
                background-color: rgb(238 42 123) !important;
                border-color: rgb(238 42 123) !important;
                color: rgb(255 255 255) !important;
                padding: 0.75rem 1.5rem !important;
                border-radius: 8px !important;
                font-weight: 600 !important;
                margin-top: 1rem !important;
                transition: all 0.2s !important;
              }
              .swagger-ui .auth-container .btn-done:hover {
                background-color: rgb(45 150 144) !important;
                border-color: rgb(45 150 144) !important;
                transform: translateY(-1px) !important;
                box-shadow: 0 4px 12px rgba(238, 42, 123, 0.3) !important;
              }
              .swagger-ui .auth-container .btn-logout {
                background-color: transparent !important;
                border: 1px solid rgb(239 68 68) !important;
                color: rgb(239 68 68) !important;
                padding: 0.75rem 1.5rem !important;
                border-radius: 8px !important;
                font-weight: 600 !important;
                margin-top: 1rem !important;
                margin-left: 0.5rem !important;
                transition: all 0.2s !important;
              }
              .swagger-ui .auth-container .btn-logout:hover {
                background-color: rgb(239 68 68) !important;
                color: rgb(255 255 255) !important;
              }
            `}</style>
            <SwaggerUI spec={customSpec} />
          </div>
        ) : (
          <div className="glass-card p-8 text-center">
            <p className="text-red-500">Failed to load API documentation</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
