import React from 'react';
import { cn } from '@/lib/utils';
import { Sparkles } from 'lucide-react';

export interface MarginNoteProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  title?: string;
}

/**
 * MarginNote (Catatan Pinggir Asisten AI)
 * Konsep Kertas & Stabilo (frontend-spec.md §4.2, §7.1):
 * Komentar / saran Asisten AI dengan garis batas tosca di kolom pinggir (gutter).
 */
export function MarginNote({
  children,
  title = 'Catatan Asisten',
  className,
  ...props
}: MarginNoteProps) {
  return (
    <aside
      className={cn(
        'rounded-[var(--r-kontrol)] border-l-2 border-[var(--tosca)] bg-[var(--halaman)] p-3 text-xs shadow-xs',
        className
      )}
      role="note"
      {...props}
    >
      <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--tosca)]">
        <Sparkles size={14} aria-hidden="true" />
        <span>{title}</span>
      </div>
      <div className="text-[var(--tinta-redup)] leading-relaxed">{children}</div>
    </aside>
  );
}
