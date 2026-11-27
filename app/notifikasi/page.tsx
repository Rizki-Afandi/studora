'use client'

import React, { useState, useEffect, useCallback, Suspense } from 'react'
import Link from 'next/link'
import {
  Bell,
  CheckCircle2,
  ArrowRight,
  Trash2,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { EmptyState } from '@/src/ui/domain/EmptyState'
import { Button } from '@/src/ui/primitives/Button'
import { DeleteConfirmDialog } from '@/src/ui/domain/DeleteConfirmDialog'

interface NotificationItem {
  id: string
  type: string
  title: string
  body: string
  action_label: string | null
  action_url: string | null
  data?: unknown
  read: boolean
  created_at: string
}

function NotifikasiContent() {
  const { data: session } = useSession()

  usePageContext({
    route: '/notifikasi',
    title: 'Pusat Notifikasi & Aktivitas',
    entityType: 'dashboard',
  })

  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [notificationToDelete, setNotificationToDelete] = useState<NotificationItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/notifications')
      if (res.ok) {
        const json = await res.json()
        if (json.data) setNotifications(json.data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!session?.user) return
    const timer = window.setTimeout(() => void loadNotifications(), 0)
    return () => window.clearTimeout(timer)
  }, [session?.user, loadNotifications])

  // Tandai satu notifikasi telah dibaca
  const handleMarkAsRead = async (id: string) => {
    // Optimistic
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    )
    try {
      await fetch(`/api/v1/notifications/${id}/read`, { method: 'POST' })
    } catch (err) {
      console.error(err)
    }
  }

  // Tandai semua notifikasi telah dibaca
  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    try {
      await fetch('/api/v1/notifications/read-all', { method: 'POST' })
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteNotification = async () => {
    if (!notificationToDelete || isDeleting) return
    setIsDeleting(true)
    setDeleteError(null)
    try {
      const res = await fetch(`/api/v1/notifications/${notificationToDelete.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error?.message || 'Notifikasi gagal dihapus.')
      setNotifications((items) => items.filter((item) => item.id !== notificationToDelete.id))
      setNotificationToDelete(null)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Notifikasi gagal dihapus. Coba lagi.')
      setNotificationToDelete(null)
    } finally {
      setIsDeleting(false)
    }
  }

  const unreadItems = notifications.filter((n) => !n.read)
  const readItems = notifications.filter((n) => n.read)

  return (
    <div data-ai-entity="notifications-page" className="max-w-3xl mx-auto space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight flex items-center gap-2">
            <Bell className="w-5 h-5 text-[var(--biru-tinta)]" />
            Notifikasi & Aktivitas
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            Pemberitahuan tenggat waktu, penyelesaian alur kerja, dan saran asisten belajar.
          </p>
        </div>

        {unreadItems.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleMarkAllAsRead}
            className="text-xs text-[var(--biru-tinta)]"
          >
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
            Tandai Semua Dibaca
          </Button>
        )}
      </div>

      {deleteError && <div role="alert" className="rounded-[var(--r-kontrol)] border border-[var(--bahaya)]/30 bg-red-50 px-3 py-2 text-sm text-[var(--bahaya)]">{deleteError}</div>}

      {loading ? (
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Memeriksa kotak notifikasi Anda...
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          title="Tidak Ada Notifikasi Baru"
          description="Aktivitas penting terkait materi, tenggat tugas, dan agen AI akan muncul di sini."
        />
      ) : (
        <div className="space-y-6">
          {/* Kelompok: Baru / Belum Dibaca */}
          {unreadItems.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider block">
                Baru ({unreadItems.length})
              </span>

              <div className="bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] divide-y divide-[var(--garis)]">
                {unreadItems.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    onMarkRead={handleMarkAsRead}
                    onDelete={setNotificationToDelete}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Kelompok: Sebelumnya / Sudah Dibaca */}
          {readItems.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--tinta-redup)] uppercase tracking-wider block">
                Sebelumnya
              </span>

              <div className="bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] divide-y divide-[var(--garis)]">
                {readItems.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    onMarkRead={handleMarkAsRead}
                    onDelete={setNotificationToDelete}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {notificationToDelete && <DeleteConfirmDialog title="Hapus notifikasi?" description={`Notifikasi “${notificationToDelete.title}” akan dihapus dari pusat notifikasi Anda.`} confirmLabel="Hapus notifikasi" isDeleting={isDeleting} onCancel={() => setNotificationToDelete(null)} onConfirm={() => void handleDeleteNotification()} />}
    </div>
  )
}

function NotificationRow({
  item,
  onMarkRead,
  onDelete,
}: {
  item: NotificationItem
  onMarkRead: (id: string) => void
  onDelete: (item: NotificationItem) => void
}) {
  const timeStr = new Date(item.created_at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div
      data-ai-entity="notification"
      data-ai-id={item.id}
      onClick={() => onMarkRead(item.id)}
      className={`p-4 flex items-start justify-between gap-3 text-xs transition cursor-pointer hover:bg-[var(--kertas)]/40 ${
        !item.read ? 'bg-[var(--kertas)]/20' : ''
      }`}
    >
      <div className="flex items-start gap-3 min-w-0">
        {/* Titik Penanda Baca */}
        <div className="pt-1 shrink-0">
          {!item.read ? (
            <span className="w-2 h-2 rounded-full bg-[var(--biru-tinta)] block ring-2 ring-[var(--biru-tinta)]/20" />
          ) : (
            <span className="w-2 h-2 rounded-full bg-[var(--garis)] block" />
          )}
        </div>

        <div className="space-y-0.5 min-w-0">
          <h4
            className={`font-semibold ${
              !item.read ? 'text-[var(--tinta)] font-bold' : 'text-[var(--tinta-redup)]'
            }`}
          >
            {item.title}
          </h4>
          <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
            {item.body}
          </p>

          {item.action_url && item.action_label && (
            <div className="pt-1.5">
              <Link
                href={item.action_url}
                className="inline-flex items-center text-xs font-bold text-[var(--biru-tinta)] hover:underline"
              >
                {item.action_label} <ArrowRight className="w-3 h-3 ml-0.5" />
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-start gap-1">
        <span className="pt-1 text-xs text-[var(--tinta-redup)] tabular-nums">{timeStr}</span>
        <button type="button" onClick={(event) => { event.stopPropagation(); onDelete(item) }} data-ai-risk="destructive"
          aria-label={`Hapus notifikasi: ${item.title}`} title="Hapus notifikasi"
          className="flex h-11 w-11 items-center justify-center rounded-[var(--r-kontrol)] text-[var(--tinta-redup)] hover:bg-red-50 hover:text-[var(--bahaya)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export default function NotifikasiPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan pusat notifikasi...
        </div>
      }
    >
      <NotifikasiContent />
    </Suspense>
  )
}
