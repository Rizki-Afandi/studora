'use client'

import React from 'react'
import { Target } from 'lucide-react'

interface TargetRingProps {
  currentMinutes: number
  targetMinutes?: number
  size?: number
  strokeWidth?: number
}

export function TargetRing({
  currentMinutes,
  targetMinutes = 600, // 10 jam per minggu default
  size = 140,
  strokeWidth = 12,
}: TargetRingProps) {
  const percentage = Math.min(100, Math.round((currentMinutes / targetMinutes) * 100))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (percentage / 100) * circumference

  const currentHours = Math.round((currentMinutes / 60) * 10) / 10
  const targetHours = Math.round((targetMinutes / 60) * 10) / 10

  return (
    <div
      data-ai-entity="target-ring"
      className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] flex flex-col items-center justify-between"
    >
      <div className="w-full flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-[var(--biru-tinta)]" />
          <h2 className="text-sm font-semibold text-[var(--tinta)]">Cincin Target Mingguan</h2>
        </div>
        <span className="text-xs font-semibold px-2 py-0.5 rounded-[var(--r-pil)] bg-[var(--kertas)] text-[var(--tosca)]">
          {percentage >= 100 ? 'Tercapai' : 'Sedang Berjalan'}
        </span>
      </div>

      <div className="relative flex items-center justify-center my-3" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="var(--garis)"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="var(--tosca)"
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        </svg>

        {/* Center Text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold text-[var(--tinta)] tabular-nums">{percentage}%</span>
          <span className="text-xs text-[var(--tinta-redup)] uppercase tracking-wider font-medium">Target</span>
        </div>
      </div>

      <div className="w-full pt-2 border-t border-[var(--garis)] flex items-center justify-between text-xs">
        <span className="text-[var(--tinta-redup)]">
          Tercapai: <strong className="text-[var(--tinta)] tabular-nums">{currentHours} jam</strong>
        </span>
        <span className="text-[var(--tinta-redup)]">
          Target: <strong className="text-[var(--tinta)] tabular-nums">{targetHours} jam</strong>
        </span>
      </div>
    </div>
  )
}
