import React from 'react';
import { cn } from '@/lib/utils';

export interface DraftFrameProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  label?: string;
  isDraft?: boolean;
}

/**
 * DraftFrame (Garis Putus-Putus Usulan AI)
 * Sesuai prinsip FP-3 & Lampiran D frontend-spec.md:
 * Garis putus-putus menandakan usulan AI yang BELUM disetujui pengguna.
 * Wajib disertai label teks "Usulan" atau "Draf".
 */
export function DraftFrame({
  children,
  label = 'Usulan — Menunggu Persetujuan',
  isDraft = true,
  className,
  ...props
}: DraftFrameProps) {
  if (!isDraft) {
    return <div className={cn('rounded-[var(--r-panel)] border border-[var(--garis)]', className)} {...props}>{children}</div>;
  }

  return (
    <div
      className={cn(
        'relative rounded-[var(--r-panel)] border-[1.5px] border-dashed border-[var(--tinta-redup)]/60 bg-[var(--halaman)] p-4 transition-all',
        className
      )}
      {...props}
    >
      {label && (
        <div className="mb-2 flex items-center gap-1.5">
          <span className="inline-flex items-center rounded-[var(--r-data)] bg-[var(--kertas)] px-2 py-0.5 text-xs font-semibold tracking-wide text-[var(--tinta-redup)] uppercase border border-[var(--garis)]">
            <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[var(--tinta-redup)] animate-pulse" />
            {label}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}
