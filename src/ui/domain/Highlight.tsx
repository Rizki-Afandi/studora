import React from 'react';
import { cn } from '@/lib/utils';

export type HighlightTone = 'kuning' | 'jambu' | 'hijau';

export interface HighlightProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode;
  tone?: HighlightTone;
  accessibleLabel?: string;
}

/**
 * Highlight (Stabilo)
 * Konsep Kertas & Stabilo (frontend-spec.md §4.2):
 * - Kuning: Perhatian segera / tenggat ≤ 48 jam
 * - Jambu: Kritis / terlambat / gagal
 * - Hijau: Selesai / berhasil / siap
 * Warna tidak boleh berdiri sendiri; selalu memuat teks tinta pekat dengan kontras tinggi.
 */
export function Highlight({
  children,
  tone = 'kuning',
  accessibleLabel,
  className,
  ...props
}: HighlightProps) {
  const toneClasses = {
    kuning: 'bg-[var(--stabilo-kuning)] text-[#16213B]',
    jambu: 'bg-[var(--stabilo-jambu)] text-[#16213B]',
    hijau: 'bg-[var(--stabilo-hijau)] text-[#16213B]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[var(--r-data)] px-1.5 py-0.5 text-xs font-semibold leading-normal transition-colors',
        toneClasses[tone],
        className
      )}
      aria-label={accessibleLabel}
      {...props}
    >
      {children}
    </span>
  );
}
