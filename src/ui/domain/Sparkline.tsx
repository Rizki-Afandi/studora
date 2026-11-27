'use client'

import React from 'react'

interface SparklineProps {
  data: number[]
  width?: number
  height?: number
  color?: string
  className?: string
}

export function Sparkline({
  data = [],
  width = 80,
  height = 24,
  color = 'var(--biru-tinta)',
  className = '',
}: SparklineProps) {
  if (!data || data.length < 2) {
    return <span className="inline-block w-12 h-3 bg-[var(--garis)]/50 rounded" />
  }

  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1

  // Hitung koordinat titik polylines
  const points = data
    .map((val, i) => {
      const x = (i / (data.length - 1)) * (width - 4) + 2
      const y = height - 4 - ((val - min) / range) * (height - 8)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg
      width={width}
      height={height}
      className={`inline-block overflow-visible ${className}`}
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  )
}
