'use client'

import { useState, useEffect, useRef } from 'react'
import { Icon } from '@iconify/react'
import Select from '@/components/ui/Select'

interface TicketModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: () => void
  ticket?: any
  token: string
  staffList: Array<{ id: string; name: string; email: string; profileImage?: string | null; role: string }>
}

export default function TicketModal({ isOpen, onClose, onSave, ticket, token, staffList }: TicketModalProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('medium')
  const [status, setStatus] = useState('open')
  const [assignedTo, setAssignedTo] = useState<string | null>(null)
  const [images, setImages] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (ticket) {
      setTitle(ticket.title || '')
      setDescription(ticket.description || '')
      setPriority(ticket.priority || 'medium')
      setStatus(ticket.status || 'open')
      setAssignedTo(ticket.assignedTo || null)
      setImages(Array.isArray(ticket.images) ? ticket.images : [])
    } else {
      setTitle('')
      setDescription('')
      setPriority('medium')
      setStatus('open')
      setAssignedTo(null)
      setImages([])
    }
  }, [ticket, isOpen])

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
    const maxSize = 5 * 1024 * 1024

    const validFiles = files.filter((file) => {
      if (!allowedTypes.includes(file.type)) {
        alert('Invalid file type. Only images are allowed.')
        return false
      }
      if (file.size > maxSize) {
        alert('File size exceeds 5MB limit')
        return false
      }
      return true
    })

    if (validFiles.length === 0) return

    setUploading(true)
    try {
      for (const file of validFiles) {
        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch('/api/admin/tickets/upload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`
          },
          body: formData
        })

        const data = await response.json()

        if (data.success) {
          setImages((prev) => [...prev, data.url])
        } else {
          alert(data.error || 'Failed to upload image')
        }
      }
    } catch (error) {
      console.error('Upload error:', error)
      alert('Failed to upload image')
    } finally {
      setUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    await uploadFiles(files)
  }

  useEffect(() => {
    if (!isOpen) return

    const handlePaste = (event: ClipboardEvent) => {
      const items = Array.from(event.clipboardData?.items || [])
      const files = items
        .filter((item) => item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter((file): file is File => Boolean(file))

      if (files.length > 0) {
        event.preventDefault()
        uploadFiles(files)
      }
    }

    window.addEventListener('paste', handlePaste)
    return () => {
      window.removeEventListener('paste', handlePaste)
    }
  }, [isOpen, token])

  const handleRemoveImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index))
  }

  const handleSave = async () => {
    if (!title.trim() || !description.trim()) {
      alert('Title and description are required')
      return
    }

    setSaving(true)
    try {
      const url = ticket ? `/api/admin/tickets/${ticket.id}` : '/api/admin/tickets'
      const method = ticket ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title,
          description,
          priority,
          status: ticket ? status : 'open',
          assignedTo,
          images
        })
      })

      const data = await response.json()

      if (data.success) {
        onSave()
        onClose()
      } else {
        alert(data.error || 'Failed to save ticket')
      }
    } catch (error) {
      console.error('Save error:', error)
      alert('Failed to save ticket')
    } finally {
      setSaving(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 dark:bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative glass-card border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
              <Icon icon="solar:ticket-bold-duotone" className="text-2xl text-white" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">
              {ticket ? 'Edit Ticket' : 'Create New Ticket'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors"
          >
            <Icon icon="solar:close-circle-bold" className="text-xl" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter ticket title"
              className="w-full px-4 py-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Description *</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the error or issue..."
              rows={6}
              className="w-full px-4 py-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all resize-none"
            />
          </div>

          {/* Priority, Status, and Assign To */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Priority</label>
              <Select
                value={priority}
                options={[
                  { value: 'low', label: 'Low' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'high', label: 'High' },
                  { value: 'urgent', label: 'Urgent' }
                ]}
                onChange={(value) => setPriority(value)}
                size="md"
              />
            </div>
            {ticket ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Status</label>
                <Select
                  value={status}
                  options={[
                    { value: 'open', label: 'Open' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'resolved', label: 'Resolved' },
                    { value: 'closed', label: 'Closed' }
                  ]}
                  onChange={(value) => setStatus(value)}
                  size="md"
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Assign To</label>
                <Select
                  value={assignedTo || 'unassigned'}
                  options={[
                    { value: 'unassigned', label: 'Unassigned' },
                    ...staffList.map(s => ({ value: s.id, label: s.name }))
                  ]}
                  onChange={(value) => setAssignedTo(value === 'unassigned' ? null : value)}
                  size="md"
                />
              </div>
            )}
          </div>

          {/* Assign To (when editing) or Status row (when creating) */}
          {ticket && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Assign To</label>
              <Select
                value={assignedTo || 'unassigned'}
                options={[
                  { value: 'unassigned', label: 'Unassigned' },
                  ...staffList.map(s => ({ value: s.id, label: s.name }))
                ]}
                onChange={(value) => setAssignedTo(value === 'unassigned' ? null : value)}
                size="md"
              />
            </div>
          )}

          {/* Image Upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Error Images</label>
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileUpload}
                className="hidden"
                id="ticket-image-upload"
              />
              <label
                htmlFor="ticket-image-upload"
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer transition-colors"
              >
                <Icon icon="solar:gallery-add-bold-duotone" className="text-xl" />
                {uploading ? 'Uploading...' : 'Upload Images'}
              </label>

              {/* Image Preview Grid */}
              {images.length > 0 && (
                <div className="grid grid-cols-3 gap-3">
                  {images.map((url, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={url}
                        alt={`Error image ${index + 1}`}
                        className="w-full h-32 object-cover rounded-lg border border-gray-300 dark:border-gray-600"
                      />
                      <button
                        onClick={() => handleRemoveImage(index)}
                        className="absolute top-2 right-2 w-6 h-6 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Icon icon="solar:close-circle-bold" className="text-white text-sm" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 rounded-xl bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || uploading}
            className="flex-1 px-4 py-3 rounded-xl bg-primary hover:bg-primary/90 text-white font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <Icon icon="solar:refresh-bold-duotone" className="text-xl animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Icon icon="solar:check-circle-bold-duotone" className="text-xl" />
                {ticket ? 'Update' : 'Create'} Ticket
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

