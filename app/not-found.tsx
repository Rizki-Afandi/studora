import React from 'react'
import Link from 'next/link'
import { ArrowLeft, BookOpen } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--kertas)] text-[var(--tinta)] flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] p-8 shadow-sm space-y-5 flex flex-col items-center">
        {/* Ilustrasi Buku Catatan Halaman Kosong (SVG Kertas & Stabilo) */}
        <div className="w-24 h-24 relative flex items-center justify-center">
          <svg
            width="80"
            height="80"
            viewBox="0 0 72 72"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="text-[var(--biru-tinta)]"
            aria-hidden="true"
          >
            {/* Sampul / Bayangan Belakang */}
            <rect
              x="16"
              y="12"
              width="44"
              height="52"
              rx="4"
              fill="var(--garis)"
              opacity="0.4"
            />
            {/* Halaman buku catatan utama */}
            <rect
              x="12"
              y="8"
              width="44"
              height="52"
              rx="4"
              fill="var(--kertas)"
              stroke="var(--garis)"
              strokeWidth="1.75"
            />
            {/* Garis-garis buku */}
            <line x1="20" y1="22" x2="48" y2="22" stroke="var(--garis)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="20" y1="32" x2="42" y2="32" stroke="var(--garis)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="20" y1="42" x2="46" y2="42" stroke="var(--garis)" strokeWidth="1.5" strokeLinecap="round" />
            {/* Sorotan stabilo jambu untuk halaman tidak ditemukan */}
            <rect x="18" y="19" width="22" height="6" rx="2" fill="var(--stabilo-jambu)" opacity="0.7" />
            {/* Garis margin */}
            <line x1="16" y1="8" x2="16" y2="60" stroke="var(--garis)" strokeWidth="1" strokeDasharray="2 2" />
          </svg>
        </div>

        <div className="space-y-2">
          <div className="inline-block text-xs font-mono font-bold px-2 py-0.5 rounded bg-[var(--kertas)] border border-[var(--garis)] text-[var(--tinta-redup)]">
            KODE: 404
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--tinta)]">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
            Halaman yang Anda tuju mungkin telah dipindahkan, dihapus, atau tautan yang Anda buka tidak valid.
          </p>
        </div>

        <div className="pt-2 w-full">
          <Link
            href="/dasbor"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--biru-tinta)] hover:opacity-90 text-white rounded-[var(--r-kontrol)] text-xs font-semibold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Dasbor Belajar</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
