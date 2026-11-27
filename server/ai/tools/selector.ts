/**
 * Tool Selection Classifier & Intent Resolver
 * Memetakan intensi pengguna ke tool spesifik berdasarkan katalog §8.
 */

export function selectToolForQuery(query: string): string {
  const q = query.toLowerCase().trim()

  // 1. Ekstraksi Tugas dari Silabus / Dokumen
  if (
    (/\b(ekstrak|ambil|deteksi)\b/i.test(q) && /\b(tugas|tenggat|ujian|deadline|pr|tanggal\s*penting)\b/i.test(q) && /\b(silabus|materi|dokumen|file)\b/i.test(q)) ||
    /\bextract_tasks_from_material\b/i.test(q)
  ) {
    return 'extract_tasks_from_material'
  }

  // 2. Proposal Jadwal Belajar
  if (
    (/\b(jadwal|slot|jam)\s+belajar\b/i.test(q) && /\b(usulan|rancang|buatkan|atur|propose)\b/i.test(q)) ||
    /\bpropose_study_slots\b/i.test(q)
  ) {
    return 'propose_study_slots'
  }

  // 3. Workflow Management
  if (
    (/\b(setujui|menyetujui|setuju|approve)\b/i.test(q) && /\b(rencana|plan|langkah|alur\s*kerja|workflow)\b/i.test(q)) ||
    /\bapprove_workflow_plan\b/i.test(q)
  ) {
    return 'approve_workflow_plan'
  }

  if (
    (/\b(simpan|save)\b/i.test(q) && (/\b(hasil|artefak|seluruh\s+hasil)\b/i.test(q) || (/\bringkasan\b/i.test(q) && /\bkuis\b/i.test(q)))) ||
    /\bsave_workflow_results\b/i.test(q)
  ) {
    return 'save_workflow_results'
  }

  if (
    (/\b(mulai|jalankan|start)\b/i.test(q) && /\b(alur\s*kerja|workflow)\b/i.test(q)) ||
    /\bstart_workflow\b/i.test(q)
  ) {
    return 'start_workflow'
  }

  // 4. Simpan Jawaban Chat Sebagai Catatan
  if (
    /\b(simpan|jadikan)\b/i.test(q) &&
    /\b(jawaban|penjelasan|ringkasan\s+chat|poin-poin)\b/i.test(q) &&
    /\b(catatan|note)\b/i.test(q)
  ) {
    return 'save_chat_answer_as_note'
  }

  // 5. Task CRUD
  // A. Bulk Delete
  if (
    (/\b(hapus|bersihkan)\b/i.test(q) && /\b(semua\s+tugas|sekaligus|daftar\s+tugas|\d+\s+tugas)\b/i.test(q)) ||
    /\bdelete_tasks_bulk\b/i.test(q)
  ) {
    return 'delete_tasks_bulk'
  }

  // B. Single Delete Task
  if (
    (/\b(hapus|buang)\b/i.test(q) && /\btugas\b/i.test(q)) ||
    /\bdelete_task\b/i.test(q)
  ) {
    return 'delete_task'
  }

  // C. Update Task
  if (
    (/\b(ubah|ganti|tandai|perpanjang|selesai)\b/i.test(q) && /\btugas\b/i.test(q)) ||
    /\bupdate_task\b/i.test(q)
  ) {
    return 'update_task'
  }

  // D. Create Task
  if (
    (/\b(buatkan|buat|tambahkan|catat|bikin)\b/i.test(q) && /\b(tugas|to-do|pr)\b/i.test(q)) ||
    /\bcreate_task\b/i.test(q)
  ) {
    return 'create_task'
  }

  // 6. RAG / Materials
  // A. Read Material
  if (
    (/\b(baca|baca\s+isi|kutip|tampilkan\s+isi)\b/i.test(q) && /\b(materi|dokumen|bab|slide|buku)\b/i.test(q)) ||
    /\bread_material\b/i.test(q)
  ) {
    return 'read_material'
  }

  // B. Search Materials
  if (
    (/\b(cari|temukan|apakah\s+ada)\b/i.test(q) && /\b(materi|dokumen|catatan|slide)\b/i.test(q)) ||
    /\bsearch_materials\b/i.test(q)
  ) {
    return 'search_materials'
  }

  // 7. UI Bridge Tools
  // A. UI Navigate
  if (
    /\b(buka\s+halaman|navigasikan|bawa\s+saya\s+ke)\b/i.test(q) ||
    /\bui_navigate\b/i.test(q)
  ) {
    return 'ui_navigate'
  }

  // B. UI Click
  if (
    /\b(klik|tekan)\s+tombol\b/i.test(q) ||
    /\bklik\s+tab\b/i.test(q) ||
    /\bui_click\b/i.test(q)
  ) {
    return 'ui_click'
  }

  // C. UI Type
  if (
    /\b(isikan|ketik\s+teks|ketikkan)\b/i.test(q) ||
    /\bui_type\b/i.test(q)
  ) {
    return 'ui_type'
  }

  // 8. Ask User
  if (
    /\b(tanyakan\s+kepada\s+saya|konfirmasi\s+pilihan)\b/i.test(q) ||
    /\bask_user\b/i.test(q)
  ) {
    return 'ask_user'
  }

  // 9. Tidak memerlukan tool (Penjelasan materi, diskusi konsep, penolakan out-of-scope)
  return 'none'
}
