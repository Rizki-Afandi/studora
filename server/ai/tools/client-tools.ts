import { z } from 'zod'

/**
 * Skema Tool Klien (Client Tools) untuk AI SDK (§11)
 * PERHATIKAN: Tool klien didefinisikan TANPA properti `execute` di sisi server.
 * Panggilan tool ini akan diteruskan ke browser pengguna dan dieksekusi oleh UI Bridge via onToolCall + addToolOutput.
 */

export const UiClickParameters = z.object({
  ref: z.string().describe('ID referensi stabil elemen DOM dari snapshot halaman, misalnya "ref_1"'),
  reason: z.string().optional().describe('Alasan singkat mengapa mengklik elemen ini'),
})

export const UiTypeParameters = z.object({
  ref: z.string().describe('ID referensi stabil elemen input teks atau textarea dari snapshot'),
  text: z.string().describe('Teks yang akan dimasukkan ke dalam elemen input'),
  clearBefore: z.boolean().optional().default(false).describe('Kosongkan teks yang ada sebelum mengetikkan yang baru'),
  reason: z.string().optional().describe('Alasan mengapa mengisi teks ini'),
})

export const UiNavigateParameters = z.object({
  path: z.string().describe('Path rute halaman tujuan yang terdaftar dalam allowlist (contoh: "/tasks", "/materials")'),
  reason: z.string().optional().describe('Alasan berpindah ke halaman tersebut'),
})

export const UiScrollParameters = z.object({
  direction: z.enum(['up', 'down', 'top', 'bottom']).describe('Arah pengguliran halaman atau elemen kontainer'),
  amount: z.number().optional().default(400).describe('Jumlah piksel scroll jika bukan top/bottom'),
  ref: z.string().optional().describe('ID elemen kontainer jika ingin menggulir elemen tertentu, bukan window'),
})

export const UiSelectParameters = z.object({
  ref: z.string().describe('ID referensi stabil elemen select / dropdown dari snapshot'),
  value: z.string().describe('Nilai opsi (option value) yang ingin dipilih'),
  reason: z.string().optional().describe('Alasan memilih opsi ini'),
})

export const UiGetPageSnapshotParameters = z.object({
  reason: z.string().optional().describe('Alasan meminta snapshot ulang struktur halaman'),
  scope: z.enum(['main', 'dialog', 'full']).optional().default('main').describe('Cakupan snapshot elemen'),
  mode: z.enum(['interactive', 'full']).optional().default('interactive').describe('Mode interaktif saja (-i) atau penuh'),
  delta: z.boolean().optional().default(true).describe('Apakah menginginkan delta snapshot jika ada baseline'),
})

export const UiBatchActionSchema = z.object({
  op: z.enum(['click', 'type', 'scroll', 'select', 'fill']),
  ref: z.string().optional().describe('ID referensi stabil (@eN atau ref_N)'),
  text: z.string().optional().describe('Teks untuk operasi type atau fill'),
  clearBefore: z.boolean().optional().default(false),
  find: z
    .object({
      role: z.string().optional(),
      name: z.string().optional(),
      within: z.enum(['main', 'dialog']).optional(),
    })
    .optional()
    .describe('Pencari semantik elemen saat eksekusi'),
  value: z.string().optional(),
})

export const UiBatchParameters = z.object({
  actions: z.array(UiBatchActionSchema).min(1).max(8).describe('Daftar aksi berantai berurutan (maksimal 8 per batch)'),
  stop_on_error: z.boolean().optional().default(true).describe('Hentikan eksekusi batch jika terjadi galat pada suatu aksi'),
})

export const UiFormFillParameters = z.object({
  form_ref: z.string().optional().describe('Ref elemen form atau kontainer modal'),
  values: z.record(z.string(), z.string()).describe('Pasangan nama field/data-ai-field dan nilai teks yang akan diisi'),
  submit: z.boolean().optional().default(false).describe('Kirim form secara otomatis setelah pengisian selesai'),
})

export const UiReadParameters = z.object({
  ref: z.string().optional().describe('Ref elemen yang ingin dibaca sempit'),
  scope: z.enum(['main', 'dialog', 'full']).optional().describe('Cakupan area baca jika ref tidak ditentukan'),
  kind: z.enum(['text', 'value', 'attrs']).optional().default('text').describe('Jenis data yang ingin dibaca'),
  max_chars: z.number().int().min(50).max(2000).optional().default(600).describe('Batas maksimal karakter pembacaan'),
})

export const UiFindParameters = z.object({
  query: z.string().min(1).describe('Kata kunci pencarian teks pada halaman'),
  role: z.string().optional().describe('Filter peran aksesibilitas (btn, tb, lnk, dll.)'),
  limit: z.number().int().min(1).max(10).optional().default(3).describe('Jumlah maksimal hasil yang dicari'),
})

export const AskUserParameters = z.object({
  question: z.string().describe('Pertanyaan langsung kepada pengguna untuk konfirmasi atau klarifikasi informasi'),
  options: z.array(z.string()).optional().describe('Daftar pilihan jawaban yang dapat diklik oleh pengguna'),
})

export type UiClickArgs = z.infer<typeof UiClickParameters>
export type UiTypeArgs = z.infer<typeof UiTypeParameters>
export type UiNavigateArgs = z.infer<typeof UiNavigateParameters>
export type UiScrollArgs = z.infer<typeof UiScrollParameters>
export type UiSelectArgs = z.infer<typeof UiSelectParameters>
export type UiGetPageSnapshotArgs = z.infer<typeof UiGetPageSnapshotParameters>
export type UiBatchArgs = z.infer<typeof UiBatchParameters>
export type UiFormFillArgs = z.infer<typeof UiFormFillParameters>
export type UiReadArgs = z.infer<typeof UiReadParameters>
export type UiFindArgs = z.infer<typeof UiFindParameters>
export type AskUserArgs = z.infer<typeof AskUserParameters>

/**
 * Registry Tool Klien tanpa `execute`
 */
export const CLIENT_TOOLS = {
  ui_click: {
    description: 'Klik elemen interaktif pada halaman antarmuka pengguna berdasarkan ref dari snapshot.',
    parameters: UiClickParameters,
  },
  ui_type: {
    description: 'Ketik teks ke dalam kolom input atau area teks pada antarmuka berdasarkan ref dari snapshot.',
    parameters: UiTypeParameters,
  },
  ui_navigate: {
    description: 'Berpindah rute ke halaman lain dalam aplikasi (hanya rute yang ada di allowlist).',
    parameters: UiNavigateParameters,
  },
  ui_scroll: {
    description: 'Gulir halaman atau kontainer tertentu ke atas, ke bawah, ke puncak, atau ke dasar.',
    parameters: UiScrollParameters,
  },
  ui_select: {
    description: 'Pilih opsi tertentu pada elemen dropdown/select berdasarkan ref dari snapshot.',
    parameters: UiSelectParameters,
  },
  ui_get_page_snapshot: {
    description: 'Ambil snapshot struktur pohon aksesibilitas halaman saat ini untuk melihat elemen interaktif terkini.',
    parameters: UiGetPageSnapshotParameters,
  },
  ui_batch: {
    description: 'Jalankan serangkaian aksi UI berantai (maks 8 aksi) dalam satu langkah model secara efisien di klien.',
    parameters: UiBatchParameters,
  },
  ui_form_fill: {
    description: 'Isi formulir secara otomatis berdasarkan pemetaan data-ai-field dan submit jika diminta.',
    parameters: UiFormFillParameters,
  },
  ui_read: {
    description: 'Baca teks atau atribut elemen secara sempit tanpa memerlukan snapshot seluruh halaman.',
    parameters: UiReadParameters,
  },
  ui_find: {
    description: 'Cari elemen atau teks tertentu pada indeks halaman aktif untuk menemukan ref yang relevan.',
    parameters: UiFindParameters,
  },
  ask_user: {
    description: 'Ajukan pertanyaan konfirmasi atau klarifikasi kepada pengguna jika membutuhkan data yang belum ada.',
    parameters: AskUserParameters,
  },
}

