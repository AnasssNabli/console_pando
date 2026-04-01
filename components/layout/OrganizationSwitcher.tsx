'use client'

import { useState, useEffect } from 'react'
import { useOrganizationStore } from '@/store/organizationStore'
import { ChevronDown, Building2, Plus, Check, X, Loader2 } from 'lucide-react'
import Modal from '@/components/ui/Modal'
import Select from '@/components/ui/Select'

export default function OrganizationSwitcher() {
  const [isOpen, setIsOpen] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [isChanging, setIsChanging] = useState(false)
  const { organizations, currentOrganization, setCurrentOrganization, addOrganization } = useOrganizationStore()

  // Close dropdown on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false)
      }
    }
    
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isOpen])

  const handleOrganizationChange = async (org: typeof organizations[0]) => {
    if (currentOrganization?.id === org.id) {
      setIsOpen(false)
      return
    }
    
    setIsOpen(false)
    setIsChanging(true)
    
    // Simulate API call delay (in real app, this would be an actual API call)
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    setCurrentOrganization(org)
    setIsChanging(false)
  }

  const handleCreateOrganization = () => {
    const newOrg = {
      id: Date.now().toString(),
      name: 'New Organization',
      role: 'owner' as const,
      createdAt: new Date().toISOString(),
    }
    addOrganization(newOrg)
    setCurrentOrganization(newOrg)
    setShowCreateModal(false)
  }


  return (
    <div className="relative">
      <button
        onClick={() => !isChanging && setIsOpen(!isOpen)}
        disabled={isChanging}
        className="flex items-center gap-2 px-4 py-2 bg-gray-50 dark:bg-background border border-gray-200 dark:border-border rounded-lg cursor-pointer hover:border-primary transition-smooth text-gray-900 dark:text-white disabled:opacity-70 disabled:cursor-not-allowed"
      >
        {isChanging ? (
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
        ) : currentOrganization?.logo ? (
          <img 
            src={currentOrganization.logo} 
            alt={currentOrganization.name}
            className="w-5 h-5 rounded object-cover"
          />
        ) : (
          <Building2 className="w-4 h-4" />
        )}
        <span className="text-sm font-medium">
          {isChanging ? 'Switching...' : currentOrganization?.name || 'Select Organization'}
        </span>
        {!isChanging && (
          <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        )}
      </button>

      {isOpen && (
        <>
          <div 
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" 
            onClick={() => setIsOpen(false)}
          />
          <div 
            className="absolute top-full left-0 mt-2 w-80 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl z-50 animate-slide-up overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-b border-gray-200/50 dark:border-white/10 flex items-center justify-between">
              <p className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide px-3 py-1">
                Your Organizations
              </p>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-smooth text-gray-500 dark:text-gray-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2 max-h-64 overflow-y-auto">
              {organizations.map((org) => (
                <button
                  key={org.id}
                  onClick={() => handleOrganizationChange(org)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-smooth ${
                    currentOrganization?.id === org.id
                      ? 'bg-primary/10 text-primary'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-background'
                  }`}
                >
                  {org.logo ? (
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden ${
                      currentOrganization?.id === org.id
                        ? 'ring-2 ring-primary'
                        : 'ring-1 ring-gray-200 dark:ring-gray-700'
                    }`}>
                      <img 
                        src={org.logo} 
                        alt={org.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold ${
                      currentOrganization?.id === org.id
                        ? 'bg-primary/20 text-primary'
                        : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                    }`}>
                      {org.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1 text-left">
                    <p className="font-semibold text-sm">{org.name}</p>
                  </div>
                  {currentOrganization?.id === org.id && (
                    <Check className="w-5 h-5 text-primary" />
                  )}
                </button>
              ))}
            </div>

            <div className="p-2 border-t border-gray-200/50 dark:border-white/10">
              <button
                onClick={() => {
                  setIsOpen(false)
                  setShowCreateModal(true)
                }}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-background rounded-lg transition-smooth text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                Create New Organization
              </button>
            </div>
          </div>
        </>
      )}

      {/* Create Organization Modal */}
      <Modal 
        isOpen={showCreateModal} 
        onClose={() => setShowCreateModal(false)}
        className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl w-full max-w-md shadow-2xl animate-scale-in overflow-hidden"
      >
            {/* Header */}
            <div className="px-6 py-5 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">Create New Organization</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Add a new organization to manage</p>
                </div>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-smooth text-gray-500 dark:text-gray-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-900 dark:text-white">
                  Organization Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Enter organization name"
                  className="w-full px-4 py-3 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-gray-900 dark:text-white transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-900 dark:text-white">
                  Industry (Optional)
                </label>
                <Select
                  value=""
                  onChange={(value) => console.log('Selected industry:', value)}
                  options={[
                    { value: '', label: 'Select industry' },
                    { value: 'ecommerce', label: 'E-commerce' },
                    { value: 'saas', label: 'SaaS' },
                    { value: 'marketing', label: 'Marketing' },
                    { value: 'services', label: 'Services' },
                    { value: 'other', label: 'Other' },
                  ]}
                  size="lg"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="flex-1 px-4 py-2.5 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-xl font-medium hover:bg-gray-100 dark:hover:bg-gray-700 transition-smooth"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateOrganization}
                className="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-smooth shadow-lg shadow-primary/20"
              >
                Create Organization
              </button>
            </div>
      </Modal>
    </div>
  )
}

