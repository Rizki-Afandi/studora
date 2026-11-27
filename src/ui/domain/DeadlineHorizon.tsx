'use client'

import React, { useEffect, useState } from 'react'
import { Highlight } from './Highlight'
import { AlertCircle, Calendar } from 'lucide-react'

export interface DeadlineItem {
  id: string
  title: string
  course?: { name: string; color: string } | null
  due_at: string | null
  priority: string
}

interface DeadlineHorizonProps {
  deadlines: DeadlineItem[]
  onSelectDeadline?: (id: string) => void
}

export function DeadlineHorizon({ deadlines, onSelectDeadline }: DeadlineHorizonProps) {
  const [sweepActive, setSweepActive] = useState(false)
  const [currentTime] = useState(() => Date.now())

  // OPT/UX: Sapuan stabilo 600ms satu kali per sesi pada muat awal dasbor
  useEffect(() => {
    if (typeof window === 'undefined') return
    const hasSwept = sessionStorage.getItem('studora_deadline_swept')
    if (!hasSwept) {
      const startTimer = setTimeout(() => setSweepActive(true), 0)
      const timer = setTimeout(() => {
        setSweepActive(false)
        sessionStorage.setItem('studora_deadline_swept', 'true')
      }, 700)
      return () => {
        clearTimeout(startTimer)
        clearTimeout(timer)
      }
    }
  }, [])

  // Bangun 14 hari horizontal mulai hari ini
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const days: { date: Date; dateStr: string; dayLabel: string; dateNum: number; isToday: boolean }[] = []
  for (let i = 0; i < 14; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
    days.push({
      date: d,
      dateStr: d.toISOString().slice(0, 10),
      dayLabel: dayNames[d.getDay()],
      dateNum: d.getDate(),
      isToday: i === 0,
    })
  }

  // Petakan tenggat ke tanggal
  const deadlinesByDate: Record<string, DeadlineItem[]> = {}
  let nearestDeadlineId: string | null = null
  let nearestDiff = Infinity

  for (const item of deadlines) {
    if (!item.due_at) continue
    const dueDate = new Date(item.due_at)
    const dateStr = dueDate.toISOString().slice(0, 10)
    if (!deadlinesByDate[dateStr]) {
      deadlinesByDate[dateStr] = []
    }
    deadlinesByDate[dateStr].push(item)

    const diff = dueDate.getTime() - today.getTime()
    if (diff >= 0 && diff < nearestDiff) {
      nearestDiff = diff
      nearestDeadlineId = item.id
    }
  }

  return (
    <div
      data-ai-entity="deadline-horizon"
      className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)]"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[var(--biru-tinta)]" />
          <h2 className="text-sm font-semibold text-[var(--tinta)]">Cakrawala Tenggat (14 Hari)</h2>
        </div>
        <span className="text-xs text-[var(--tinta-redup)]">
          {deadlines.length} tugas menunggu
        </span>
      </div>

      {/* Baris Strip 14 Hari */}
      <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5 overflow-x-auto pb-1">
        {days.map((day) => {
          const itemsOnDay = deadlinesByDate[day.dateStr] || []
          const hasItems = itemsOnDay.length > 0
          const hasNearest = itemsOnDay.some((it) => it.id === nearestDeadlineId)

          // Hitung urgensi
          const diffHours = (day.date.getTime() - today.getTime()) / (1000 * 60 * 60)
          const isUrgent = diffHours <= 48 && diffHours >= 0 && hasItems

          return (
            <div
              key={day.dateStr}
              className={`flex flex-col items-center justify-between py-2 px-1 rounded-[var(--r-kontrol)] border text-center transition-all min-w-[42px] ${
                day.isToday
                  ? 'border-[var(--biru-tinta)] bg-[var(--kertas)] font-bold'
                  : hasItems
                  ? 'border-[var(--garis)] bg-[var(--kertas)]/50'
                  : 'border-transparent hover:border-[var(--garis)]'
              } ${hasNearest && sweepActive ? 'ring-2 ring-[var(--stabilo-kuning)] animate-pulse' : ''}`}
            >
              <span className="text-xs text-[var(--tinta-redup)]">{day.dayLabel}</span>
              <span
                className={`text-xs tabular-nums my-0.5 ${
                  day.isToday ? 'text-[var(--biru-tinta)] font-bold' : 'text-[var(--tinta)]'
                }`}
              >
                {day.dateNum}
              </span>

              {/* Titik / Indikator Tenggat */}
              <div className="h-3 flex items-center justify-center">
                {hasItems ? (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isUrgent ? 'bg-[var(--stabilo-kuning)] ring-1 ring-[var(--tinta)]' : 'bg-[var(--biru-tinta)]'
                    }`}
                    title={`${itemsOnDay.length} tugas pada ${day.dateStr}`}
                  />
                ) : (
                  <span className="w-1 h-1 rounded-full bg-[var(--garis)]" />
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Rincian Tenggat Terdekat */}
      {deadlines.length > 0 && (
        <div className="mt-3 pt-3 border-t border-[var(--garis)] flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--tinta-redup)] flex items-center gap-1 font-medium">
            <AlertCircle className="w-3.5 h-3.5 text-[var(--tosca)]" />
            Tenggat terdekat:
          </span>
          {deadlines.slice(0, 3).map((item) => {
            const dueDate = item.due_at ? new Date(item.due_at) : null
            const hoursLeft = dueDate ? Math.round((dueDate.getTime() - currentTime) / (1000 * 60 * 60)) : 999
            const isVeryUrgent = hoursLeft <= 48 && hoursLeft >= 0

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDeadline?.(item.id)}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)] hover:border-[var(--biru-tinta)] text-left cursor-pointer"
              >
                <span className="text-[var(--tinta)] font-medium truncate max-w-[150px]">
                  {item.title}
                </span>
                {isVeryUrgent ? (
                  <Highlight tone="kuning" className="text-xs px-1 py-0 font-semibold">
                    {hoursLeft <= 24 ? 'Hari ini' : 'Besok'}
                  </Highlight>
                ) : (
                  <span className="text-xs text-[var(--tinta-redup)]">
                    {dueDate?.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
