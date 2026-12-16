'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export interface MeResponse {
  user: {
    id: string
    role: 'SEEKER' | 'CONSULTANCY' | 'ADMIN'
    email: string | null
    phone: string | null
    fullName: string | null
    isEmailVerified: boolean
  } | null
  orgStatus?: string | null
  hasPassword?: boolean
}

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<MeResponse>('/api/me'),
    staleTime: 60_000,
  })
}

export interface NotificationItem {
  id: string
  type: string
  title: string
  body: string
  linkUrl: string | null
  isRead: boolean
  createdAt: string
}

export function useNotifications(enabled: boolean) {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<{ items: NotificationItem[]; unreadCount: number }>('/api/notifications?limit=20'),
    enabled,
    refetchInterval: 30_000, // PRD §16 allows polling for in-app notifications
    refetchIntervalInBackground: false,
  })
}

export function useMarkNotificationRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.post(`/api/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })
}

export function useMarkAllRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.post('/api/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.post('/api/auth/logout'),
    onSuccess: () => {
      qc.clear()
      window.location.href = '/'
    },
  })
}
