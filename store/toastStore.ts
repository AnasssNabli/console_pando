import { create } from 'zustand'

interface Toast {
  id: string
  message: string
  type: 'success' | 'error' | 'warning' | 'info'
}

interface ToastStore {
  toasts: Toast[]
  addToast: (toast: { message: string; type?: Toast['type'] }) => void
  removeToast: (id: string) => void
  isModalOpen: boolean
  setModalOpen: (isOpen: boolean) => void
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: ({ message, type = 'info' }) => {
    const id = Math.random().toString(36).substr(2, 9)
    set((state) => ({
      toasts: [...state.toasts, { id, message, type }]
    }))
  },
  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id)
    }))
  },
  isModalOpen: false,
  setModalOpen: (isOpen) => set({ isModalOpen: isOpen })
}))

