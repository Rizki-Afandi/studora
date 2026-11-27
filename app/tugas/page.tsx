'use client'

import React, { useState, useEffect, useCallback, Suspense } from 'react'
import {
  CheckSquare,
  Square,
  Plus,
  Calendar,
  AlertCircle,
  LayoutGrid,
  List,
  Trash2,
  Edit3,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Highlight } from '@/src/ui/domain/Highlight'
import { parseNaturalTaskInput } from '@/src/ui/domain/task-natural-parser'
import { EmptyState } from '@/src/ui/domain/EmptyState'
import { Button } from '@/src/ui/primitives/Button'
import { Input } from '@/src/ui/primitives/Input'

interface TaskItem {
  id: string
  title: string
  kind: string
  priority: 'low' | 'medium' | 'high'
  status: 'todo' | 'in_progress' | 'done'
  due_at: string | null
  course?: { id: string; name: string; color: string } | null
  from_study_plan?: boolean
  created_at: string
}

interface TaskApiItem extends TaskItem {
  source?: string
  plan_id?: string | null
}

interface TaskGroup {
  items?: TaskApiItem[]
}

function TugasContent() {
  const { data: session } = useSession()

  usePageContext({
    route: '/tugas',
    title: 'Tugas & Tenggat',
    entityType: 'task',
  })

  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list')
  const [activeTab, setActiveTab] = useState<'all' | 'urgent' | 'from_plan' | 'done'>('all')

  // State Pola P-19: Tambah Cepat Bahasa Alami
  const [naturalInput, setNaturalInput] = useState('')
  const preview = naturalInput.trim() ? parseNaturalTaskInput(naturalInput) : null
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDueAt, setEditDueAt] = useState('')
  const [editPriority, setEditPriority] = useState<TaskItem['priority']>('medium')
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')

  const loadTasks = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/tasks')
      if (res.ok) {
        const json = await res.json()
        if (json.data) {
          let rawList: TaskApiItem[] = []
          if (Array.isArray(json.data)) {
            rawList = json.data
          } else if (json.data.groups && Array.isArray(json.data.groups)) {
            rawList = json.data.groups.flatMap((group: TaskGroup) => group.items || [])
          } else if (Array.isArray(json.data.items)) {
            rawList = json.data.items
          } else if (json.data.tasks && Array.isArray(json.data.tasks)) {
            rawList = json.data.tasks
          }
          const normalizedList: TaskItem[] = rawList.map((t) => ({
            ...t,
            from_study_plan: t.source === 'study_plan' || Boolean(t.from_study_plan) || Boolean(t.plan_id),
          }))
          setTasks(normalizedList)
        } else {
          setTasks([])
        }
      }
    } catch (err) {
      console.error(err)
      setTasks([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!session?.user) return
    const timer = window.setTimeout(() => void loadTasks(), 0)
    return () => window.clearTimeout(timer)
  }, [session?.user, loadTasks])

  // Update pratinjau interaktif saat mengetik di input bahasa alami (P-19)
  // Kirim tugas baru dari tambah cepat
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!preview || !preview.title.trim() || isSubmitting) return

    setIsSubmitting(true)
    try {
      const payload = {
        title: preview.title,
        priority: preview.priority,
        due_at: preview.dueAt ? preview.dueAt.toISOString() : null,
      }

      const res = await fetch('/api/v1/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (res.ok) {
        setNaturalInput('')
        void loadTasks()
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Toggle status selesai tugas
  const handleToggleTaskStatus = async (task: TaskItem) => {
    const isDone = task.status === 'done'
    const endpoint = isDone ? `/api/v1/tasks/${task.id}/reopen` : `/api/v1/tasks/${task.id}/complete`

    // Optimistic update
    setTasks((prev) => {
      const arr = Array.isArray(prev) ? prev : []
      return arr.map((t) => (t.id === task.id ? { ...t, status: isDone ? 'todo' : 'done' } : t))
    })

    try {
      const response = await fetch(endpoint, { method: 'POST' })
      if (!response.ok) throw new Error('Status tugas gagal diperbarui.')
    } catch (err) {
      console.error(err)
      void loadTasks()
    }
  }

  const startEditTask = (task: TaskItem) => {
    setEditingTask(task)
    setEditTitle(task.title)
    setEditDueAt(task.due_at ? toLocalDateTimeInput(task.due_at) : '')
    setEditPriority(task.priority)
    setEditError('')
  }

  const handleSaveTask = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editingTask || !editTitle.trim() || isSavingEdit) return

    setIsSavingEdit(true)
    setEditError('')
    try {
      const response = await fetch(`/api/v1/tasks/${editingTask.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          due_at: editDueAt ? new Date(editDueAt).toISOString() : null,
          priority: editPriority,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error?.message || 'Perubahan tugas gagal disimpan.')
      setEditingTask(null)
      await loadTasks()
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Perubahan tugas gagal disimpan.')
    } finally {
      setIsSavingEdit(false)
    }
  }

  // Hapus tugas
  const handleDeleteTask = async (id: string) => {
    try {
      await fetch(`/api/v1/tasks/${id}`, { method: 'DELETE' })
      setDeletingId(null)
      void loadTasks()
    } catch (err) {
      console.error(err)
    }
  }

  const now = new Date()
  const fortyEightHoursAhead = new Date(now.getTime() + 48 * 60 * 60 * 1000)
  const taskList = Array.isArray(tasks) ? tasks : []
  const weekEnd = new Date(now)
  const daysUntilSunday = (7 - weekEnd.getDay()) % 7
  weekEnd.setDate(weekEnd.getDate() + daysUntilSunday)
  weekEnd.setHours(23, 59, 59, 999)

  // Kelompok saling eksklusif; tenggat yang sudah lewat tetap masuk Segera.
  const completedTasks = taskList.filter((task) => task.status === 'done')
  const openTasks = taskList.filter((task) => task.status !== 'done')
  const urgentTasks = openTasks.filter((task) => {
    if (!task.due_at) return false
    return new Date(task.due_at) <= fortyEightHoursAhead
  })
  const thisWeekTasks = openTasks.filter((task) => {
    if (!task.due_at || urgentTasks.some((urgent) => urgent.id === task.id)) return false
    return new Date(task.due_at) <= weekEnd
  })
  const upcomingTasks = openTasks.filter((task) =>
    !urgentTasks.some((urgent) => urgent.id === task.id) &&
    !thisWeekTasks.some((thisWeek) => thisWeek.id === task.id)
  )
  const fromPlanTasks = openTasks.filter((task) => task.from_study_plan)

  // Filter tab aktif
  const filteredTasks =
    activeTab === 'urgent'
      ? urgentTasks
      : activeTab === 'from_plan'
      ? fromPlanTasks
      : activeTab === 'done'
      ? completedTasks
      : taskList

  return (
    <div data-ai-entity="tasks-page" className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight">
            Tugas & Tenggat
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            Kelola daftar tugas akademik, tugas revisi, dan tenggat waktu kuliah Anda.
          </p>
        </div>

        {/* Toggle Tampilan: Daftar vs Papan */}
        <div className="flex items-center bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] p-0.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-1.5 rounded transition cursor-pointer ${
              viewMode === 'list'
                ? 'bg-[var(--kertas)] text-[var(--biru-tinta)] font-bold'
                : 'text-[var(--tinta-redup)]'
            }`}
            title="Tampilan Daftar"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`p-1.5 rounded transition cursor-pointer ${
              viewMode === 'board'
                ? 'bg-[var(--kertas)] text-[var(--biru-tinta)] font-bold'
                : 'text-[var(--tinta-redup)]'
            }`}
            title="Tampilan Papan Status"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Pola P-19: Kolom Tambah Cepat Bahasa Alami */}
      <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-3">
        <form onSubmit={handleCreateTask} className="relative">
          <div className="flex items-center gap-2">
            <Input
              type="text"
              placeholder='Tambah cepat: "laporan lab jumat 17.00" atau "revisi bab 2 besok 09.00"'
              value={naturalInput}
              onChange={(e) => setNaturalInput(e.target.value)}
              data-ai-field="task.title"
              className="text-xs sm:text-sm h-10 pr-24"
            />
            <Button
              type="submit"
              variant="default"
              size="sm"
              disabled={!preview || !preview.title.trim() || isSubmitting}
              className="absolute right-1 top-1 bottom-1 text-xs px-3 shadow-none"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Tambah
            </Button>
          </div>
        </form>

        {/* Kotak Pratinjau Tugas Interaktif (P-19) */}
        {preview && preview.title && (
          <div className="p-2.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)] flex items-center justify-between text-xs transition-all">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="text-xs text-[var(--tinta-redup)] uppercase tracking-wider font-semibold">
                Pratinjau Tugas:
              </span>
              <strong className="text-[var(--tinta)] font-bold truncate">
                {preview.title}
              </strong>
              {preview.dueAtFormatted && (
                <span className="text-xs text-[var(--biru-tinta)] font-semibold flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-[var(--garis)]">
                  <Calendar className="w-3 h-3" />
                  {preview.dueAtFormatted}
                </span>
              )}
              {preview.priority === 'high' && (
                <Highlight tone="kuning" className="text-xs px-1.5 py-0 font-bold">
                  Prioritas Tinggi
                </Highlight>
              )}
            </div>
            <span className="text-xs text-[var(--tinta-redup)] hidden sm:inline">
              Tekan <kbd className="px-1 py-0.5 bg-white border rounded">Enter ⏎</kbd>
            </span>
          </div>
        )}
      </div>

      {/* Tab Filter Navigasi */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[var(--garis)]">
        {[
          { key: 'all', label: `Semua (${taskList.length})` },
          { key: 'urgent', label: `Segera (${urgentTasks.length})` },
          { key: 'from_plan', label: `Dari Rencana (${fromPlanTasks.length})` },
          { key: 'done', label: `Selesai (${completedTasks.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as 'all' | 'urgent' | 'from_plan' | 'done')}
            className={`px-3 py-1.5 rounded-t-[var(--r-kontrol)] text-xs font-semibold whitespace-nowrap transition cursor-pointer border-b-2 ${
              activeTab === tab.key
                ? 'border-[var(--biru-tinta)] text-[var(--biru-tinta)] bg-[var(--halaman)] font-bold'
                : 'border-transparent text-[var(--tinta-redup)] hover:text-[var(--tinta)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Konten Tugas */}
      {loading ? (
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Memuat daftar tugas belajar...
        </div>
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title="Tidak Ada Tugas"
          description="Semua tugas pada kategori ini telah selesai atau belum dibuat. Gunakan kolom tambah cepat di atas."
        />
      ) : viewMode === 'list' ? (
        <div className="space-y-6">
          {(activeTab === 'all'
            ? [
                { title: 'Segera Jatuh Tempo', items: urgentTasks, urgent: true },
                { title: 'Minggu Ini', items: thisWeekTasks, urgent: false },
                { title: 'Mendatang', items: upcomingTasks, urgent: false },
                { title: 'Selesai', items: completedTasks, urgent: false },
              ]
            : [{ title: '', items: filteredTasks, urgent: activeTab === 'urgent' }]
          ).map((group) => group.items.length > 0 && (
            <section key={group.title || activeTab} className="space-y-2">
              {group.title && (
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">{group.title}</h2>
                  <span className="text-xs px-1.5 py-0.2 rounded-full bg-[var(--kertas)] text-[var(--tinta-redup)] font-bold">{group.items.length}</span>
                </div>
              )}
              <div className="bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] divide-y divide-[var(--garis)]">
                {group.items.map((task) => (
                  <TaskRow key={task.id} task={task} onToggle={handleToggleTaskStatus}
                    onDelete={(id) => setDeletingId(id)} onEdit={startEditTask}
                    isUrgent={group.urgent && task.status !== 'done'} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* Tampilan Papan Status (Kanban Pola P-08) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {[
            { title: 'Segera', items: urgentTasks, tone: 'kuning' },
            { title: 'Minggu Ini', items: thisWeekTasks, tone: 'netral' },
            { title: 'Mendatang', items: upcomingTasks, tone: 'netral' },
            { title: 'Selesai', items: completedTasks, tone: 'hijau' },
          ].map((col, idx) => (
            <div
              key={idx}
              data-ai-entity="task-column"
              className="p-3 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-3 min-h-[300px]"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[var(--garis)]">
                <span className="text-xs font-bold text-[var(--tinta)]">
                  {col.title}
                </span>
                <span className="text-xs text-[var(--tinta-redup)] font-bold tabular-nums">
                  {col.items.length}
                </span>
              </div>

              <div className="space-y-2">
                {col.items.map((task) => (
                  <div
                    key={task.id}
                    data-ai-entity="task"
                    data-ai-id={task.id}
                    className="p-2.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)] text-xs space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`font-semibold leading-snug ${
                          task.status === 'done'
                            ? 'line-through text-[var(--tinta-redup)] duration-200'
                            : 'text-[var(--tinta)]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleToggleTaskStatus(task)}
                        aria-label={`Tandai ${task.status === 'done' ? 'belum selesai' : 'selesai'}: ${task.title}`}
                        className="text-[var(--biru-tinta)] cursor-pointer shrink-0"
                      >
                        {task.status === 'done' ? (
                          <CheckSquare className="w-4 h-4 text-[var(--tosca)]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {task.due_at && (
                      <div className="text-xs text-[var(--tinta-redup)] flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(task.due_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </div>
                    )}
                    <button type="button" onClick={() => startEditTask(task)}
                      className="text-xs text-[var(--biru-tinta)] hover:underline">Ubah</button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] shadow-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-[var(--bahaya)]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-[var(--tinta)]">Hapus Tugas Ini?</h3>
            </div>
            <p className="text-xs text-[var(--tinta-redup)]">
              Tugas ini akan dihapus dari daftar. Masih dapat dipulihkan dalam 30 hari.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--garis)]">
              <Button variant="outline" size="sm" onClick={() => setDeletingId(null)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                size="sm"
                data-ai-risk="destructive"
                onClick={() => void handleDeleteTask(deletingId)}
              >
                Hapus Tugas
              </Button>
            </div>
          </div>
        </div>
      )}

      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <form onSubmit={handleSaveTask} role="dialog" aria-modal="true" aria-labelledby="edit-task-title"
            className="w-full max-w-md bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] shadow-xl p-5 space-y-4">
            <h2 id="edit-task-title" className="text-sm font-bold text-[var(--tinta)]">Ubah Tugas</h2>
            <label className="block space-y-1 text-xs font-medium text-[var(--tinta)]">
              Judul tugas
              <Input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} required maxLength={200} data-ai-field="task.title" />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[var(--tinta)]">
              Tenggat
              <Input type="datetime-local" value={editDueAt} onChange={(event) => setEditDueAt(event.target.value)} data-ai-field="task.due_date" />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[var(--tinta)]">
              Prioritas
              <select value={editPriority} onChange={(event) => setEditPriority(event.target.value as TaskItem['priority'])}
                className="h-10 w-full rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 text-sm text-[var(--tinta)]">
                <option value="high">Tinggi</option><option value="medium">Sedang</option><option value="low">Rendah</option>
              </select>
            </label>
            {editError && <p role="alert" className="text-xs text-[var(--bahaya)]">{editError}</p>}
            <div className="flex justify-end gap-2 border-t border-[var(--garis)] pt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingTask(null)}>Batal</Button>
              <Button type="submit" size="sm" disabled={isSavingEdit || !editTitle.trim()}>{isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

function TaskRow({
  task,
  onToggle,
  onDelete,
  onEdit,
  isUrgent = false,
}: {
  task: TaskItem
  onToggle: (t: TaskItem) => void
  onDelete: (id: string) => void
  onEdit: (t: TaskItem) => void
  isUrgent?: boolean
}) {
  const isDone = task.status === 'done'
  const dueDateStr = task.due_at
    ? new Date(task.due_at).toLocaleDateString('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null

  return (
    <div
      data-ai-entity="task"
      data-ai-id={task.id}
      className="p-3.5 flex items-center justify-between gap-3 hover:bg-[var(--kertas)]/40 transition group"
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => onToggle(task)}
          aria-label={`Tandai ${isDone ? 'belum selesai' : 'selesai'}: ${task.title}`}
          data-ai-field="task.status"
          className="text-[var(--biru-tinta)] cursor-pointer shrink-0"
        >
          {isDone ? (
            <CheckSquare className="w-4 h-4 text-[var(--tosca)]" />
          ) : (
            <Square className="w-4 h-4" />
          )}
        </button>

        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-xs sm:text-sm font-semibold truncate transition-all duration-200 ${
                isDone
                  ? 'line-through text-[var(--tinta-redup)]'
                  : 'text-[var(--tinta)]'
              }`}
            >
              {task.title}
            </span>
            {task.course && (
              <span className="text-xs text-[var(--tinta-redup)] px-1.5 py-0.2 rounded bg-[var(--kertas)] font-medium">
                {task.course.name}
              </span>
            )}
            {task.from_study_plan && (
              <span className="text-xs text-[var(--tosca)] px-1.5 py-0.2 rounded bg-[var(--kertas)] font-medium border border-dashed border-[var(--tosca)]/40">
                Dari rencana
              </span>
            )}
            {isUrgent && !isDone && (
              <Highlight tone="kuning" className="text-xs px-1.5 py-0 font-bold">
                Segera
              </Highlight>
            )}
          </div>

          {dueDateStr && (
            <div className="text-xs text-[var(--tinta-redup)] flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              <span>Jatuh tempo: {dueDateStr}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onEdit(task)}
          className="h-7 px-1.5 text-[var(--tinta-redup)] hover:text-[var(--biru-tinta)]"
          aria-label={`Ubah tugas: ${task.title}`}
          title="Ubah tugas"
        >
          <Edit3 className="w-3.5 h-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-ai-risk="destructive"
          onClick={() => onDelete(task.id)}
          className="h-7 px-1.5 text-[var(--tinta-redup)] hover:text-[var(--bahaya)]"
          title="Hapus tugas"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  )
}

function toLocalDateTimeInput(value: string) {
  const date = new Date(value)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

export default function TugasPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan daftar tugas dan tenggat...
        </div>
      }
    >
      <TugasContent />
    </Suspense>
  )
}
