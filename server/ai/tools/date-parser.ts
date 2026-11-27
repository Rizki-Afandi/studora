/**
 * Parser Tanggal Relatif Bahasa Indonesia untuk Asisten Belajar AI
 * Mendukung ekspresi: hari ini, besok, lusa, X hari lagi, minggu depan,
 * nama hari (senin depan, jumat ini), penunjuk jam/waktu (pagi, siang, sore, malam),
 * dan format kalender Indonesia.
 */

const DAY_NAMES: Record<string, number> = {
  minggu: 0,
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  sabtu: 6,
}

const NUMBER_WORDS: Record<string, number> = {
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
  duabelas: 12,
  seminggu: 7,
  sebulan: 30,
}

const MONTH_NAMES: Record<string, number> = {
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,
}

export interface ParsedDateResult {
  date: Date
  isoString: string
  confidence: number
  hasTime: boolean
  matchedPattern: string
}

export function parseIndonesianRelativeDate(
  input: string,
  baseDate: Date = new Date()
): ParsedDateResult | null {
  const text = input.toLowerCase().trim()
  const target = new Date(baseDate.getTime())
  let hasTime = false
  let matchedPattern = ''
  const confidence = 0.95

  // 1. Ekstraksi Waktu / Jam jika disebutkan
  // Contoh: jam 14.30, pukul 09:00, jam 8 malam, jam 3 sore, pagi, siang, sore, malam
  let hour = 17 // Default due_at sore jika tidak disebutkan jamnya
  let minute = 0

  const timeMatch = text.match(/(?:jam|pukul)\s*(\d{1,2})(?:[:.](\d{2}))?(?:\s*(pagi|siang|sore|malam))?/i)
  if (timeMatch) {
    hasTime = true
    let h = parseInt(timeMatch[1], 10)
    const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0
    const period = timeMatch[3]?.toLowerCase()

    if (period === 'malam' && h < 12) h += 12
    if (period === 'sore' && h < 12 && h <= 6) h += 12
    if (period === 'siang' && h < 11) h += 12

    hour = h
    minute = m
  } else if (text.includes('pagi')) {
    hour = 9
    minute = 0
    hasTime = true
  } else if (text.includes('siang')) {
    hour = 13
    minute = 0
    hasTime = true
  } else if (text.includes('sore')) {
    hour = 16
    minute = 0
    hasTime = true
  } else if (text.includes('tengah malam')) {
    hour = 23
    minute = 59
    hasTime = true
  } else if (text.includes('malam')) {
    hour = 20
    minute = 0
    hasTime = true
  }

  // 2. Evaluasi Ekspresi Tanggal Relatif

  // A. Hari ini / sekarang / nanti malam / malam ini / tengah malam ini
  if (/\b(hari ini|sekarang|today|nanti\s*malam|malam\s*ini|siang\s*ini|pagi\s*ini|sore\s*ini|tengah\s*malam\s*ini)\b/i.test(text)) {
    matchedPattern = 'today'
    target.setHours(hour, minute, 0, 0)
    return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
  }

  // B. Besok
  if (/\bbesok\b/i.test(text)) {
    matchedPattern = 'tomorrow'
    target.setDate(target.getDate() + 1)
    target.setHours(hour, minute, 0, 0)
    return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
  }

  // C. Lusa
  if (/\blusa\b/i.test(text)) {
    matchedPattern = 'day_after_tomorrow'
    target.setDate(target.getDate() + 2)
    target.setHours(hour, minute, 0, 0)
    return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
  }

  // D. Kemarin
  if (/\bkemarin\b/i.test(text)) {
    matchedPattern = 'yesterday'
    target.setDate(target.getDate() - 1)
    target.setHours(hour, minute, 0, 0)
    return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
  }

  // E. N hari lagi / N hari ke depan (misal: "3 hari lagi", "tiga hari lagi")
  const daysOffsetMatch = text.match(/(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s*hari\s*(?:lagi|ke\s*depan)/i)
  if (daysOffsetMatch) {
    const rawNum = daysOffsetMatch[1].toLowerCase()
    const n = NUMBER_WORDS[rawNum] ?? parseInt(rawNum, 10)
    if (!isNaN(n)) {
      matchedPattern = 'n_days_later'
      target.setDate(target.getDate() + n)
      target.setHours(hour, minute, 0, 0)
      return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
    }
  }

  // F. N minggu lagi / minggu depan (misal: "minggu depan", "dua minggu lagi", "seminggu lagi")
  if (!/\bhari\s+minggu\b/i.test(text) && (/\bseminggu\s*(?:lagi|ke\s*depan)\b/i.test(text) || /\bminggu\s*depan\b/i.test(text))) {
    matchedPattern = 'next_week'
    target.setDate(target.getDate() + 7)
    target.setHours(hour, minute, 0, 0)
    return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
  }

  const weeksOffsetMatch = text.match(/(\d+|dua|tiga|empat)\s*minggu\s*(?:lagi|ke\s*depan)/i)
  if (weeksOffsetMatch) {
    const rawNum = weeksOffsetMatch[1].toLowerCase()
    const n = NUMBER_WORDS[rawNum] ?? parseInt(rawNum, 10)
    if (!isNaN(n)) {
      matchedPattern = 'n_weeks_later'
      target.setDate(target.getDate() + n * 7)
      target.setHours(hour, minute, 0, 0)
      return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
    }
  }

  // G. Akhir pekan ini (Sabtu terdekat)
  if (/\bakhir\s*pekan\s*(?:ini)?\b/i.test(text) || /\bweekend\b/i.test(text)) {
    matchedPattern = 'this_weekend'
    const curDay = target.getDay()
    const daysUntilSaturday = (6 - curDay + 7) % 7 || 7
    target.setDate(target.getDate() + daysUntilSaturday)
    target.setHours(hour, minute, 0, 0)
    return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
  }

  // H. Nama hari tertentu (misal: "Senin depan", "Jumat ini", "hari Rabu")
  const dayNameMatch = text.match(/\b(?:hari\s+)?(senin|selasa|rabu|kamis|jumat|sabtu|minggu)\s*(depan|ini)?\b/i)
  if (dayNameMatch) {
    const targetDayName = dayNameMatch[1].toLowerCase()
    const isNext = dayNameMatch[2]?.toLowerCase() === 'depan'
    const targetDayIdx = DAY_NAMES[targetDayName]

    if (targetDayIdx !== undefined) {
      matchedPattern = 'day_of_week'
      const curDay = target.getDay()
      let diff = targetDayIdx - curDay
      if (diff <= 0 || isNext) {
        diff += 7
      }
      target.setDate(target.getDate() + diff)
      target.setHours(hour, minute, 0, 0)
      return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
    }
  }

  // I. N bulan lagi / bulan depan
  if (/\bbulan\s*depan\b/i.test(text) || /\bsebulan\s*(?:lagi|ke\s*depan)\b/i.test(text)) {
    matchedPattern = 'next_month'
    target.setMonth(target.getMonth() + 1)
    target.setHours(hour, minute, 0, 0)
    return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
  }

  // J. Akhir bulan ini
  if (/\bakhir\s*bulan\s*(?:ini)?\b/i.test(text)) {
    matchedPattern = 'end_of_month'
    // Hari terakhir bulan berjalan
    target.setMonth(target.getMonth() + 1, 0)
    target.setHours(hour, minute, 0, 0)
    return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
  }

  // K. Tanggal spesifik dengan nama bulan (misal: "15 November 2026", "20 Des", "tgl 10 Mei")
  const specificDateMatch = text.match(/(?:tanggal|tgl)?\s*(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)(?:\s+(\d{4}))?/i)
  if (specificDateMatch) {
    const day = parseInt(specificDateMatch[1], 10)
    const month = MONTH_NAMES[specificDateMatch[2].toLowerCase()]
    const year = specificDateMatch[3] ? parseInt(specificDateMatch[3], 10) : target.getFullYear()

    if (month !== undefined && day >= 1 && day <= 31) {
      matchedPattern = 'specific_date_with_month'
      target.setFullYear(year, month, day)
      target.setHours(hour, minute, 0, 0)
      return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
    }
  }

  // L. Format tanggal numerik (DD/MM/YYYY atau DD-MM-YYYY)
  const ddmmyyyyMatch = text.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/i)
  if (ddmmyyyyMatch) {
    const d = parseInt(ddmmyyyyMatch[1], 10)
    const m = parseInt(ddmmyyyyMatch[2], 10) - 1
    const y = parseInt(ddmmyyyyMatch[3], 10)
    matchedPattern = 'numeric_date'
    target.setFullYear(y, m, d)
    target.setHours(hour, minute, 0, 0)
    return { date: target, isoString: target.toISOString(), confidence, hasTime, matchedPattern }
  }

  return null
}
