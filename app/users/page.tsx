'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import UserModal from '@/components/users/UserModal'
import { useTranslations } from '@/lib/useTranslations'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

// Helper to check owner from token (only owners can manage users)
const isOwnerFromToken = (token: string | null): boolean => {
  if (!token) return false
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return false
    const payload = JSON.parse(atob(parts[1]))
    return !!payload.staffId && payload.role === 'owner'
  } catch {
    return false
  }
}

export default function UsersPage() {
  const router = useRouter()
  const { token } = useAffiliateStore()
  const { t } = useTranslations('users')
  const { t: tCommon } = useTranslations('common')
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<any>(null)
  const [mounted, setMounted] = useState(false)

  // Compute isOwner directly from token (only owners can access this page)
  const isOwner = isOwnerFromToken(token)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { data, isLoading, mutate } = useSWR(
    token && isOwner ? [`/api/staff/manage?page=${page}&limit=50&status=${statusFilter}&role=${roleFilter}`, token] : null,
    ([url, token]) => fetcher(url, token)
  )

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    } else if (mounted && token && !isOwner) {
      router.push('/dashboard')
    }
  }, [token, isOwner, router, mounted])

  if (!mounted || !token || !isOwner) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  const formatDate = (date: string) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'suspended': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  const getRoleColor = (role: string) => {
    if (role === 'owner') return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400'
    return role === 'admin' 
      ? 'bg-primary/10 text-primary' 
      : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
  }

  const handleAddUser = () => {
    setEditingUser(null)
    setIsModalOpen(true)
  }

  const handleEditUser = (user: any) => {
    setEditingUser(user)
    setIsModalOpen(true)
  }

  const handleToggleAssignment = async (user: any) => {
    try {
      const response = await fetch(`/api/staff/manage/${user.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          can_be_assigned: !(user.can_be_assigned !== false)
        })
      })

      if (response.ok) {
        mutate()
      } else {
        alert('Failed to update assignment status')
      }
    } catch (error) {
      console.error('Error toggling assignment:', error)
      alert('Failed to update assignment status')
    }
  }

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      return
    }

    try {
      const response = await fetch(`/api/staff/manage/${userId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        mutate()
      } else {
        alert('Failed to delete user')
      }
    } catch (error) {
      console.error('Error deleting user:', error)
      alert('Failed to delete user')
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate flex items-center gap-3">
              <Icon icon="solar:users-group-two-rounded-bold-duotone" className="text-3xl text-primary" />
              {t('title')}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {t('subtitle')}
            </p>
          </div>
          <button
            onClick={handleAddUser}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary/90 transition-smooth font-medium shadow-md hover:shadow-lg"
          >
            <Icon icon="solar:user-plus-bold-duotone" className="text-xl" />
            {t('addTeamMember')}
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {/* Filters Skeleton */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 w-24 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-lg animate-pulse" />
              ))}
            </div>

            {/* Table Skeleton */}
            <div className="glass-card overflow-hidden">
              <div className="hidden md:block">
                <div className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700 px-6 py-3">
                  <div className="flex gap-4">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div key={i} className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded flex-1 animate-pulse" />
                    ))}
                  </div>
                </div>
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="px-6 py-4 flex gap-4 items-center">
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-40 animate-pulse" />
                        <div className="h-3 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-48 animate-pulse" />
                      </div>
                      <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-16 animate-pulse" />
                      <div className="h-6 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded-full w-16 animate-pulse" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 rounded w-24 animate-pulse" />
                      <div className="flex gap-2">
                        <div className="w-8 h-8 bg-gradient-to-r from-primary/20 to-primary/10 rounded-lg animate-pulse" />
                        <div className="w-8 h-8 bg-gradient-to-r from-red-200 to-red-300 dark:from-red-900/30 dark:to-red-800/30 rounded-lg animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Filters */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              <button onClick={() => { setStatusFilter('all'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${statusFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>All Status</button>
              <button onClick={() => { setStatusFilter('active'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${statusFilter === 'active' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>Active</button>
              <button onClick={() => { setStatusFilter('suspended'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${statusFilter === 'suspended' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>Suspended</button>
              <button onClick={() => { setRoleFilter('all'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${roleFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>All Roles</button>
              <button onClick={() => { setRoleFilter('admin'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${roleFilter === 'admin' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>Admin</button>
              <button onClick={() => { setRoleFilter('agent'); setPage(1) }} className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap flex-shrink-0 ${roleFilter === 'agent' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>Agent</button>
            </div>

            <div className="glass-card overflow-hidden">
              {data?.users?.length > 0 ? (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Team Member</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Role</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                          <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Stakeholder %</th>
                          <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Ticket Assignment</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Last Login</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Created</th>
                          <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {data.users.map((user: any) => (
                          <tr key={user.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex flex-col">
                                <span className="text-sm font-medium text-gray-900 dark:text-white">{user.name}</span>
                                <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">{user.email}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getRoleColor(user.role)}`}>
                                {user.role}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(user.status)}`}>
                                {user.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              {user.is_stakeholder ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400">
                                  {Number(user.stakeholder_pct || 0).toFixed(2)}%
                                </span>
                              ) : (
                                <span className="text-xs text-gray-400 dark:text-gray-500">-</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <button
                                onClick={() => handleToggleAssignment(user)}
                                className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium transition-smooth ${
                                  user.can_be_assigned !== false
                                    ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50'
                                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                                }`}
                                title={user.can_be_assigned !== false ? 'Click to hide from ticket assignment' : 'Click to show in ticket assignment'}
                              >
                                <Icon 
                                  icon={user.can_be_assigned !== false ? 'solar:ticket-bold-duotone' : 'solar:ticket-smile-bold-duotone'} 
                                  className="text-sm mr-1" 
                                />
                                {user.can_be_assigned !== false ? 'Enabled' : 'Disabled'}
                              </button>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                              {user.lastLoginAt ? formatDate(user.lastLoginAt) : 'Never'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{formatDate(user.createdAt)}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => handleEditUser(user)}
                                  className="p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-smooth"
                                  title="Edit User"
                                >
                                  <Icon icon="solar:pen-bold" className="text-lg" />
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(user.id)}
                                  className="p-2 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 transition-smooth"
                                  title="Delete User"
                                >
                                  <Icon icon="solar:trash-bin-minimalistic-bold" className="text-lg" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-gray-200 dark:divide-gray-700">
                    {data.users.map((user: any) => (
                      <div key={user.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-smooth">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">{user.name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 font-mono truncate">{user.email}</p>
                          </div>
                          <div className="flex flex-col gap-1 items-end">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getRoleColor(user.role)}`}>
                              {user.role}
                            </span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(user.status)}`}>
                              {user.status}
                            </span>
                          </div>
                        </div>
                        <div className="mb-3">
                          <button
                            onClick={() => handleToggleAssignment(user)}
                            className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-smooth ${
                              user.can_be_assigned !== false
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50'
                                : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                            }`}
                          >
                            <Icon 
                              icon={user.can_be_assigned !== false ? 'solar:ticket-bold-duotone' : 'solar:ticket-smile-bold-duotone'} 
                              className="text-sm" 
                            />
                            {user.can_be_assigned !== false ? 'Ticket Assignment: Enabled' : 'Ticket Assignment: Disabled'}
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                          <div><span className="text-gray-500 dark:text-gray-400">Last Login:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">{user.lastLoginAt ? formatDate(user.lastLoginAt) : 'Never'}</span></div>
                          <div><span className="text-gray-500 dark:text-gray-400">Created:</span> <span className="ml-1 text-gray-900 dark:text-white font-medium">{formatDate(user.createdAt)}</span></div>
                        </div>
                        <div className="text-xs mb-3">
                          <span className="text-gray-500 dark:text-gray-400">Stakeholder %:</span>{' '}
                          {user.is_stakeholder ? (
                            <span className="ml-1 text-gray-900 dark:text-white font-medium">
                              {Number(user.stakeholder_pct || 0).toFixed(2)}%
                            </span>
                          ) : (
                            <span className="ml-1 text-gray-400 dark:text-gray-500">-</span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEditUser(user)}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-smooth text-sm font-medium"
                          >
                            <Icon icon="solar:pen-bold" className="text-lg" />
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user.id)}
                            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-smooth text-sm font-medium"
                          >
                            <Icon icon="solar:trash-bin-minimalistic-bold" className="text-lg" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Pagination */}
                  {data.pagination?.totalPages > 1 && (
                    <div className="px-4 md:px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                      <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth"><span className="hidden sm:inline">Previous</span><span className="sm:hidden">Prev</span></button>
                      <span className="text-xs md:text-sm text-gray-500 dark:text-gray-400"><span className="hidden sm:inline">Page </span>{page} <span className="hidden sm:inline">of </span><span className="sm:hidden">/</span>{data.pagination.totalPages}</span>
                      <button onClick={() => setPage(p => p + 1)} disabled={!data.pagination.hasMore} className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth">Next</button>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-12 text-center">
                  <Icon icon="solar:users-group-rounded-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">No team members found</p>
                  <button
                    onClick={handleAddUser}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-smooth"
                  >
                    <Icon icon="solar:user-plus-bold-duotone" className="text-lg" />
                    Add Your First Team Member
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <UserModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        user={editingUser}
        onSuccess={() => {
          mutate()
          setIsModalOpen(false)
        }}
      />
    </DashboardLayout>
  )
}

