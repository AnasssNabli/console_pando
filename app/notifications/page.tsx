'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import { useToastStore } from '@/store/toastStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import { useTranslations } from '@/lib/useTranslations'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

interface Notification {
  id: string
  type: string
  title: string
  message: string
  icon: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

const notificationTypes = [
  { value: 'info', label: 'Info', color: 'bg-blue-500', icon: 'solar:info-circle-bold-duotone' },
  { value: 'success', label: 'Success', color: 'bg-green-500', icon: 'solar:check-circle-bold-duotone' },
  { value: 'warning', label: 'Warning', color: 'bg-yellow-500', icon: 'solar:danger-triangle-bold-duotone' },
  { value: 'error', label: 'Error', color: 'bg-red-500', icon: 'solar:close-circle-bold-duotone' }
]

const iconOptions = [
  { value: 'sparkles', label: 'Sparkles', icon: 'solar:star-shine-bold-duotone' },
  { value: 'bell', label: 'Bell', icon: 'solar:bell-bold-duotone' },
  { value: 'gift', label: 'Gift', icon: 'solar:gift-bold-duotone' },
  { value: 'rocket', label: 'Rocket', icon: 'solar:rocket-bold-duotone' },
  { value: 'megaphone', label: 'Megaphone', icon: 'solar:volume-loud-bold-duotone' },
  { value: 'calendar', label: 'Calendar', icon: 'solar:calendar-bold-duotone' },
  { value: 'shield', label: 'Shield', icon: 'solar:shield-check-bold-duotone' },
  { value: 'chart', label: 'Chart', icon: 'solar:chart-bold-duotone' },
  { value: 'money', label: 'Money', icon: 'solar:wallet-money-bold-duotone' },
  { value: 'update', label: 'Update', icon: 'solar:refresh-circle-bold-duotone' }
]

export default function NotificationsPage() {
  const router = useRouter()
  const { token, isAdmin, _hasHydrated } = useAffiliateStore() as { token: string | null; isAdmin: boolean; _hasHydrated: boolean }
  const { addToast } = useToastStore()
  const { t } = useTranslations('notifications')
  const tCommon = useTranslations('common').t
  const [mounted, setMounted] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingNotification, setEditingNotification] = useState<Notification | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  // Form state
  const [formData, setFormData] = useState({
    type: 'info',
    title: '',
    message: '',
    icon: 'sparkles',
    isActive: true
  })

  useEffect(() => {
    setMounted(true)
  }, [])

  const { data, isLoading, mutate } = useSWR(
    token ? ['/api/admin/notifications', token] : null,
    ([url, token]) => fetcher(url, token),
    { refreshInterval: 30000 }
  )

  useEffect(() => {
    // Only redirect after store has fully hydrated
    if (mounted && _hasHydrated && !token) {
      router.push('/auth')
    }
  }, [token, router, mounted, _hasHydrated])

  // Redirect non-admins - only after store has hydrated
  useEffect(() => {
    if (mounted && _hasHydrated && token && !isAdmin) {
      router.push('/dashboard')
    }
  }, [mounted, isAdmin, router, _hasHydrated, token])

  // Wait for both mount and hydration before showing content
  if (!mounted || !_hasHydrated || !token) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  const notifications: Notification[] = data?.notifications || []

  const resetForm = () => {
    setFormData({
      type: 'info',
      title: '',
      message: '',
      icon: 'sparkles',
      isActive: true
    })
    setEditingNotification(null)
  }

  const openCreateModal = () => {
    resetForm()
    setShowModal(true)
  }

  const openEditModal = (notification: Notification) => {
    setFormData({
      type: notification.type,
      title: notification.title,
      message: notification.message,
      icon: notification.icon || 'sparkles',
      isActive: notification.isActive
    })
    setEditingNotification(notification)
    setShowModal(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const url = editingNotification
        ? `/api/admin/notifications/${editingNotification.id}`
        : '/api/admin/notifications'

      const response = await fetch(url, {
        method: editingNotification ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      })

      const result = await response.json()

      if (result.success) {
        addToast({
          type: 'success',
          message: editingNotification
            ? 'Notification updated successfully!'
            : 'Notification created successfully!'
        })
        mutate()
        setShowModal(false)
        resetForm()
      } else {
        addToast({ type: 'error', message: result.error || 'Failed to save notification' })
      }
    } catch (error) {
      addToast({ type: 'error', message: 'Failed to save notification' })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const response = await fetch(`/api/admin/notifications/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })

      const result = await response.json()

      if (result.success) {
        addToast({ type: 'success', message: 'Notification deleted successfully!' })
        mutate()
      } else {
        addToast({ type: 'error', message: result.error || 'Failed to delete notification' })
      }
    } catch (error) {
      addToast({ type: 'error', message: 'Failed to delete notification' })
    } finally {
      setDeleteConfirmId(null)
    }
  }

  const toggleActive = async (notification: Notification) => {
    try {
      const response = await fetch(`/api/admin/notifications/${notification.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ isActive: !notification.isActive })
      })

      const result = await response.json()

      if (result.success) {
        addToast({
          type: 'success',
          message: `Notification ${!notification.isActive ? 'activated' : 'deactivated'}!`
        })
        mutate()
      } else {
        addToast({ type: 'error', message: result.error || 'Failed to update notification' })
      }
    } catch (error) {
      addToast({ type: 'error', message: 'Failed to update notification' })
    }
  }

  const getTypeConfig = (type: string) => {
    return notificationTypes.find((t) => t.value === type) || notificationTypes[0]
  }

  const getIconConfig = (iconName: string | null) => {
    return iconOptions.find((i) => i.value === iconName) || iconOptions[0]
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
              <Icon icon="solar:bell-bold-duotone" className="text-3xl text-primary" />
              {t('title')}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1">
              {t('subtitle')}
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white font-semibold rounded-xl transition-all hover:shadow-lg hover:shadow-primary/30"
          >
            <Icon icon="solar:add-circle-bold" className="text-xl" />
            {t('addNotification')}
          </button>
        </div>

        {/* Stats */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-r from-primary/20 to-primary/10 rounded-xl animate-pulse" />
                  <div className="space-y-2">
                    <div className="h-7 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-12 animate-pulse" />
                    <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-28 animate-pulse" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-card p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-primary/10">
                  <Icon icon="solar:bell-bold-duotone" className="text-2xl text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {notifications.length}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('totalNotifications')}</p>
                </div>
              </div>
            </div>
            <div className="glass-card p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-green-500/10">
                  <Icon icon="solar:check-circle-bold-duotone" className="text-2xl text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {notifications.filter((n) => n.isActive).length}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('active')}</p>
                </div>
              </div>
            </div>
            <div className="glass-card p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-gray-500/10">
                  <Icon icon="solar:pause-circle-bold-duotone" className="text-2xl text-gray-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {notifications.filter((n) => !n.isActive).length}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('inactive')}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Notifications List */}
        <div className="glass-card rounded-2xl overflow-hidden">
          {isLoading ? (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="p-4 sm:p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-xl animate-pulse flex-shrink-0" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="h-5 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                        <div className="h-5 bg-gradient-to-r from-primary/20 to-primary/10 rounded-full w-16 animate-pulse" />
                        <div className="h-5 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-14 animate-pulse" />
                      </div>
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-full animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-3/4 animate-pulse" />
                      <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse mt-2" />
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className="w-9 h-9 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
                      <div className="w-9 h-9 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
                      <div className="w-9 h-9 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-12 text-center">
              <Icon
                icon="solar:bell-off-bold-duotone"
                className="text-6xl text-gray-400 dark:text-gray-600 mx-auto mb-4"
              />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                {t('noNotificationsYet')}
              </h3>
              <p className="text-gray-500 dark:text-gray-400 mb-4">
                {t('createFirstNotification')}
              </p>
              <button
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-white font-semibold rounded-xl transition-all"
              >
                <Icon icon="solar:add-circle-bold" className="text-lg" />
                {t('createNotification')}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {notifications.map((notification) => {
                const typeConfig = getTypeConfig(notification.type)
                const iconConfig = getIconConfig(notification.icon)

                return (
                  <div
                    key={notification.id}
                    className={`p-4 sm:p-6 ${!notification.isActive ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-start gap-4">
                      {/* Icon */}
                      <div className={`p-3 rounded-xl ${typeConfig.color}/10 flex-shrink-0`}>
                        <Icon icon={iconConfig.icon} className={`text-2xl ${typeConfig.color.replace('bg-', 'text-')}`} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                            {notification.title}
                          </h3>
                          <span
                            className={`px-2 py-0.5 text-xs font-medium rounded-full ${typeConfig.color} text-white`}
                          >
                            {typeConfig.label}
                          </span>
                          {notification.isActive ? (
                            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                              {t('active')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                              {t('inactive')}
                            </span>
                          )}
                        </div>
                        <p className="text-gray-600 dark:text-gray-400 text-sm line-clamp-2">
                          {notification.message}
                        </p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                          {t('created')}: {new Date(notification.createdAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => toggleActive(notification)}
                          className={`p-2 rounded-lg transition-all ${
                            notification.isActive
                              ? 'bg-green-100 hover:bg-green-200 dark:bg-green-900/30 dark:hover:bg-green-900/50 text-green-600 dark:text-green-400'
                              : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400'
                          }`}
                          title={notification.isActive ? 'Deactivate' : 'Activate'}
                        >
                          <Icon
                            icon={notification.isActive ? 'solar:eye-bold' : 'solar:eye-closed-bold'}
                            className="text-lg"
                          />
                        </button>
                        <button
                          onClick={() => openEditModal(notification)}
                          className="p-2 rounded-lg bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-400 transition-all"
                          title="Edit"
                        >
                          <Icon icon="solar:pen-bold" className="text-lg" />
                        </button>
                        {deleteConfirmId === notification.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleDelete(notification.id)}
                              className="p-2 rounded-lg bg-red-500 hover:bg-red-600 text-white transition-all"
                              title="Confirm Delete"
                            >
                              <Icon icon="solar:check-circle-bold" className="text-lg" />
                            </button>
                            <button
                              onClick={() => setDeleteConfirmId(null)}
                              className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400 transition-all"
                              title="Cancel"
                            >
                              <Icon icon="solar:close-circle-bold" className="text-lg" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setDeleteConfirmId(notification.id)}
                            className="p-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/30 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 transition-all"
                            title="Delete"
                          >
                            <Icon icon="solar:trash-bin-trash-bold" className="text-lg" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  {editingNotification ? 'Edit Notification' : 'Create Notification'}
                </h2>
                <button
                  onClick={() => {
                    setShowModal(false)
                    resetForm()
                  }}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-all"
                >
                  <Icon icon="solar:close-circle-bold" className="text-xl text-gray-500" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {/* Type */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Type
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {notificationTypes.map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, type: type.value })}
                      className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                        formData.type === type.value
                          ? 'border-primary bg-primary/10'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                      }`}
                    >
                      <Icon icon={type.icon} className={`text-xl ${type.color.replace('bg-', 'text-')}`} />
                      <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        {type.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Icon */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Icon
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {iconOptions.map((icon) => (
                    <button
                      key={icon.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, icon: icon.value })}
                      className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                        formData.icon === icon.value
                          ? 'border-primary bg-primary/10'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                      }`}
                    >
                      <Icon icon={icon.icon} className="text-xl text-primary" />
                      <span className="text-xs font-medium text-gray-700 dark:text-gray-300 truncate w-full text-center">
                        {icon.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., New Feature Released"
                  className="w-full px-4 py-2.5 border-2 border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                  required
                />
              </div>

              {/* Message */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Message *
                </label>
                <textarea
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Enter the notification message..."
                  rows={4}
                  className="w-full px-4 py-2.5 border-2 border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all resize-none"
                  required
                />
              </div>

              {/* Active Status */}
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
                <div>
                  <p className="font-semibold text-gray-900 dark:text-white">Active Status</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Active notifications are visible to all affiliates
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                  className={`relative w-14 h-7 rounded-full transition-all ${
                    formData.isActive ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-600'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-all ${
                      formData.isActive ? 'left-8' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {/* Preview */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                  Preview
                </label>
                <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded-xl">
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg ${getTypeConfig(formData.type).color}/10`}>
                      <Icon
                        icon={getIconConfig(formData.icon).icon}
                        className={`text-xl ${getTypeConfig(formData.type).color.replace('bg-', 'text-')}`}
                      />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900 dark:text-white">
                        {formData.title || 'Notification Title'}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {formData.message || 'Notification message will appear here...'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false)
                    resetForm()
                  }}
                  className="flex-1 px-4 py-2.5 border-2 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-semibold rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white font-semibold rounded-xl transition-all hover:shadow-lg hover:shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Icon icon="svg-spinners:ring-resize" className="text-lg" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Icon icon="solar:check-circle-bold" className="text-lg" />
                      {editingNotification ? 'Update' : 'Create'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}

