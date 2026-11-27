'use client'

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react'
import {
  Bot,
  ArrowRight,
  Lock,
  Clock,
  AlertCircle,
  Activity,
  Layers,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Highlight } from '@/src/ui/domain/Highlight'
import { getErrorMessage } from '@/lib/errors'

interface AgentItem {
  id: string
  name: string
  description: string
  badge: string | null
  enabled: boolean
  run_count: number
  last_run_at: string | null
}

interface AgentExecution {
  step_id: string
  run_id: string
  run_title: string
  status: string
  started_at: string | null
  finished_at: string | null
  duration_seconds: number | null
}

function AgenContent() {
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: '/agen',
    title: 'Agen AI & Alur Serah-Terima',
    entityType: 'workflow',
  })

  const [agents, setAgents] = useState<AgentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null)
  const selectedAgentIdRef = useRef<string | null>(null)
  const [executions, setExecutions] = useState<AgentExecution[]>([])
  const [loadingExecutions, setLoadingExecutions] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const loadExecutions = useCallback(async (agentId: string) => {
    selectedAgentIdRef.current = agentId
    setSelectedAgentId(agentId)
    setLoadingExecutions(true)
    try {
      const res = await fetch(`/api/v1/agents/${agentId}/executions`)
      if (res.ok) {
        const json = await res.json()
        setExecutions(json.data || [])
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingExecutions(false)
    }
  }, [])

  const loadAgents = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/agents')
      if (res.ok) {
        const json = await res.json()
        if (json.data) {
          setAgents(json.data)
          if (json.data.length > 0 && !selectedAgentIdRef.current) {
            selectedAgentIdRef.current = json.data[0].id
            setSelectedAgentId(json.data[0].id)
            void loadExecutions(json.data[0].id)
          }
        }
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [loadExecutions])

  useEffect(() => {
    if (sessionPending || !session?.user) return
    const timer = window.setTimeout(() => void loadAgents(), 0)
    return () => window.clearTimeout(timer)
  }, [session?.user, sessionPending, loadAgents])

  // Toggle status aktif agen
  const handleToggleAgent = async (agent: AgentItem) => {
    if (agent.badge === 'Wajib') {
      setActionError('Agen ini berstatus Wajib untuk verifikasi kualitas dan tidak dapat dinonaktifkan.')
      return
    }

    setActionError(null)
    const newEnabled = !agent.enabled

    // Optimistic update
    setAgents((prev) =>
      prev.map((a) => (a.id === agent.id ? { ...a, enabled: newEnabled } : a))
    )

    try {
      const res = await fetch(`/api/v1/agents/${agent.id}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: newEnabled }),
      })

      if (!res.ok) {
        const errJson = await res.json()
        throw new Error(errJson.error?.message || 'Gagal mengubah pengaturan agen.')
      }
    } catch (err: unknown) {
      setActionError(getErrorMessage(err, 'Gagal mengubah pengaturan agen.'))
      void loadAgents()
    }
  }

  // Diagram Alur Serah-Terima Agen (Pola §5.5)
  const workflowNodes = [
    { id: 'research', name: 'Agen Riset', role: 'Ekstraksi Teks' },
    { id: 'analysis', name: 'Agen Analisis', role: 'Konsep Kunci' },
    { id: 'study_assistant', name: 'Asisten Belajar', role: 'Ringkasan' },
    { id: 'quiz_maker', name: 'Pembuat Kuis', role: 'Soal & Kunci' },
    { id: 'quality_review', name: 'Tinjauan Kualitas', role: 'Verifikasi Sumber' },
  ]

  return (
    <div data-ai-entity="agents-page" className="max-w-6xl mx-auto space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight flex items-center gap-2">
            <Bot className="w-5 h-5 text-[var(--tosca)]" />
            Agen AI & Alur Kerja Terpadu
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            Konfigurasi dan pantau serah-terima tugas antar-agen dalam alur kerja belajar cerdas Anda.
          </p>
        </div>
      </div>

      {actionError && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-[var(--r-kontrol)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-700 hover:text-red-950 font-bold"
          >
            &times;
          </button>
        </div>
      )}

      {/* Diagram Alir Serah-Terima Antar Agen (Pola §5.5) */}
      <div className="p-5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--biru-tinta)]" />
            Diagram Alir Serah-Terima Tugas Antar-Agen
          </span>
          <span className="text-xs text-[var(--tinta-redup)]">
            Pipa Pemrosesan Terstruktur
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 overflow-x-auto py-3">
          {workflowNodes.map((node, idx) => (
            <React.Fragment key={node.id}>
              <div
                onClick={() => void loadExecutions(node.id)}
                className={`p-3 rounded-[var(--r-kontrol)] border text-center min-w-[130px] shrink-0 cursor-pointer transition-all ${
                  selectedAgentId === node.id
                    ? 'border-[var(--biru-tinta)] bg-[var(--kertas)] ring-2 ring-[var(--biru-tinta)]/10'
                    : 'border-[var(--garis)] bg-[var(--halaman)] hover:border-[var(--biru-tinta)]'
                }`}
              >
                <span className="text-xs text-[var(--tosca)] font-bold uppercase tracking-wider block">
                  {node.role}
                </span>
                <strong className="text-xs font-bold text-[var(--tinta)] block mt-0.5">
                  {node.name}
                </strong>
              </div>

              {idx < workflowNodes.length - 1 && (
                <ArrowRight className="w-4 h-4 text-[var(--tinta-redup)] shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Grid Dua Kolom: Daftar Kartu Agen (Kiri) + Riwayat Eksekusi (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Kartu Agen (6 Kolom) */}
        <div className="lg:col-span-6 space-y-3">
          <h2 className="text-xs font-bold text-[var(--tinta-redup)] uppercase tracking-wider">
            Konfigurasi Agen ({agents.length})
          </h2>

          <div className="space-y-3">
            {loading ? (
              <p className="text-sm text-[var(--tinta-redup)]" role="status">Memuat konfigurasi agen…</p>
            ) : agents.length === 0 ? (
              <p className="text-sm text-[var(--tinta-redup)]">Belum ada agen yang tersedia.</p>
            ) : agents.map((agent) => {
              const isSelected = selectedAgentId === agent.id
              const isRequired = agent.badge === 'Wajib'

              return (
                <div
                  key={agent.id}
                  data-ai-entity="agent"
                  data-ai-id={agent.id}
                  onClick={() => void loadExecutions(agent.id)}
                  className={`p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border text-left cursor-pointer transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'border-[var(--biru-tinta)] ring-2 ring-[var(--biru-tinta)]/10 shadow-xs'
                      : 'border-[var(--garis)] hover:border-[var(--garis)]/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-[var(--tinta)]">
                          {agent.name}
                        </h3>
                        {isRequired && (
                          <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.2 rounded bg-[var(--kertas)] text-[var(--tosca)] font-bold border border-[var(--tosca)]/30">
                            <Lock className="w-3 h-3" /> Wajib
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
                        {agent.description}
                      </p>
                    </div>

                    {/* Sakelar Toggle Aktif / Nonaktif */}
                    <button
                      type="button"
                      disabled={isRequired}
                      onClick={(e) => {
                        e.stopPropagation()
                        void handleToggleAgent(agent)
                      }}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        isRequired
                          ? 'bg-[var(--tosca)]/60 cursor-not-allowed opacity-80'
                          : agent.enabled
                          ? 'bg-[var(--biru-tinta)]'
                          : 'bg-[var(--garis)]'
                      }`}
                      title={isRequired ? 'Agen wajib tidak dapat dinonaktifkan' : 'Toggle status agen'}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                          agent.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[var(--garis)] flex items-center justify-between text-xs text-[var(--tinta-redup)]">
                    <span>
                      Total Eksekusi:{' '}
                      <strong className="text-[var(--tinta)] tabular-nums">{agent.run_count} kali</strong>
                    </span>
                    <span>
                      {agent.last_run_at
                        ? `Terakhir: ${new Date(agent.last_run_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                          })}`
                        : 'Belum dieksekusi'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Kolom Kanan: Riwayat Eksekusi Agen Terpilih (6 Kolom) */}
        <div className="lg:col-span-6 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] p-5 space-y-4 min-h-[450px]">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--garis)]">
            <h2 className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4 text-[var(--tosca)]" />
              Riwayat Eksekusi Agen
            </h2>
            <span className="text-xs text-[var(--tinta-redup)] font-medium">
              50 Aktivitas Terakhir
            </span>
          </div>

          {loadingExecutions ? (
            <div className="p-8 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
              Memuat log eksekusi agen...
            </div>
          ) : executions.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--tinta-redup)] space-y-1">
              <Clock className="w-6 h-6 mx-auto text-[var(--tinta-redup)]/60 mb-2" />
              <p>Belum ada catatan eksekusi untuk agen ini.</p>
              <p className="text-xs">Jalankan alur kerja baru untuk memicu aktivitas agen.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--garis)] max-h-[500px] overflow-y-auto">
              {executions.map((exec) => {
                const dateStr = exec.finished_at
                  ? new Date(exec.finished_at).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })
                  : '-'

                return (
                  <div key={exec.step_id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold text-[var(--tinta)] truncate">
                        {exec.run_title}
                      </p>
                      <span className="text-xs text-[var(--tinta-redup)]">
                        Durasi: {exec.duration_seconds || 1} detik
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Highlight tone="hijau" className="text-xs px-1.5 py-0 font-bold">
                        Selesai
                      </Highlight>
                      <span className="text-xs text-[var(--tinta-redup)] tabular-nums">
                        {dateStr}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function AgenPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan konfigurasi agen AI...
        </div>
      }
    >
      <AgenContent />
    </Suspense>
  )
}
