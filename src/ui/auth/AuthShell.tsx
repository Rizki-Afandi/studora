import React from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { Highlight } from '@/src/ui/domain/Highlight';

export interface AuthShellProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  quote?: string;
  highlightText?: string;
}

/**
 * AuthShell (Tata Letak Autentikasi Kertas & Stabilo - Dial Variance=7)
 * frontend-spec.md §5.5 & §6.1:
 * - Kiri: "Halaman buku" dengan latar kertas berpetak + kutipan akademik + coretan stabilo.
 * - Kanan: Formulir terstruktur dengan validasi inline dan kontrol terlindung.
 */
export function AuthShell({
  children,
  title,
  subtitle,
  quote = 'Belajar adalah proses membangun pemahaman, bukan sekadar menimbun hafalan.',
  highlightText = 'Asisten AI siap membantu Anda mengurai materi yang rumit.',
}: AuthShellProps) {
  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row bg-[var(--kertas)] text-[var(--tinta)]">
      {/* Kolom Kiri: "Halaman Buku" Kertas Berpetak (Desktop) */}
      <div className="relative hidden md:flex md:w-5/12 lg:w-1/2 flex-col justify-between p-10 lg:p-16 border-r border-[var(--garis)] overflow-hidden">
        {/* Pola Kertas Berpetak (Graph Paper Grid Pattern) */}
        <div
          className="absolute inset-0 opacity-[0.45] pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(to right, var(--garis) 1px, transparent 1px),
              linear-gradient(to bottom, var(--garis) 1px, transparent 1px)
            `,
            backgroundSize: '24px 24px',
          }}
          aria-hidden="true"
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-[var(--r-kontrol)] bg-[var(--biru-tinta)] text-white shadow-xs">
            <BookOpen size={22} aria-hidden="true" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight text-[var(--tinta)]">
              AI Study Partner
            </span>
            <span className="block text-xs font-medium text-[var(--tinta-redup)] tracking-wider uppercase">
              LMS Cerdas Mahasiswa
            </span>
          </div>
        </div>

        {/* Kutipan & Stabilo Penanda */}
        <div className="relative z-10 my-auto max-w-lg space-y-6">
          <div className="space-y-3">
            <span className="inline-block text-xs font-mono font-medium text-[var(--tinta-redup)] uppercase tracking-widest">
              Buku Catatan Digital Anda
            </span>
            <blockquote className="font-serif text-2xl lg:text-3xl font-medium leading-snug text-[var(--tinta)]">
              &ldquo;{quote}&rdquo;
            </blockquote>
          </div>

          <div className="pt-2">
            <Highlight tone="kuning" className="text-sm px-2.5 py-1">
              {highlightText}
            </Highlight>
          </div>
        </div>

        {/* Footer Kolom Kiri */}
        <div className="relative z-10 text-xs text-[var(--tinta-redup)] flex items-center justify-between border-t border-[var(--garis)]/60 pt-4">
          <span>Dirancang untuk mahasiswa perguruan tinggi</span>
          <span className="font-mono text-xs">v1.0</span>
        </div>
      </div>

      {/* Kolom Kanan: Area Formulir Interaktif */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-16 max-w-xl mx-auto w-full">
        {/* Header Mobile Brand */}
        <div className="md:hidden flex items-center gap-2.5 mb-8">
          <div className="flex h-9 w-9 items-center justify-center rounded-[var(--r-kontrol)] bg-[var(--biru-tinta)] text-white shadow-xs">
            <BookOpen size={20} aria-hidden="true" />
          </div>
          <div>
            <span className="block text-sm font-bold text-[var(--tinta)]">AI Study Partner</span>
            <span className="block text-xs text-[var(--tinta-redup)] uppercase tracking-wider">
              LMS Cerdas Mahasiswa
            </span>
          </div>
        </div>

        {/* Heading Halaman */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--tinta)]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 text-sm text-[var(--tinta-redup)] leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {/* Konten Form */}
        <div className="rounded-[var(--r-panel)] border border-[var(--garis)] bg-[var(--halaman)] p-6 sm:p-8 shadow-xs">
          {children}
        </div>
      </div>
    </div>
  );
}
