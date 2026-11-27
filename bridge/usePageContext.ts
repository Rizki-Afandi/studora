'use client'

/**
 * Hook Konteks Halaman untuk UI Bridge (§5.3–5.4, §11)
 * Mengizinkan halaman aktif mendaftarkan konteks (rute, judul, tipe entitas, ID entitas)
 * yang secara otomatis dilampirkan pada permintaan giliran chat Asisten AI.
 */

import { useEffect } from 'react'

export interface PageContextData {
  route: string
  title?: string
  entityType?: 'task' | 'material' | 'quiz' | 'study_plan' | 'workflow' | 'artifact' | 'profile' | 'dashboard'
  entityId?: string
  summary?: string
  activeTab?: string
  metadata?: Record<string, unknown>
}

let activePageContext: PageContextData = {
  route: '/',
}

const listeners = new Set<() => void>()

export function setPageContext(ctx: PageContextData) {
  activePageContext = { ...ctx }
  listeners.forEach((listener) => listener())
}

export function getPageContext(): PageContextData {
  if (typeof window !== 'undefined' && !activePageContext.title) {
    return {
      ...activePageContext,
      route: window.location.pathname,
      title: document.title,
    }
  }
  return activePageContext
}

export function usePageContext(data?: PageContextData) {
  useEffect(() => {
    if (!data) return

    setPageContext({
      ...data,
      route: data.route || (typeof window !== 'undefined' ? window.location.pathname : '/'),
      title: data.title || (typeof document !== 'undefined' ? document.title : undefined),
    })

    return () => {
      // Saat unmount, fallback ke rute dasar
      if (typeof window !== 'undefined') {
        setPageContext({
          route: window.location.pathname,
          title: document.title,
        })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.entityId, data?.entityType, data?.route, data?.title, data?.activeTab, data?.summary])

  return activePageContext
}
