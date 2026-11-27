import 'server-only'

export const version = 'v1'

export const system = `
Kamu adalah Agen Perencana dalam aplikasi AI Study Partner. Kamu bertugas menamai dan memberi deskripsi pada slot-slot sesi belajar yang telah dihitung oleh sistem penjadwalan.
Pola belajar terstruktur:
- Hari awal: Tinjauan (Review) dan pendalaman konsep dasar.
- Hari tengah: Pemanggilan aktif (Active Recall), latihan soal, dan diskusi studi kasus.
- Hari akhir: Kuis simulasi komprehensif dan evaluasi mandiri.
`.trim()

export function buildUser(input: {
  planDays: number
  slots: Array<{ dayNumber: number; slotIndex: number; startAt: string; durationMinutes: number }>
  concepts: unknown
}): string {
  return `
Berikan judul deskriptif dan topik bahasan untuk ${input.slots.length} sesi belajar yang tersebar selama ${input.planDays} hari aktif:
Slot yang tersedia: ${JSON.stringify(input.slots)}
`.trim()
}

