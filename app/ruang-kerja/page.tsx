'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Sparkles,
  BookOpen,
  CheckSquare,
  FileText,
  HelpCircle,
  Calendar,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Button } from '@/src/ui/primitives/Button'
import { getErrorMessage } from '@/lib/errors'
import { Input } from '@/src/ui/primitives/Input'
import { Textarea } from '@/src/ui/primitives/Textarea'

interface MaterialItem {
  id: string
  title: string
  original_filename: string
  page_count: number | null
  status: string
  course?: { name: string } | null
}

interface AgentItem {
  id: string
  name: string
  description: string
  badge: string | null
  enabled: boolean
}

interface WorkflowTemplateItem {
  id: string
  name: string
  description?: string | null
  goalText: string
  outputTypes: string[]
}

export default function RuangKerjaPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialMaterialId = searchParams.get('material_id')
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: '/ruang-kerja',
    title: 'Ruang Kerja AI',
    entityType: 'workflow',
  })

  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [agents, setAgents] = useState<AgentItem[]>([])
  const [templates, setTemplates] = useState<WorkflowTemplateItem[]>([])
  const [templateId, setTemplateId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Form states
  const [goalText, setGoalText] = useState(
    'Pelajari materi ini, buat ringkasan komprehensif, konsep kunci, dan kuis latihan mandiri.'
  )
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([])
  const [selectedOutputs, setSelectedOutputs] = useState<string[]>([
    'summary',
    'key_concepts',
    'practice_quiz',
  ])
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>([])
  const [customPreferences, setCustomPreferences] = useState('')
  const [quizQuestionCount, setQuizQuestionCount] = useState(5)
  const [studyPlanDays, setStudyPlanDays] = useState(3)

  useEffect(() => {
    if (!session?.user && !sessionPending) {
      router.push('/masuk')
      return
    }

    const fetchReadyMaterials = async () => {
      try {
        const [materialsRes, agentsRes, templatesRes] = await Promise.all([
          fetch('/api/v1/materials?status=ready'),
          fetch('/api/v1/agents'),
          fetch('/api/v1/workflow-templates'),
        ])
        if (!materialsRes.ok || !agentsRes.ok || !templatesRes.ok) throw new Error('Gagal memuat materi, agen, atau template.')
        const [materialsJson, agentsJson, templatesJson] = await Promise.all([materialsRes.json(), agentsRes.json(), templatesRes.json()])
        const readyMaterials = materialsJson.data as MaterialItem[]
        const availableAgents = agentsJson.data as AgentItem[]
        setMaterials(readyMaterials)
        setAgents(availableAgents)
        setTemplates(templatesJson.data as WorkflowTemplateItem[])
        const enabledIds = availableAgents.filter((agent) => agent.enabled).map((agent) => agent.id)
        setSelectedAgentIds(enabledIds)
        setSelectedOutputs((current) => current.filter((output) => {
          const producer = output === 'summary' || output === 'study_notes' ? 'study_assistant'
            : output === 'key_concepts' ? 'analysis'
            : output === 'practice_quiz' ? 'quiz_maker'
            : 'planner'
          return enabledIds.includes(producer)
        }))
        if (initialMaterialId && readyMaterials.some((material) => material.id === initialMaterialId)) {
          setSelectedMaterialIds([initialMaterialId])
        } else if (readyMaterials.length > 0) {
          setSelectedMaterialIds((current) => current.length ? current : [readyMaterials[0].id])
        }
      } catch (err) {
        setError(getErrorMessage(err, 'Gagal memuat data Ruang Kerja AI.'))
      } finally {
        setLoading(false)
      }
    }

    if (session?.user) {
      void fetchReadyMaterials()
    }
  }, [session?.user, sessionPending, initialMaterialId, router])

  const toggleMaterial = (id: string) => {
    setSelectedMaterialIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id)
      if (prev.length >= 5) return prev
      return [...prev, id]
    })
  }

  const toggleOutput = (type: string) => {
    setSelectedOutputs((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    )
  }

  const toggleAgent = (id: string) => {
    setSelectedAgentIds((current) => current.includes(id) ? current.filter((agentId) => agentId !== id) : [...current, id])
  }

  const selectTemplate = (id: string) => {
    setTemplateId(id)
    const template = templates.find((item) => item.id === id)
    if (!template) return
    setGoalText(template.goalText)
    const aliases: Record<string, string> = { document_summary: 'summary' }
    const allowed = new Set(['summary', 'study_notes', 'key_concepts', 'practice_quiz', 'study_plan'])
    setSelectedOutputs([...new Set(template.outputTypes.map((output) => aliases[output] || output).filter((output) => allowed.has(output)))])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (selectedMaterialIds.length === 0) {
      setError('Pilih minimal satu dokumen materi sumber.')
      return
    }
    if (selectedOutputs.length === 0) {
      setError('Pilih minimal satu jenis hasil keluaran.')
      return
    }
    const missingAgentOutput = selectedOutputs.find((output) => {
      const producer = output === 'summary' || output === 'study_notes' ? 'study_assistant'
        : output === 'key_concepts' ? 'analysis'
        : output === 'practice_quiz' ? 'quiz_maker'
        : 'planner'
      return !selectedAgentIds.includes(producer)
    })
    if (missingAgentOutput) {
      setError('Aktifkan agen pembuat untuk setiap hasil yang dipilih.')
      return
    }

    setError(null)
    setIsSubmitting(true)

    try {
      const payload = {
        goal_text: goalText,
        material_ids: selectedMaterialIds,
        requested_outputs: selectedOutputs,
        agent_ids: selectedAgentIds,
        custom_preferences: customPreferences.trim() || null,
        options: {
          quiz_count: quizQuestionCount,
          plan_days: studyPlanDays,
        },
        template_id: templateId || null,
      }

      const res = await fetch('/api/v1/workflow-runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const errJson = await res.json()
        throw new Error(errJson.error?.message || 'Gagal menyusun rencana alur kerja.')
      }

      const { data: run } = await res.json()
      // Mengarahkan ke halaman tinjau rencana alur kerja (Pola P-13)
      router.push(`/ruang-kerja/rencana/${run.id}`)
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Terjadi kesalahan saat membuat rencana alur kerja.'))
      setIsSubmitting(false)
    }
  }

  return (
    <div data-ai-entity="workflow-workspace" className="max-w-4xl mx-auto space-y-6">
      {/* Header Halaman */}
      <div className="pb-4 border-b border-[var(--garis)]">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[var(--tosca)]" />
          Ruang Kerja AI
        </h1>
        <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
          Rancang alur kerja agen cerdas untuk membaca modul, merangkum materi, dan membuat latihan soal.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-[var(--r-kontrol)] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Tujuan Belajar */}
        <div className="p-5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-3">
          <label className="block text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
            1. Sasaran Belajar Anda
          </label>
          <Textarea
            rows={3}
            placeholder="Tuliskan tujuan spesifik yang ingin dicapai..."
            value={goalText}
            onChange={(e) => setGoalText(e.target.value)}
            className="text-xs leading-relaxed"
            required
          />
          <p className="text-xs text-[var(--tinta-redup)]">
            Agen AI akan menyusun rencana langkah berdasarkan arahan ini sebelum meminta persetujuan Anda.
          </p>
          {templates.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[var(--tinta-redup)] mb-1" htmlFor="workflow-template">Mulai dari template (opsional)</label>
              <select id="workflow-template" value={templateId} onChange={(event) => selectTemplate(event.target.value)} className="w-full rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 text-xs">
                <option value="">Tanpa template</option>
                {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
              </select>
            </div>
          )}
        </div>

        {/* 2. Pemilihan Berkas Sumber */}
        <div className="p-5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
              2. Pilih Berkas Materi Sumber
            </label>
            <Link
              href="/pustaka"
              className="text-xs text-[var(--biru-tinta)] hover:underline font-medium"
            >
              + Unggah materi baru
            </Link>
          </div>

          {loading ? (
            <div className="p-6 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
              Memeriksa materi siap di pustaka...
            </div>
          ) : materials.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-[var(--garis)] rounded-[var(--r-kontrol)] space-y-2">
              <BookOpen className="w-6 h-6 mx-auto text-[var(--tinta-redup)]" />
              <p className="text-xs text-[var(--tinta-redup)]">
                Belum ada materi berstatus Siap. Unggah berkas pertama Anda terlebih dahulu.
              </p>
              <Link href="/pustaka">
                <Button variant="default" size="sm">
                  Buka Pustaka Materi
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto p-1">
              {materials.map((m) => {
                const isSelected = selectedMaterialIds.includes(m.id)
                return (
                  <label
                    key={m.id}
                    className={`p-3 rounded-[var(--r-kontrol)] border text-left cursor-pointer transition-all flex items-start gap-3 ${selectedMaterialIds.length >= 5 && !isSelected ? 'opacity-60' : ''} ${
                      isSelected
                        ? 'border-[var(--biru-tinta)] bg-[var(--kertas)]'
                        : 'border-[var(--garis)] bg-[var(--halaman)] hover:border-[var(--garis)]/80'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={selectedMaterialIds.length >= 5 && !isSelected}
                      onChange={() => toggleMaterial(m.id)}
                      className="mt-0.5 rounded text-[var(--biru-tinta)] focus:ring-0"
                    />
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <p className="text-xs font-bold text-[var(--tinta)] truncate">
                        {m.title}
                      </p>
                      <p className="text-xs text-[var(--tinta-redup)] truncate">
                        {m.course ? m.course.name : 'Materi Umum'}{' '}
                        {m.page_count ? `· ${m.page_count} Halaman` : ''}
                      </p>
                    </div>
                  </label>
                )
              })}
            </div>
          )}
        </div>

        {/* 3. Jenis Hasil yang Diminta */}
        <div className="p-5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-3">
          <label className="block text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
            3. Hasil Belajar yang Diinginkan
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                id: 'summary',
                label: 'Ringkasan Dokumen',
                desc: 'Ikhtisar materi dengan rujukan ke sumber.',
                icon: FileText,
              },
              {
                id: 'study_notes',
                label: 'Catatan Belajar',
                desc: 'Catatan terstruktur per bagian materi.',
                icon: FileText,
              },
              {
                id: 'key_concepts',
                label: 'Ekstraksi Konsep Kunci',
                desc: 'Definisi penting, glosarium, dan contoh implementasi.',
                icon: CheckSquare,
              },
              {
                id: 'practice_quiz',
                label: 'Kuis Latihan Soal',
                desc: 'Pertanyaan pilihan ganda interaktif beserta kunci jawaban.',
                icon: HelpCircle,
              },
              {
                id: 'study_plan',
                label: 'Rencana Belajar Terjadwal',
                desc: 'Jadwal sesi belajar harian yang terintegrasi ke kalender.',
                icon: Calendar,
              },
            ].map((opt) => {
              const active = selectedOutputs.includes(opt.id)
              const Icon = opt.icon
              return (
                <label
                  key={opt.id}
                  className={`p-3 rounded-[var(--r-kontrol)] border cursor-pointer transition-all flex items-start gap-3 ${
                    active
                      ? 'border-[var(--tosca)] bg-[var(--kertas)]'
                      : 'border-[var(--garis)] bg-[var(--halaman)] hover:border-[var(--garis)]/80'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleOutput(opt.id)}
                    className="mt-0.5 rounded text-[var(--tosca)] focus:ring-0"
                  />
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-[var(--tinta)]">
                      <Icon className="w-3.5 h-3.5 text-[var(--tosca)]" />
                      <span>{opt.label}</span>
                    </div>
                    <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
                      {opt.desc}
                    </p>
                  </div>
                </label>
              )
            })}
          </div>
        </div>

        {/* 4. Opsi Penyesuaian (Opsional) */}
        <div className="p-5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-4">
          <label className="block text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
            4. Agen yang Digunakan
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {agents.map((agent) => {
              const required = agent.badge === 'Wajib'
              const active = required || selectedAgentIds.includes(agent.id)
              return (
                <label key={agent.id} className="flex items-start gap-2 p-3 rounded-[var(--r-kontrol)] border border-[var(--garis)] text-xs">
                  <input type="checkbox" checked={active} disabled={required || !agent.enabled} onChange={() => toggleAgent(agent.id)} />
                  <span><strong>{agent.name}</strong>{required && <span className="ml-1 text-[var(--tosca)]">Wajib</span>}<span className="block text-[var(--tinta-redup)] mt-0.5">{agent.description}</span></span>
                </label>
              )
            })}
          </div>
        </div>

        {/* 5. Preferensi Khusus (Opsional) */}
        <div className="p-5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-4">
          <label className="block text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
            5. Preferensi Khusus (Opsional)
          </label>

          <Input
            type="text"
            placeholder="Contoh: Tekankan konsep arsitektur berlapis dan berikan contoh riil..."
            value={customPreferences}
            onChange={(e) => setCustomPreferences(e.target.value)}
            className="text-xs"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {selectedOutputs.includes('practice_quiz') && (
              <div>
                <label className="block text-xs text-[var(--tinta-redup)] mb-1">
                  Jumlah Pertanyaan Kuis
                </label>
                <select
                  value={quizQuestionCount}
                  onChange={(e) => setQuizQuestionCount(Number(e.target.value))}
                  className="w-full text-xs rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] text-[var(--tinta)] px-3 py-2 outline-none"
                >
                  {[5, 10, 15, 20, 30].map((count) => <option key={count} value={count}>{count} Pertanyaan</option>)}
                </select>
              </div>
            )}

            {selectedOutputs.includes('study_plan') && (
              <div>
                <label className="block text-xs text-[var(--tinta-redup)] mb-1">
                  Durasi Rencana Belajar
                </label>
                <select
                  value={studyPlanDays}
                  onChange={(e) => setStudyPlanDays(Number(e.target.value))}
                  className="w-full text-xs rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] text-[var(--tinta)] px-3 py-2 outline-none"
                >
                  {Array.from({ length: 14 }, (_, index) => index + 1).map((days) => <option key={days} value={days}>{days} Hari</option>)}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Tombol Aksi Utama */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="submit"
            variant="default"
            size="md"
            disabled={isSubmitting || selectedMaterialIds.length === 0}
            className="w-full sm:w-auto shadow-sm"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Menyusun Rencana Alur Kerja...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2 text-white" />
                Susun Rencana Alur Kerja
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
