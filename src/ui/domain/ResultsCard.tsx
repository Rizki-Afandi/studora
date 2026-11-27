'use client'

import React from 'react'
import { Eye, Edit3, RotateCw, Download, CheckCircle2 } from 'lucide-react'
import { Highlight } from './Highlight'
import { Button } from '../primitives/Button'

export interface WorkflowArtifactItem {
  id: string
  type: string
  title: string
  description?: string | null
  status: string
  is_saved: boolean
  actions: string[] // 'view' | 'edit' | 'regenerate' | 'export'
}

interface ResultsCardProps {
  artifact: WorkflowArtifactItem
  onAction?: (action: 'view' | 'edit' | 'regenerate' | 'export', artifactId: string) => void
  disabled?: boolean
}

export function ResultsCard({
  artifact,
  onAction,
  disabled = false,
}: ResultsCardProps) {
  // Label jenis dokumen ramah bahasa Indonesia
  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'summary':
      case 'document_summary':
        return 'Ringkasan Materi'
      case 'study_notes':
        return 'Catatan Belajar'
      case 'key_concepts':
        return 'Konsep Kunci'
      case 'practice_quiz':
      case 'quiz':
        return 'Kuis Latihan'
      case 'study_plan':
        return 'Rencana Belajar'
      case 'recap':
        return 'Rangkuman Belajar'
      default:
        return 'Artefak Belajar'
    }
  }

  return (
    <div
      data-ai-entity="artifact"
      data-ai-id={artifact.id}
      className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] hover:border-[var(--biru-tinta)] transition-all flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-[var(--biru-tinta)] uppercase tracking-wider px-2 py-0.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)]">
            {getTypeLabel(artifact.type)}
          </span>

          <div className="flex items-center gap-1.5">
            {artifact.is_saved && (
              <span className="text-xs text-[var(--tosca)] font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Tersimpan
              </span>
            )}
            {artifact.status === 'ready' || artifact.status === 'completed' ? (
              <Highlight tone="hijau" className="text-xs px-1.5 py-0 font-bold">
                Siap
              </Highlight>
            ) : (
              <Highlight tone="kuning" className="text-xs px-1.5 py-0 font-bold">
                Draf
              </Highlight>
            )}
          </div>
        </div>

        <h3 className="text-sm font-bold text-[var(--tinta)] mb-1">
          {artifact.title}
        </h3>
        {artifact.description && (
          <p className="text-xs text-[var(--tinta-redup)] leading-relaxed mb-3">
            {artifact.description}
          </p>
        )}
      </div>

      {/* Tombol Aksi HANYA sesuai field `actions` yang dikirim dari server */}
      <div className="pt-3 border-t border-[var(--garis)] flex items-center gap-1.5 flex-wrap">
        {artifact.actions.includes('view') && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onAction?.('view', artifact.id)}
            className="h-7 px-2 text-xs text-[var(--biru-tinta)]"
            title="Lihat dokumen lengkap"
          >
            <Eye className="w-3 h-3 mr-1" />
            Lihat
          </Button>
        )}

        {artifact.actions.includes('edit') && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onAction?.('edit', artifact.id)}
            className="h-7 px-2 text-xs text-[var(--tinta)]"
            title="Ubah isi dokumen"
          >
            <Edit3 className="w-3 h-3 mr-1" />
            Ubah
          </Button>
        )}

        {artifact.actions.includes('regenerate') && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onAction?.('regenerate', artifact.id)}
            className="h-7 px-2 text-xs text-[var(--tosca)]"
            title="Buat ulang konten dengan AI"
          >
            <RotateCw className="w-3 h-3 mr-1" />
            Buat Ulang
          </Button>
        )}

        {artifact.actions.includes('export') && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onAction?.('export', artifact.id)}
            className="h-7 px-2 text-xs text-[var(--tinta-redup)]"
            title="Ekspor berkas ke Markdown / PDF"
          >
            <Download className="w-3 h-3 mr-1" />
            Ekspor
          </Button>
        )}
      </div>
    </div>
  )
}
