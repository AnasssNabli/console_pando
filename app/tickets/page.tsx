'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAffiliateStore } from '@/store/affiliateStore'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { Icon } from '@iconify/react'
import useSWR from 'swr'
import TicketModal from '@/components/tickets/TicketModal'
import Lightbox from 'yet-another-react-lightbox'
import 'yet-another-react-lightbox/styles.css'

const fetcher = (url: string, token: string) =>
  fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then((res) => res.json())

export default function TicketsPage() {
  const router = useRouter()
  const { token } = useAffiliateStore()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [assignedFilter, setAssignedFilter] = useState<string>('all')
  const [showModal, setShowModal] = useState(false)
  const [editingTicket, setEditingTicket] = useState<any>(null)
  const [selectedTicket, setSelectedTicket] = useState<any>(null)
  const [showDrawer, setShowDrawer] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { data, isLoading, mutate } = useSWR(
    token ? [`/api/admin/tickets?page=${page}&limit=50&status=${statusFilter}&priority=${priorityFilter}&assigned=${assignedFilter}`, token] : null,
    ([url, token]) => fetcher(url, token)
  )

  const { data: staffData } = useSWR(
    token ? ['/api/admin/tickets/staff', token] : null,
    ([url, token]) => fetcher(url, token)
  )

  useEffect(() => {
    if (mounted && !token) {
      router.push('/auth')
    }
  }, [token, router, mounted])

  if (!mounted || !token) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    )
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
      case 'in_progress': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
      case 'resolved': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'closed': return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'low': return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
      case 'medium': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
      case 'high': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400'
      case 'urgent': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  const handleEdit = (ticket: any) => {
    setEditingTicket(ticket)
    setShowModal(true)
  }

  const handleOpenDrawer = (ticket: any) => {
    setSelectedTicket(ticket)
    setShowDrawer(true)
  }

  const handleCloseDrawer = () => {
    setShowDrawer(false)
    setSelectedTicket(null)
  }

  const handleAddNew = () => {
    setEditingTicket(null)
    setShowModal(true)
  }

  const handleSave = async () => {
    await mutate()
    setEditingTicket(null)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this ticket?')) return

    try {
      const response = await fetch(`/api/admin/tickets/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      
      if (response.ok) {
        await mutate()
      }
    } catch (error) {
      console.error('Error deleting ticket:', error)
    }
  }

  const staffList = staffData?.staff || []
  const gallerySlides = Array.isArray(selectedTicket?.images)
    ? selectedTicket.images.map((url: string) => ({ src: url }))
    : []

  return (
    <DashboardLayout>
      <div className="space-y-4 md:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white truncate flex items-center gap-3">
              <Icon icon="solar:ticket-bold-duotone" className="text-3xl text-primary" />
              Tickets
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Track and manage team errors and issues
            </p>
          </div>

          <button
            onClick={handleAddNew}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-smooth flex items-center gap-2"
          >
            <Icon icon="solar:add-circle-bold-duotone" className="text-xl" />
            New Ticket
          </button>
        </div>

        {/* Stats Cards */}
        {data?.stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="glass-card p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Open</p>
              <p className="text-2xl font-bold text-blue-500">{data.stats.open}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">In Progress</p>
              <p className="text-2xl font-bold text-yellow-500">{data.stats.inProgress}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Resolved</p>
              <p className="text-2xl font-bold text-green-500">{data.stats.resolved}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Closed</p>
              <p className="text-2xl font-bold text-gray-500">{data.stats.closed}</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Unassigned</p>
              <p className="text-2xl font-bold text-orange-500">{data.stats.unassigned}</p>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <button 
            onClick={() => { setStatusFilter('all'); setPage(1) }} 
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap ${statusFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
          >
            All Status
          </button>
          {['open', 'in_progress', 'resolved', 'closed'].map((status) => (
            <button 
              key={status}
              onClick={() => { setStatusFilter(status); setPage(1) }} 
              className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap capitalize ${statusFilter === status ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
            >
              {status.replace('_', ' ')}
            </button>
          ))}

          <div className="w-px bg-gray-300 dark:bg-gray-700 mx-2" />

          <button 
            onClick={() => { setPriorityFilter('all'); setPage(1) }} 
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap ${priorityFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
          >
            All Priority
          </button>
          {['low', 'medium', 'high', 'urgent'].map((priority) => (
            <button 
              key={priority}
              onClick={() => { setPriorityFilter(priority); setPage(1) }} 
              className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap capitalize ${priorityFilter === priority ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
            >
              {priority}
            </button>
          ))}

          <div className="w-px bg-gray-300 dark:bg-gray-700 mx-2" />

          <button 
            onClick={() => { setAssignedFilter('all'); setPage(1) }} 
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap ${assignedFilter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
          >
            All Assignments
          </button>
          <button 
            onClick={() => { setAssignedFilter('unassigned'); setPage(1) }} 
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-smooth whitespace-nowrap ${assignedFilter === 'unassigned' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
          >
            Unassigned
          </button>
        </div>

        {/* Tickets List */}
        <div className="glass-card overflow-hidden">
          {isLoading ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-400">Loading tickets...</p>
            </div>
          ) : data?.tickets?.length > 0 ? (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Title</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Priority</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Assigned To</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Created</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Images</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {data.tickets.map((ticket: any) => (
                      <tr
                        key={ticket.id}
                        onClick={() => handleOpenDrawer(ticket)}
                        className="hover:bg-gray-50 dark:hover:bg-gray-800/30 cursor-pointer"
                      >
                        <td className="px-6 py-4">
                          <div>
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">{ticket.title}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">{ticket.description}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(ticket.status)}`}>
                            {ticket.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPriorityColor(ticket.priority)}`}>
                            {ticket.priority}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {ticket.assignee ? (
                            <div className="flex items-center gap-2">
                              {ticket.assignee.profileImage && (
                                <img 
                                  src={ticket.assignee.profileImage} 
                                  alt={ticket.assignee.name}
                                  className="w-6 h-6 rounded-full"
                                />
                              )}
                              <span className="text-sm text-gray-900 dark:text-white">{ticket.assignee.name}</span>
                            </div>
                          ) : (
                            <span className="text-sm text-gray-500 dark:text-gray-400">Unassigned</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                          {formatDate(ticket.createdAt)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {Array.isArray(ticket.images) && ticket.images.length > 0 ? (
                            <div className="flex items-center gap-1">
                              <Icon icon="solar:gallery-bold-duotone" className="text-primary text-lg" />
                              <span className="text-sm text-gray-500 dark:text-gray-400">{ticket.images.length}</span>
                            </div>
                          ) : (
                            <span className="text-sm text-gray-500 dark:text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={(event) => {
                                event.stopPropagation()
                                handleEdit(ticket)
                              }}
                              className="p-2 text-primary hover:bg-primary/10 dark:hover:bg-primary/20 rounded-lg transition-smooth"
                              title="Edit"
                            >
                              <Icon icon="solar:pen-bold" className="text-lg" />
                            </button>
                            <button
                              onClick={(event) => {
                                event.stopPropagation()
                                handleDelete(ticket.id)
                              }}
                              className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-smooth"
                              title="Delete"
                            >
                              <Icon icon="solar:trash-bin-trash-bold" className="text-lg" />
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
                {data.tickets.map((ticket: any) => (
                  <div
                    key={ticket.id}
                    onClick={() => handleOpenDrawer(ticket)}
                    className="p-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-smooth cursor-pointer"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">{ticket.title}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{ticket.description}</p>
                      </div>
                      <div className="flex gap-2 ml-2">
                        <button
                          onClick={(event) => {
                            event.stopPropagation()
                            handleEdit(ticket)
                          }}
                          className="p-2 text-primary hover:bg-primary/10 dark:hover:bg-primary/20 rounded-lg transition-smooth"
                        >
                          <Icon icon="solar:pen-bold" className="text-lg" />
                        </button>
                        <button
                          onClick={(event) => {
                            event.stopPropagation()
                            handleDelete(ticket.id)
                          }}
                          className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-smooth"
                        >
                          <Icon icon="solar:trash-bin-trash-bold" className="text-lg" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(ticket.status)}`}>
                        {ticket.status.replace('_', ' ')}
                      </span>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPriorityColor(ticket.priority)}`}>
                        {ticket.priority}
                      </span>
                      {Array.isArray(ticket.images) && ticket.images.length > 0 && (
                        <div className="flex items-center gap-1">
                          <Icon icon="solar:gallery-bold-duotone" className="text-primary text-sm" />
                          <span className="text-xs text-gray-500 dark:text-gray-400">{ticket.images.length}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>{formatDate(ticket.createdAt)}</span>
                      {ticket.assignee ? (
                        <div className="flex items-center gap-1">
                          {ticket.assignee.profileImage && (
                            <img 
                              src={ticket.assignee.profileImage} 
                              alt={ticket.assignee.name}
                              className="w-4 h-4 rounded-full"
                            />
                          )}
                          <span className="text-gray-900 dark:text-white">{ticket.assignee.name}</span>
                        </div>
                      ) : (
                        <span className="text-gray-500 dark:text-gray-400">Unassigned</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {data.pagination?.totalPages > 1 && (
                <div className="px-4 md:px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                  <button 
                    onClick={() => setPage(p => Math.max(1, p - 1))} 
                    disabled={page === 1} 
                    className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth"
                  >
                    Previous
                  </button>
                  <span className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
                    Page {page} of {data.pagination.totalPages}
                  </span>
                  <button 
                    onClick={() => setPage(p => p + 1)} 
                    disabled={!data.pagination.hasMore} 
                    className="px-3 md:px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-smooth"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="p-12 text-center">
              <Icon icon="solar:ticket-bold-duotone" className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-400">No tickets found</p>
            </div>
          )}
        </div>
      </div>

      {/* Ticket Modal */}
      <TicketModal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false)
          setEditingTicket(null)
        }}
        onSave={handleSave}
        ticket={editingTicket}
        token={token || ''}
        staffList={staffList}
      />

      {/* Ticket Details Drawer */}
      {showDrawer && selectedTicket && (
        <div className="fixed inset-0 z-[9999]">
          <div
            className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm"
            onClick={handleCloseDrawer}
          />
          <div className="absolute right-0 top-0 h-full w-full max-w-xl bg-white dark:bg-gray-900 shadow-2xl border-l border-gray-200 dark:border-gray-700 flex flex-col animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
              <div className="min-w-0">
                <p className="text-xs text-gray-500 dark:text-gray-400">Ticket</p>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white truncate">
                  {selectedTicket.title}
                </h3>
              </div>
              <button
                onClick={handleCloseDrawer}
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors"
              >
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Description</p>
                <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                  {selectedTicket.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Status</p>
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${getStatusColor(selectedTicket.status)}`}>
                    {selectedTicket.status.replace('_', ' ')}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Priority</p>
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${getPriorityColor(selectedTicket.priority)}`}>
                    {selectedTicket.priority}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Assigned To</p>
                  {selectedTicket.assignee ? (
                    <div className="flex items-center gap-2">
                      {selectedTicket.assignee.profileImage && (
                        <img
                          src={selectedTicket.assignee.profileImage}
                          alt={selectedTicket.assignee.name}
                          className="w-6 h-6 rounded-full"
                        />
                      )}
                      <span className="text-sm text-gray-900 dark:text-white">{selectedTicket.assignee.name}</span>
                    </div>
                  ) : (
                    <span className="text-sm text-gray-500 dark:text-gray-400">Unassigned</span>
                  )}
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Created</p>
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    {formatDate(selectedTicket.createdAt)}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Images</p>
                {Array.isArray(selectedTicket.images) && selectedTicket.images.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {selectedTicket.images.map((url: string, index: number) => (
                      <button
                        key={`${url}-${index}`}
                        onClick={() => {
                          setLightboxIndex(index)
                          setLightboxOpen(true)
                        }}
                        className="group relative overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                      >
                        <img
                          src={url}
                          alt={`Ticket image ${index + 1}`}
                          className="w-full h-32 object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500 dark:text-gray-400">No images uploaded</p>
                )}
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3">
              <button
                onClick={() => handleEdit(selectedTicket)}
                className="flex-1 px-4 py-3 rounded-xl bg-primary text-white font-medium hover:bg-primary/90 transition-smooth"
              >
                Edit Ticket
              </button>
              <button
                onClick={() => handleDelete(selectedTicket.id)}
                className="px-4 py-3 rounded-xl bg-red-50 text-red-600 font-medium hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50 transition-smooth"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <Lightbox
        open={lightboxOpen}
        close={() => setLightboxOpen(false)}
        index={lightboxIndex}
        slides={gallerySlides}
      />
    </DashboardLayout>
  )
}

