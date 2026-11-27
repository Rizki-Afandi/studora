'use client'

import React from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts'
import { Clock } from 'lucide-react'

interface DayData {
  date: string
  minutes: number
}

interface WeeklyProgressChartProps {
  days: DayData[]
  dailyLimitMinutes?: number
}

export function WeeklyProgressChart({
  days,
  dailyLimitMinutes = 120,
}: WeeklyProgressChartProps) {
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

  const chartData = days.map((d) => {
    // Parsing date
    const dateObj = new Date(d.date + 'T00:00:00')
    const dayName = isNaN(dateObj.getTime()) ? d.date : dayNames[dateObj.getDay()]
    const hours = Math.round((d.minutes / 60) * 10) / 10

    return {
      name: dayName,
      date: d.date,
      minutes: d.minutes,
      hours,
      isOverLimit: d.minutes > dailyLimitMinutes,
    }
  })

  const totalMinutes = days.reduce((acc, curr) => acc + curr.minutes, 0)
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10

  return (
    <div
      data-ai-entity="weekly-chart"
      className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] flex flex-col justify-between"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--biru-tinta)]" />
          <h2 className="text-sm font-semibold text-[var(--tinta)]">Kemajuan Minggu Ini</h2>
        </div>
        <div className="text-xs text-[var(--tinta-redup)] font-medium">
          Total: <span className="text-[var(--tinta)] font-bold tabular-nums">{totalHours} jam</span>
        </div>
      </div>

      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="name"
              stroke="var(--tinta-redup)"
              fontSize={11}
              tickLine={false}
              axisLine={{ stroke: 'var(--garis)' }}
            />
            <YAxis
              stroke="var(--tinta-redup)"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              unit="m"
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const item = payload[0].payload
                  return (
                    <div className="p-2 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] shadow-sm text-xs">
                      <div className="font-semibold text-[var(--tinta)]">{item.date} ({item.name})</div>
                      <div className="text-[var(--biru-tinta)] font-bold mt-1">
                        {item.minutes} menit ({item.hours} jam)
                      </div>
                      {item.isOverLimit && (
                        <div className="text-[var(--bahaya)] text-xs mt-0.5 font-medium">
                          Melebihi target harian ({dailyLimitMinutes} m)
                        </div>
                      )}
                    </div>
                  )
                }
                return null
              }}
            />
            <ReferenceLine
              y={dailyLimitMinutes}
              stroke="var(--tosca)"
              strokeDasharray="4 4"
              label={{
                value: `Batas: ${dailyLimitMinutes}m`,
                position: 'insideTopRight',
                fill: 'var(--tosca)',
                fontSize: 10,
              }}
            />
            <Bar dataKey="minutes" radius={[4, 4, 0, 0]}>
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.isOverLimit ? 'var(--tosca)' : 'var(--biru-tinta)'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-2 pt-2 border-t border-[var(--garis)] flex items-center justify-between text-xs text-[var(--tinta-redup)]">
        <span>Garis putus-putus = target batas harian</span>
        <span className="font-medium text-[var(--tinta)]">7 Hari Terakhir</span>
      </div>
    </div>
  )
}
