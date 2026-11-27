'use client'

import React, { useState, useEffect, useCallback, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import {
  Search,
  BookOpen,
  FileText,
  CheckSquare,
  HelpCircle,
  ArrowRight,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Highlight } from '@/src/ui/domain/Highlight'
import { EmptyState } from '@/src/ui/domain/EmptyState'
import { Input } from '@/src/ui/primitives/Input'
import { Button } from '@/src/ui/primitives/Button'

interface SearchResultItem {
  id: string
  entity_type: string // 'material' | 'artifact' | 'task' | 'quiz'
  entity_id: string
  title: string
  course?: { id: string; name: string; color: string } | null
  updated_at: string
}

// Fungsi bantu memecah teks menjadi segmen { text, hit } aman dari XSS
export function highlightMatchSegments(
  text: string,
  query: string
): Array<{ text: string; hit: boolean }> {
  if (!query.trim() || !text) {
    return [{ text, hit: false }]
  }

  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escapedQuery})`, 'gi')
  const parts = text.split(regex)

  return parts.map((part) => ({
    text: part,
    hit: part.toLowerCase() === query.toLowerCase(),
  }))
}

function CariContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const initialQuery = searchParams.get('q') || ''
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: '/cari',
    title: 'Pencarian Global Terpadu',
    entityType: 'dashboard',
  })

  const [query, setQuery] = useState(initialQuery)
  const [activeQuery, setActiveQuery] = useState(initialQuery)
  const [selectedType, setSelectedType] = useState<string>('all')
  const [results, setResults] = useState<SearchResultItem[]>([])
  const [loading, setLoading] = useState(false)

  const performSearch = useCallback(async (searchTerm: string) => {
    if (!searchTerm.trim()) {
      setResults([])
      return
    }
    setLoading(true)
    try {
      const typeParam = selectedType !== 'all' ? `&entity_type=${selectedType}` : ''
      const res = await fetch(`/api/v1/search?q=${encodeURIComponent(searchTerm)}${typeParam}`)
      if (res.ok) {
        const json = await res.json()
        if (json.data) setResults(json.data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [selectedType])

  useEffect(() => {
    if (sessionPending) return
    if (!session?.user) {
      router.push('/masuk')
      return
    }
    if (!activeQuery) return
    const timer = window.setTimeout(() => void performSearch(activeQuery), 0)
    return () => window.clearTimeout(timer)
  }, [activeQuery, performSearch, session?.user, sessionPending, router])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    setActiveQuery(query.trim())
    router.replace(`/cari?q=${encodeURIComponent(query.trim())}`)
  }

  const getEntityIcon = (type: string) => {
    switch (type) {
      case 'material':
        return BookOpen
      case 'artifact':
        return FileText
      case 'task':
        return CheckSquare
      case 'quiz':
        return HelpCircle
      default:
        return FileText
    }
  }

  const getEntityLabel = (type: string) => {
    switch (type) {
      case 'material':
        return 'Materi Kuliah'
      case 'artifact':
        return 'Catatan AI'
      case 'task':
        return 'Tugas'
      case 'quiz':
        return 'Kuis Latihan'
      default:
        return 'Dokumen'
    }
  }

  const getEntityLink = (item: SearchResultItem) => {
    switch (item.entity_type) {
      case 'material':
        return `/pustaka/${item.entity_id}`
      case 'artifact':
        return `/catatan/${item.entity_id}`
      case 'task':
        return `/tugas?focus=${item.entity_id}`
      case 'quiz':
        return `/kuis/${item.entity_id}`
      default:
        return '/dasbor'
    }
  }

  return (
    <div data-ai-entity="search-page" className="max-w-4xl mx-auto space-y-6">
      {/* Header Halaman & Kolom Pencarian */}
      <div className="pb-4 border-b border-[var(--garis)] space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight">
            Pencarian Global
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            Temukan materi, catatan hasil AI, tugas kuliah, dan latihan kuis di satu tempat.
          </p>
        </div>

        {/* Input Formulir Pencarian */}
        <form onSubmit={handleSearchSubmit} className="relative">
          <Input
            type="text"
            placeholder="Cari materi, konsep, tugas, atau kuis..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="text-xs sm:text-sm h-11 pl-10 pr-24"
          />
          <Search className="w-4 h-4 text-[var(--tinta-redup)] absolute left-3 top-3.5 pointer-events-none" />
          <Button
            type="submit"
            variant="default"
            size="sm"
            className="absolute right-1.5 top-1.5 bottom-1.5 text-xs shadow-none"
          >
            Cari
          </Button>
        </form>

        {/* Filter Chip Jenis Entitas */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { key: 'all', label: 'Semua Hasil' },
            { key: 'material', label: 'Materi' },
            { key: 'artifact', label: 'Catatan AI' },
            { key: 'task', label: 'Tugas' },
          ].map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setSelectedType(chip.key)}
              className={`px-3 py-1 rounded-[var(--r-kontrol)] font-semibold transition cursor-pointer ${
                selectedType === chip.key
                  ? 'bg-[var(--biru-tinta)] text-white'
                  : 'bg-[var(--halaman)] border border-[var(--garis)] text-[var(--tinta-redup)] hover:text-[var(--tinta)]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Konten Hasil Pencarian */}
      {loading ? (
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Mencari berkas dan catatan terkait...
        </div>
      ) : !activeQuery.trim() ? (
        <EmptyState
          title="Mulai Pencarian"
          description="Ketik kata kunci untuk mencari materi kuliah, catatan ringkasan, atau tugas."
        />
      ) : results.length === 0 ? (
        <EmptyState
          title="Tidak Ada Hasil Ditemukan"
          description={`Tidak ada materi atau catatan yang cocok dengan kata kunci "${activeQuery}".`}
        />
      ) : (
        <div className="space-y-3">
          <div className="text-xs text-[var(--tinta-redup)] font-medium">
            Ditemukan <strong className="text-[var(--tinta)]">{results.length} hasil</strong> untuk kata kunci &quot;{activeQuery}&quot;
          </div>

          <div className="bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] divide-y divide-[var(--garis)]">
            {results.map((item) => {
              const Icon = getEntityIcon(item.entity_type)
              const link = getEntityLink(item)
              const segments = highlightMatchSegments(item.title, activeQuery)

              return (
                <div
                  key={item.id}
                  data-ai-entity="search-result-item"
                  data-ai-id={item.id}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-[var(--kertas)]/40 transition group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-[var(--biru-tinta)] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--biru-tinta)] uppercase tracking-wider px-1.5 py-0.2 rounded bg-[var(--kertas)]">
                          {getEntityLabel(item.entity_type)}
                        </span>
                        {item.course && (
                          <span className="text-xs text-[var(--tinta-redup)] px-1.5 py-0.2 rounded bg-[var(--kertas)] font-medium">
                            {item.course.name}
                          </span>
                        )}
                      </div>

                      {/* Judul dengan Sorotan Stabilo Aman dari XSS (Tanpa dangerouslySetInnerHTML) */}
                      <Link
                        href={link}
                        className="text-sm font-semibold text-[var(--tinta)] hover:text-[var(--biru-tinta)] hover:underline block truncate"
                      >
                        {segments.map((seg, sIdx) =>
                          seg.hit ? (
                            <Highlight key={sIdx} tone="kuning" className="px-1 py-0 font-bold">
                              {seg.text}
                            </Highlight>
                          ) : (
                            <span key={sIdx}>{seg.text}</span>
                          )
                        )}
                      </Link>
                    </div>
                  </div>

                  <Link href={link}>
                    <Button variant="ghost" size="sm" className="h-8 px-2 text-xs">
                      Buka <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                  </Link>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default function CariPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan pencarian...
        </div>
      }
    >
      <CariContent />
    </Suspense>
  )
}
