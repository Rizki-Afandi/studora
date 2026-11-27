/**
 * Parser Bahasa Alami Indonesia untuk Tambah Cepat Tugas (Pola P-19)
 * Mem-parsing frasa bahasa Indonesia ke pratinjau tugas:
 * Judul, Tanggal jatuh tempo, Jam, dan Prioritas.
 */

export interface ParsedTaskPreview {
  title: string
  dueAt: Date | null
  dueAtFormatted: string | null
  priority: 'low' | 'medium' | 'high'
  confidence: boolean
}

export function parseNaturalTaskInput(input: string): ParsedTaskPreview {
  const trimmed = input.trim()
  if (!trimmed) {
    return {
      title: '',
      dueAt: null,
      dueAtFormatted: null,
      priority: 'medium',
      confidence: false,
    }
  }

  let text = trimmed
  let priority: 'low' | 'medium' | 'high' = 'medium'

  // 1. Ekstrak prioritas
  if (/\b(prioritas tinggi|penting|urgent|segera)\b/i.test(text)) {
    priority = 'high'
    text = text.replace(/\b(prioritas tinggi|penting|urgent|segera)\b/gi, '').trim()
  } else if (/\b(prioritas rendah|santai)\b/i.test(text)) {
    priority = 'low'
    text = text.replace(/\b(prioritas rendah|santai)\b/gi, '').trim()
  }

  // 2. Ekstrak Jam (mis. 17.00, 17:00, jam 9, jam 9 malam, malam, pagi, siang, sore)
  let hour = 23
  let minute = 59
  let hasTime = false

  const timeMatch = text.match(/\b(?:jam\s+)?([0-1]?[0-9]|2[0-3])[:.]([0-5][0-9])\b/i)
  if (timeMatch) {
    hour = parseInt(timeMatch[1], 10)
    minute = parseInt(timeMatch[2], 10)
    hasTime = true
    text = text.replace(timeMatch[0], '').trim()
  } else {
    const simpleHourMatch = text.match(/\bjam\s+([1-9]|1[0-2])(?:\s*(pagi|siang|sore|malam))?\b/i)
    if (simpleHourMatch) {
      let h = parseInt(simpleHourMatch[1], 10)
      const period = simpleHourMatch[2]?.toLowerCase()
      if (period === 'malam' && h < 12) h += 12
      if (period === 'siang' && h < 12) h += 12
      if (period === 'sore' && h < 12) h += 12
      hour = h
      minute = 0
      hasTime = true
      text = text.replace(simpleHourMatch[0], '').trim()
    } else if (/\bmalam\b/i.test(text)) {
      hour = 20
      minute = 0
      hasTime = true
      text = text.replace(/\bmalam\b/gi, '').trim()
    } else if (/\bpagi\b/i.test(text)) {
      hour = 9
      minute = 0
      hasTime = true
      text = text.replace(/\bpagi\b/gi, '').trim()
    } else if (/\bsore\b/i.test(text)) {
      hour = 16
      minute = 0
      hasTime = true
      text = text.replace(/\bsore\b/gi, '').trim()
    } else if (/\bsiang\b/i.test(text)) {
      hour = 13
      minute = 0
      hasTime = true
      text = text.replace(/\bsiang\b/gi, '').trim()
    }
  }

  // 3. Ekstrak Tanggal
  const now = new Date()
  let targetDate: Date | null = null

  // A. Besok
  if (/\bbesok\b/i.test(text)) {
    targetDate = new Date(now)
    targetDate.setDate(now.getDate() + 1)
    text = text.replace(/\bbesok\b/gi, '').trim()
  }
  // B. Lusa
  else if (/\blusa\b/i.test(text)) {
    targetDate = new Date(now)
    targetDate.setDate(now.getDate() + 2)
    text = text.replace(/\blusa\b/gi, '').trim()
  }
  // C. Hari ini
  else if (/\bhari ini\b/i.test(text)) {
    targetDate = new Date(now)
    text = text.replace(/\bhari ini\b/gi, '').trim()
  }
  // D. Nama Hari (Senin - Minggu)
  else {
    const dayMap: Record<string, number> = {
      minggu: 0,
      senin: 1,
      selasa: 2,
      rabu: 3,
      kamis: 4,
      jumat: 5,
      "jum'at": 5,
      sabtu: 6,
    }

    const dayRegex = /\b(senin|selasa|rabu|kamis|jumat|jum\'at|sabtu|minggu)(?:\s+depan)?\b/i
    const dayMatch = text.match(dayRegex)

    if (dayMatch) {
      const dayName = dayMatch[1].toLowerCase()
      const isNextWeek = dayMatch[0].toLowerCase().includes('depan')
      const targetDay = dayMap[dayName]

      if (targetDay !== undefined) {
        targetDate = new Date(now)
        const currentDay = now.getDay()
        let diff = targetDay - currentDay
        if (diff <= 0 || isNextWeek) {
          diff += 7
        }
        targetDate.setDate(now.getDate() + diff)
        text = text.replace(dayMatch[0], '').trim()
      }
    }
    // E. Pola tanggal tanggal & bulan (misal "28 nov", "25 oktober", "tgl 15")
    else {
      const dateMonthMatch = text.match(/\b(?:tgl\s+)?(\d{1,2})\s*(jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des|januari|februari|maret|april|juni|juli|agustus|september|oktober|november|desember)?\b/i)
      if (dateMonthMatch && dateMonthMatch[1]) {
        const dayNum = parseInt(dateMonthMatch[1], 10)
        targetDate = new Date(now)
        targetDate.setDate(dayNum)
        text = text.replace(dateMonthMatch[0], '').trim()
      }
    }
  }

  // Pasang jam & menit ke targetDate
  if (targetDate) {
    targetDate.setHours(hour, minute, 0, 0)
  }

  // Bersihkan sisa kata penghubung di judul
  text = text
    .replace(/^[-–—:,.\s]+|[-–—:,.\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  const cleanTitle = text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Tugas Baru'

  const dueAtFormatted = targetDate
    ? targetDate.toLocaleDateString('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: hasTime ? '2-digit' : undefined,
        minute: hasTime ? '2-digit' : undefined,
      })
    : null

  return {
    title: cleanTitle,
    dueAt: targetDate,
    dueAtFormatted,
    priority,
    confidence: targetDate !== null,
  }
}
