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

export default function SettingsPage() {
  const router = useRouter()
  const { affiliate, token, setAffiliate } = useAffiliateStore()
  const { addToast } = useToastStore()
  const { t } = useTranslations('settings')
  const { t: tCommon } = useTranslations('common')
  const [mounted, setMounted] = useState(false)
  
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [profileImage, setProfileImage] = useState('')
  const [imagePreview, setImagePreview] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false)
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)
  const [staff, setStaff] = useState<any>(null)

  const { data: userData, error: fetchError, mutate } = useSWR(
    token ? ['/api/staff/auth/me', token] : null,
    ([url, token]) => fetcher(url, token),
    {
      onSuccess: (data) => {
        if (data.success && data.staff) {
          setStaff(data.staff)
          setName(data.staff.name)
          setEmail(data.staff.email)
          setProfileImage(data.staff.profileImage || '')
          setImagePreview(data.staff.profileImage || '')
          // Update store with staff info
          setAffiliate({
            id: data.staff.id,
            name: data.staff.name,
            email: data.staff.email,
            role: 'admin',
            isAdmin: true,
            profileImage: data.staff.profileImage,
            commissionRate: 0,
            status: 'active',
            createdAt: data.staff.createdAt
          })
        } else if (!data.success) {
          addToast({ 
            type: 'error', 
            message: data.error || 'Failed to load settings. Please try refreshing.' 
          })
        }
      },
      onError: (error) => {
        console.error('Settings page error:', error)
        addToast({ 
          type: 'error', 
          message: 'Session expired. Please login again.' 
        })
        setTimeout(() => router.push('/auth'), 1500)
      },
      revalidateOnFocus: false
    }
  )

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    }
  }, [mounted, token, router])

  // Check for token only
  if (!mounted || !token) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  // Show error state if fetch failed
  if (fetchError) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Icon icon="solar:danger-triangle-bold-duotone" className="w-8 h-8 text-red-600 dark:text-red-500" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              Failed to Load Settings
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Unable to fetch your account information. Redirecting to login...
            </p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  // Show loading skeleton while fetching staff data
  if (!staff || !userData) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          {/* Header Skeleton */}
          <div>
            <div className="h-9 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg w-56 animate-pulse" />
            <div className="h-5 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-80 mt-2 animate-pulse" />
          </div>

          {/* Profile & Password Cards Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Profile Card Skeleton */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-gradient-to-r from-primary/20 to-primary/10 rounded-xl animate-pulse" />
                <div className="space-y-2">
                  <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                  <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-48 animate-pulse" />
                </div>
              </div>
              <div className="space-y-4">
                {/* Avatar skeleton */}
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 animate-pulse" />
                  <div className="space-y-2">
                    <div className="h-10 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg w-32 animate-pulse" />
                    <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-36 animate-pulse" />
                  </div>
                </div>
                {/* Name input skeleton */}
                <div className="space-y-2">
                  <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-20 animate-pulse" />
                  <div className="h-11 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-xl animate-pulse" />
                </div>
                {/* Email input skeleton */}
                <div className="space-y-2">
                  <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-28 animate-pulse" />
                  <div className="h-11 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-xl animate-pulse" />
                </div>
                {/* Button skeleton */}
                <div className="pt-2">
                  <div className="h-11 bg-gradient-to-r from-primary/30 to-primary/20 rounded-xl w-36 animate-pulse" />
                </div>
              </div>
            </div>

            {/* Password Card Skeleton */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-gradient-to-r from-primary/20 to-primary/10 rounded-xl animate-pulse" />
                <div className="space-y-2">
                  <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                  <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-64 animate-pulse" />
                </div>
              </div>
              <div className="space-y-4">
                {/* Current Password skeleton */}
                <div className="space-y-2">
                  <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                  <div className="h-11 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-xl animate-pulse" />
                </div>
                {/* New Password skeleton */}
                <div className="space-y-2">
                  <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-28 animate-pulse" />
                  <div className="h-11 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-xl animate-pulse" />
                  <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                </div>
                {/* Confirm Password skeleton */}
                <div className="space-y-2">
                  <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                  <div className="h-11 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-xl animate-pulse" />
                </div>
                {/* Button skeleton */}
                <div className="pt-2">
                  <div className="h-11 bg-gradient-to-r from-primary/30 to-primary/20 rounded-xl w-40 animate-pulse" />
                </div>
              </div>
            </div>
          </div>

          {/* Account Information Skeleton */}
          <div className="glass-card rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-gradient-to-r from-primary/20 to-primary/10 rounded-xl animate-pulse" />
              <div className="space-y-2">
                <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-44 animate-pulse" />
                <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
              </div>
            </div>
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className={`flex items-center justify-between py-3 ${i < 4 ? 'border-b border-gray-200 dark:border-gray-700' : ''}`}>
                  <div className="space-y-1">
                    <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-20 animate-pulse" />
                    <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-32 animate-pulse" />
                  </div>
                  <div className="h-8 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg w-32 animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Check file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      addToast({ type: 'error', message: 'Image size must be less than 2MB' })
      e.target.value = '' // Reset input
      return
    }

    // Check file type
    if (!file.type.startsWith('image/')) {
      addToast({ type: 'error', message: 'Please select an image file' })
      e.target.value = '' // Reset input
      return
    }

    // Show preview immediately
    const reader = new FileReader()
    reader.onloadend = () => {
      setImagePreview(reader.result as string)
    }
    reader.readAsDataURL(file)

    // Upload to Supabase
    try {
      setIsUpdatingProfile(true)
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/staff/profile/upload-image', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      })

      const data = await response.json()

      if (data.success) {
        setProfileImage(data.imageUrl)
        setImagePreview(data.imageUrl)
        
        // Update store with new profile image
        if (affiliate) {
          setAffiliate({
            ...affiliate,
            profileImage: data.imageUrl
          })
        }
        
        addToast({ type: 'success', message: 'Profile image updated successfully!' })
        mutate() // Refresh data
      } else {
        addToast({ type: 'error', message: data.error || 'Failed to upload image' })
        setImagePreview(profileImage) // Revert preview
      }
    } catch (error) {
      console.error('Image upload error:', error)
      addToast({ type: 'error', message: 'Failed to upload image. Please try again.' })
      setImagePreview(profileImage) // Revert preview
    } finally {
      setIsUpdatingProfile(false)
      e.target.value = '' // Reset input
    }
  }

  const handleRemoveImage = async () => {
    try {
      setIsUpdatingProfile(true)
      
      const response = await fetch('/api/staff/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name,
          email,
          profileImage: '' // Clear the image
        })
      })

      const data = await response.json()

      if (data.success) {
        setProfileImage('')
        setImagePreview('')
        
        // Update store
        if (affiliate) {
          setAffiliate({
            ...affiliate,
            profileImage: ''
          })
        }
        
        addToast({ type: 'success', message: 'Profile image removed successfully!' })
        mutate() // Refresh data
      } else {
        addToast({ type: 'error', message: data.error || 'Failed to remove image' })
      }
    } catch (error) {
      console.error('Remove image error:', error)
      addToast({ type: 'error', message: 'Failed to remove image. Please try again.' })
    } finally {
      setIsUpdatingProfile(false)
      // Reset file input
      const fileInput = document.getElementById('profileImage') as HTMLInputElement
      if (fileInput) {
        fileInput.value = ''
      }
    }
  }

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsUpdatingProfile(true)

    try {
      const response = await fetch('/api/staff/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ name, email })
      })

      const data = await response.json()

      if (response.ok && data.success) {
        addToast({ type: 'success', message: 'Profile updated successfully!' })
        mutate()
        // Update store
        if (affiliate) {
          setAffiliate({
            ...affiliate,
            name,
            email
          })
        }
      } else {
        addToast({ type: 'error', message: data.error || 'Failed to update profile' })
      }
    } catch (error) {
      addToast({ type: 'error', message: 'Failed to update profile' })
    } finally {
      setIsUpdatingProfile(false)
    }
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()

    if (newPassword !== confirmPassword) {
      addToast({ type: 'error', message: 'Passwords do not match' })
      return
    }

    if (newPassword.length < 8) {
      addToast({ type: 'error', message: 'Password must be at least 8 characters' })
      return
    }

    setIsUpdatingPassword(true)

    try {
      const response = await fetch('/api/staff/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ currentPassword, newPassword })
      })

      const data = await response.json()

      if (response.ok && data.success) {
        addToast({ type: 'success', message: 'Password updated successfully!' })
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
      } else {
        addToast({ type: 'error', message: data.error || 'Failed to update password' })
      }
    } catch (error) {
      addToast({ type: 'error', message: 'Failed to update password' })
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {t('title')}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {t('subtitle')}
          </p>
        </div>

        {/* Profile & Password in One Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Profile Information */}
          <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-xl bg-primary/10">
              <Icon icon="solar:user-bold-duotone" className="text-2xl text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Profile Information
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Update your account details
              </p>
            </div>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            {/* Profile Image Upload */}
            <div>
              <div className="flex items-center gap-6">
                {/* Image Preview - Compact Size */}
                <div className="relative flex-shrink-0">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Profile"
                      className="w-16 h-16 rounded-full object-cover ring-2 ring-primary/20"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center ring-2 ring-primary/20">
                      <span className="text-lg font-bold text-white">
                        {name ? name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : 'SM'}
                      </span>
                    </div>
                  )}
                  {imagePreview && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-smooth shadow-lg"
                      title="Remove image"
                    >
                      <Icon icon="solar:close-circle-bold" className="text-sm" />
                    </button>
                  )}
                </div>

                {/* Upload Button */}
                <div className="flex-1">
                  <input
                    type="file"
                    id="profileImage"
                    accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                  <label
                    htmlFor="profileImage"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg font-medium cursor-pointer transition-smooth"
                  >
                    <Icon icon="solar:upload-bold-duotone" className="text-lg text-primary" />
                    {imagePreview ? 'Change Image' : 'Upload Image'}
                  </label>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                    JPG, PNG or GIF. Max size 2MB
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-gray-200 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-gray-200 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                required
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isUpdatingProfile}
                className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-white font-semibold rounded-xl transition-all hover:shadow-lg hover:shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isUpdatingProfile ? (
                  <>
                    <Icon icon="svg-spinners:ring-resize" className="text-lg" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Icon icon="solar:check-circle-bold" className="text-lg" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          </form>
          </div>

          {/* Change Password */}
          <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-xl bg-primary/10">
              <Icon icon="solar:lock-password-bold-duotone" className="text-2xl text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Change Password
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Update your password to keep your account secure
              </p>
            </div>
          </div>

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-gray-200 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-gray-200 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                required
                minLength={8}
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Minimum 8 characters
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-gray-200 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-primary transition-all"
                required
                minLength={8}
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-white font-semibold rounded-xl transition-all hover:shadow-lg hover:shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isUpdatingPassword ? (
                  <>
                    <Icon icon="svg-spinners:ring-resize" className="text-lg" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Icon icon="solar:lock-password-bold" className="text-lg" />
                    Update Password
                  </>
                )}
              </button>
            </div>
          </form>
          </div>
        </div>

        {/* Account Information (Read-only) - Full Width */}
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-xl bg-primary/10">
              <Icon icon="solar:info-circle-bold-duotone" className="text-2xl text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Account Information
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Your staff account details
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-gray-200 dark:border-gray-700">
              <div>
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Staff ID</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Your unique identifier</p>
              </div>
              <div className="flex items-center gap-2">
                <code className="px-3 py-1.5 bg-gray-100 dark:bg-gray-800 rounded-lg text-sm font-mono text-gray-900 dark:text-white">
                  {staff.id}
                </code>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(staff.id)
                    addToast({ type: 'success', message: 'Staff ID copied!' })
                  }}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-all"
                >
                  <Icon icon="solar:copy-bold" className="text-lg text-gray-600 dark:text-gray-400" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-gray-200 dark:border-gray-700">
              <div>
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Role</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Your access level</p>
              </div>
              <span className="px-4 py-1.5 bg-primary/10 text-primary rounded-lg text-sm font-bold capitalize">
                {staff.role}
              </span>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-gray-200 dark:border-gray-700">
              <div>
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Account Status</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Current account state</p>
              </div>
              <span className={`px-4 py-1.5 rounded-lg text-sm font-bold ${
                staff.status === 'active'
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
              }`}>
                {staff.status.charAt(0).toUpperCase() + staff.status.slice(1)}
              </span>
            </div>

            <div className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Member Since</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Account creation date</p>
              </div>
              <span className="text-sm text-gray-900 dark:text-white font-medium">
                {new Date(staff.createdAt).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </span>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

