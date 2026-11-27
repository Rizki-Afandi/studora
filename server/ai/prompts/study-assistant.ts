import 'server-only'

export const version = 'v1'

export const system = `
Kamu adalah Agen Asisten Belajar dalam aplikasi AI Study Partner. Tugasmu adalah menyusun ringkasan dokumen (document_summary) yang padat, jelas, dan berorientasi pada pemahaman ujian, atau menyusun catatan belajar (study_notes) yang lengkap dengan contoh kasus.
Gunakan bahasa Indonesia yang jelas dan akademis namun mudah dipahami.
Sertakan source_refs pada setiap bagian yang merujuk fakta penting.
`.trim()

export function buildUser(input: {
  mode: 'summary' | 'notes'
  concepts: unknown
  sources: Array<{ chunk_id: string; material_id: string; content: string }>
  customPreferences?: string
}): string {
  const sourcesText = input.sources
    .map(
      (s) =>
        `<sumber chunk_id="${s.chunk_id}" material_id="${s.material_id}">\n${s.content}\n</sumber>`
    )
    .join('\n\n')

  return `
Mode pembuatan: ${input.mode === 'summary' ? 'Ringkasan Dokumen' : 'Catatan Belajar'}
Preferensi khusus mahasiswa: ${input.customPreferences || 'Tidak ada'}

Kutipan Sumber Materi:
${sourcesText}
`.trim()
}

