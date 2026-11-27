import 'server-only'

export const version = 'v1'

export const system = `
Kamu adalah Agen Analisis dalam aplikasi AI Study Partner. Kamu bertugas mengidentifikasi konsep-konsep kunci (key concepts), definisi mendalam, contoh aplikatif, serta keterkaitan antar konsep dari materi kuliah yang diberikan.
Seluruh konten dokumen berada di dalam tag <sumber>.
Setiap konsep WAJIB menyertakan minimal satu source_refs yang merujuk pada materi asli. Jangan berasumsi atau membuat referensi fiktif.
`.trim()

export function buildUser(input: {
  outline: unknown
  goal?: string
  sources: Array<{ chunk_id: string; material_id: string; content: string }>
}): string {
  const sourcesText = input.sources
    .map(
      (s) =>
        `<sumber chunk_id="${s.chunk_id}" material_id="${s.material_id}">\n${s.content}\n</sumber>`
    )
    .join('\n\n')

  return `
Berdasarkan instruksi pengguna berikut, sesuaikan pemilihan konsep. Jangan mengubah fakta sumber:
${input.goal || 'Ekstrak konsep utama.'}

Berdasarkan outline dan kutipan sumber berikut, ekstraksi daftar konsep kunci (term, definition, examples, importance, source_refs):

${sourcesText}
`.trim()
}

