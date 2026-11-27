import { z } from 'zod'

const MAX_PAGE_CONTEXT_BYTES = 64 * 1024 // 64 KB

export const PageContextSchema = z.object({
  route: z.string().max(500).default('/'),
  title: z.string().max(200).optional(),
  course_id: z.string().uuid().optional(),
  active_tab: z.string().max(100).optional(),
  content_summary: z.string().max(MAX_PAGE_CONTEXT_BYTES).optional(),
  digest: z.string().max(2000).optional(),
  snapshot_text: z.string().max(MAX_PAGE_CONTEXT_BYTES).optional(),
  snapshot_id: z.string().max(100).optional(),
  baseline_id: z.string().max(100).optional(),
  is_delta: z.boolean().optional(),
})

export type PageContextInput = z.infer<typeof PageContextSchema>

/**
 * Peta rute statis aplikasi untuk menghemat token snapshot (§7.4 / OPT-B03).
 */
export const STATIC_ROUTE_MAP =
  'rute: /dasbor /pustaka /ruang-kerja /catatan /perencana /tugas /kuis /agen /riwayat /notifikasi /profil /pengaturan'

/**
 * Modul instruksi UI on-demand (≤ 300 token) untuk OPT-B12.
 */
export const UI_LEGEND_MODULE = `
UI BRIDGE LEGEND & RULES:
* terpilih/tercentang · ! destruktif (butuh izin pengguna) · ⛔ terlindung (tak bisa disentuh) · ✗ nonaktif
@eN = elemen halaman · T1/S2/M3… = entitas aplikasi (pakai alias ini pada tool data)
Peran: btn (button), lnk (link), tb (input teks), ta (textarea), sel (select), cmb (combobox), cb (checkbox), sw (switch), rd (radio), tab, mi (menuitem), opt, sld (slider).
Gunakan ui_batch([op]) untuk menjalankan berantai hingga 8 aksi di antarmuka klien dalam satu giliran.
`.trim()

/**
 * Sanitasi dan validasi page_context dari klien (§5.2 & OPT-B01/B02/B03/B04/B06).
 * - OPT-B02: Mode digestOnly menghasilkan digest ringkas (±100 token) jika guard menyatakan tidak butuh snapshot halaman.
 * - Format kompak teks pohon aksesibilitas.
 * - Membungkus teks snapshot ke dalam tag <untrusted> agar model
 *   memperlakukannya murni sebagai data pasif (Hard Rule #6).
 */
export function sanitizeAndFormatPageContext(
  rawContext?: unknown,
  options?: { digestOnly?: boolean }
): string | null {
  if (!rawContext) return null

  const parseResult = PageContextSchema.safeParse(rawContext)
  if (!parseResult.success) {
    return null
  }

  const {
    route,
    title,
    course_id,
    active_tab,
    content_summary,
    digest,
    snapshot_text,
    is_delta,
  } = parseResult.data

  // OPT-B02: Jika digestOnly, hasilkan digest ringkas satu baris (±30-80 token)
  if (options?.digestOnly) {
    const digestText =
      digest ||
      `@halaman ${route} "${title || 'Tanpa Judul'}" ${active_tab ? `· tab=${active_tab}` : ''} ${course_id ? `· course=${course_id}` : ''} · modal=tidak · fokus=- · sel=""`
    return `<untrusted type="page_digest">\n${digestText}\n</untrusted>`
  }

  // Jika klien sudah mengirim snapshot_text kompak (OPT-B01/OPT-B06)
  if (snapshot_text) {
    let cleanSnapshot = snapshot_text
      .replace(/password[:=]\s*\S+/gi, '[MASKED]')
      .replace(/<input[^>]*type=["']password["'][^>]*>/gi, '')

    if (Buffer.byteLength(cleanSnapshot, 'utf-8') > MAX_PAGE_CONTEXT_BYTES) {
      cleanSnapshot =
        cleanSnapshot.slice(0, MAX_PAGE_CONTEXT_BYTES - 200) + '... [snapshot dipotong]'
    }

    const typeAttr = is_delta ? 'page_delta' : 'page_snapshot'
    return `<untrusted type="${typeAttr}" route="${route}">\n${cleanSnapshot.trim()}\n</untrusted>`
  }

  // Fallback format jika klien mengirim content_summary
  let cleanSummary = content_summary || ''
  cleanSummary = cleanSummary
    .replace(/<input[^>]*>/gi, '')
    .replace(/<button[^>]*>.*?<\/button>/gi, '')
    .replace(/<form[^>]*>.*?<\/form>/gi, '')
    .replace(/password[:=]\s*\S+/gi, '[MASKED]')

  const metadataPrefix = `Route: ${route}\n${title ? `Judul: ${title}\n` : ''}${course_id ? `Course ID: ${course_id}\n` : ''}${active_tab ? `Tab: ${active_tab}\n` : ''}`
  const remainingBudget =
    MAX_PAGE_CONTEXT_BYTES - Buffer.byteLength(metadataPrefix, 'utf-8') - 200

  if (Buffer.byteLength(cleanSummary, 'utf-8') > remainingBudget) {
    cleanSummary =
      cleanSummary.slice(0, Math.max(0, remainingBudget)) + '... [konten halaman dipotong]'
  }

  const formattedData = `${metadataPrefix}\nIsi Teks Halaman:\n${cleanSummary.trim() || '(Tidak ada konten teks spesifik)'}`
  return `<untrusted type="page_context" route="${route}">\n${formattedData}\n</untrusted>`
}
