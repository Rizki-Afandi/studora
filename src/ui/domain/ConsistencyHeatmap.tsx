'use client'

import React from 'react'
import { Activity } from 'lucide-react'

interface HeatmapDay {
  date: string
  minutes: number
}

interface ConsistencyHeatmapProps {
  days?: HeatmapDay[]
  weeksCount?: number
}

export function ConsistencyHeatmap({
  days = [],
  weeksCount = 12,
}: ConsistencyHeatmapProps) {
  // Bangun grid 12 minggu ke belakang sampai hari ini
  const totalDays = weeksCount * 7
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Buat map dari data yang masuk
  const minuteMap: Record<string, number> = {}
  for (const d of days) {
    minuteMap[d.date] = d.minutes
  }

  // Cari hari Senin terakhir (atau hari ini)
  const gridCells: { dateStr: string; dayIndex: number; minutes: number }[] = []
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    const dateStr = d.toISOString().slice(0, 10)
    gridCells.push({
      dateStr,
      dayIndex: (d.getDay() + 6) % 7, // 0 = Senin, 6 = Minggu
      minutes: minuteMap[dateStr] || 0,
    })
  }

  // Dapatkan level warna (0 - 3)
  const getColorClass = (minutes: number) => {
    if (minutes === 0) return 'bg-[var(--kertas)] border border-[var(--garis)]/50'
    if (minutes <= 30) return 'bg-[var(--tosca)]/25 border border-[var(--tosca)]/30'
    if (minutes <= 60) return 'bg-[var(--tosca)]/60 border border-[var(--tosca)]/70'
    return 'bg-[var(--tosca)] border border-[var(--tosca)]'
  }

  const dayLabels = ['Sen', '', 'Rab', '', 'Jum', '', 'Min']

  return (
    <div
      data-ai-entity="consistency-heatmap"
      className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] flex flex-col justify-between"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[var(--biru-tinta)]" />
          <h2 className="text-sm font-semibold text-[var(--tinta)]">Konsistensi 12 Minggu</h2>
        </div>
        <span className="text-xs text-[var(--tinta-redup)]">Buku Catatan Belajar</span>
      </div>

      <div className="flex items-start gap-2 overflow-x-auto pb-1">
        {/* Label Hari */}
        <div className="grid grid-rows-7 gap-1 text-xs text-[var(--tinta-redup)] pr-1 font-medium select-none">
          {dayLabels.map((lbl, idx) => (
            <div key={idx} className="h-3.5 flex items-center">
              {lbl}
            </div>
          ))}
        </div>

        {/* Grid Kotak-kotak (7 baris x 12 kolom) */}
        <div className="grid grid-rows-7 grid-flow-col gap-1">
          {gridCells.map((cell, idx) => (
            <div
              key={idx}
              className={`w-3.5 h-3.5 rounded-[2px] transition-colors cursor-pointer ${getColorClass(
                cell.minutes
              )}`}
              title={`${cell.dateStr}: ${cell.minutes} menit belajar`}
            />
          ))}
        </div>
      </div>

      {/* Legenda Ketenangan (Bukan merah penghukum) */}
      <div className="mt-3 pt-2 border-t border-[var(--garis)] flex items-center justify-between text-xs text-[var(--tinta-redup)]">
        <span>Menit belajar harian</span>
        <div className="flex items-center gap-1.5">
          <span className="text-xs">Tenang</span>
          <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--kertas)] border border-[var(--garis)]/50" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--tosca)]/25" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--tosca)]/60" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--tosca)]" />
          <span className="text-xs">Aktif</span>
        </div>
      </div>
    </div>
  )
}
