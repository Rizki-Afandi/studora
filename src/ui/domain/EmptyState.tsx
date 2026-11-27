'use client'

import React from 'react'
import Link from 'next/link'
import { Button, buttonVariants } from '../primitives/Button'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  title: string
  description: string
  actionLabel?: string
  actionHref?: string
  onAction?: () => void
  icon?: React.ReactNode
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  icon,
}: EmptyStateProps) {
  return (
    <div
      data-ai-entity="empty-state"
      className="p-8 my-4 text-center rounded-[var(--r-panel)] border border-dashed border-[var(--garis)] bg-[var(--halaman)] flex flex-col items-center justify-center max-w-lg mx-auto"
    >
      {/* Ilustrasi Geometris Buku Catatan (Kertas & Garis Tinta) */}
      {icon ? (
        <div className="w-16 h-16 rounded-full bg-[var(--kertas)] flex items-center justify-center mb-4 text-[var(--biru-tinta)]">
          {icon}
        </div>
      ) : (
        <div className="w-20 h-20 mb-4 relative flex items-center justify-center">
          <svg
            width="72"
            height="72"
            viewBox="0 0 72 72"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="text-[var(--biru-tinta)]"
            aria-hidden="true"
          >
            {/* Halaman buku catatan */}
            <rect
              x="14"
              y="10"
              width="44"
              height="52"
              rx="4"
              fill="var(--kertas)"
              stroke="var(--garis)"
              strokeWidth="2"
            />
            {/* Garis-garis buku */}
            <line x1="22" y1="24" x2="50" y2="24" stroke="var(--garis)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="22" y1="34" x2="44" y2="34" stroke="var(--garis)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="22" y1="44" x2="48" y2="44" stroke="var(--garis)" strokeWidth="1.5" strokeLinecap="round" />
            {/* Sorotan stabilo kuning pada garis pertama */}
            <rect x="20" y="21" width="24" height="6" rx="2" fill="var(--stabilo-kuning)" opacity="0.6" />
            {/* Penanda sudut / margin buku */}
            <line x1="18" y1="10" x2="18" y2="62" stroke="var(--garis)" strokeWidth="1" strokeDasharray="2 2" />
          </svg>
        </div>
      )}

      <h2 className="text-base font-semibold text-[var(--tinta)] mb-1.5">{title}</h2>
      <p className="text-xs text-[var(--tinta-redup)] max-w-sm leading-relaxed mb-5">
        {description}
      </p>

      {actionLabel && (
        <div>
          {actionHref ? (
            <Link href={actionHref} className={cn(buttonVariants({ variant: 'default', size: 'md' }), 'min-h-11')}>
                {actionLabel}
            </Link>
          ) : (
              <Button variant="default" size="md" className="min-h-11" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
