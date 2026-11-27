import fs from 'node:fs'
import path from 'node:path'

interface FeatureEntry {
  id: string
  name: string
  ref: string
  tier: 'P0' | 'P1' | 'P2' | 'P3' | 'P4' | 'P5'
  wave: 'W0' | 'W1' | 'W2' | 'W3' | 'W4' | 'W5'
  category: string
  invariants?: string[]
}

const ALL_FEATURES: FeatureEntry[] = [
  // P0 - Fondasi, Keamanan, Akun (W0)
  { id: 'FND-01', name: 'Next.js 16 + TypeScript strict; server-only module marker', ref: 'backend §2, §4', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-02', name: 'Validasi env Zod fail-fast saat boot', ref: 'backend §4, §13.1', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-03', name: 'limits.ts, mode.ts (APP_MODE, LLM_TRUST_LEVEL, MODE_DEFAULTS)', ref: 'backend §12.6, §9.9e', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-04', name: 'Seluruh tabel spesifikasi §7 + tabel asisten §12', ref: 'backend §7, assistant §12', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-05', name: 'Migrasi kustom: pgvector, set_updated_at trigger, CHECK constraints', ref: 'backend §7.2c', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-06', name: 'check-migrations + tes parity skema', ref: 'backend §7.2d', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-07', name: 'Seed idempoten (6 agen, template sistem, institusi)', ref: 'backend Lampiran B', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-08', name: 'withUser, AppError, envelope standar, request_id', ref: 'backend §5, §8.0', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-09', name: 'Pagination cursor (created_at, id)', ref: 'backend §5', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-10', name: 'Idempotency-Key support', ref: 'backend §5', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-11', name: 'Rate limit 429 + Retry-After', ref: 'backend §12.2', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-12', name: 'GET /api/health (db, queue, storage)', ref: 'backend §8.1', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-13', name: 'Logger pino sanitasi tanpa konten prompt/dokumen', ref: 'backend §13.3', tier: 'P0', wave: 'W0', category: 'Foundation', invariants: ['I8'] },
  { id: 'FND-14', name: 'Docker compose lokal (db, pgvector, minio, mailpit)', ref: 'backend §13.2', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-15', name: 'Skrip package.json lengkap', ref: 'backend §13.2', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-16', name: 'Klien model terisolasi via adapter/combo', ref: 'backend §9.9c', tier: 'P0', wave: 'W0', category: 'Foundation', invariants: ['I11'] },
  { id: 'FND-17', name: 'smoke:ai, probe:models, trial:reset', ref: 'backend §9.9', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'FND-18', name: 'Header keamanan (CSP, nosniff, Referrer-Policy, X-Frame-Options)', ref: 'backend §12.5', tier: 'P0', wave: 'W0', category: 'Foundation' },
  { id: 'AUT-01', name: 'Daftar email + sandi (min 8 karakter)', ref: 'backend §8.1', tier: 'P0', wave: 'W0', category: 'Auth' },
  { id: 'AUT-02', name: 'Verifikasi email via token', ref: 'backend §8.1', tier: 'P0', wave: 'W0', category: 'Auth' },
  { id: 'AUT-03', name: 'Masuk, keluar, pengelolaan sesi', ref: 'backend §8.1', tier: 'P0', wave: 'W0', category: 'Auth' },
  { id: 'AUT-04', name: 'Reset kata sandi (email berbahasa Indonesia)', ref: 'backend §8.1', tier: 'P0', wave: 'W0', category: 'Auth' },
  { id: 'AUT-05', name: 'GET /institutions/lookup + SSO discovery', ref: 'backend §8.1', tier: 'P0', wave: 'W0', category: 'Auth' },
  { id: 'AUT-06', name: 'Hook registrasi profil, preferensi studi, & pengaturan pengguna', ref: 'backend §8.1', tier: 'P0', wave: 'W0', category: 'Auth' },
  { id: 'AUT-07', name: 'Cookie httpOnly/secure/sameSite=lax & validasi origin mutasi', ref: 'backend §12.1', tier: 'P0', wave: 'W0', category: 'Auth' },
  { id: 'AUT-08', name: 'SIGNUP_ALLOWLIST penegakan mode trial', ref: 'backend §9.9e', tier: 'P0', wave: 'W0', category: 'Auth', invariants: ['I13'] },
  { id: 'AUT-09', name: 'GET /config publik', ref: 'backend §8.1', tier: 'P0', wave: 'W0', category: 'Auth' },
  { id: 'ISO-01', name: 'Matriks isolasi otomatis seluruh rute /api/v1 & /assistant/*', ref: 'backend §12.1, assistant §15', tier: 'P0', wave: 'W0', category: 'Isolation', invariants: ['I1'] },
  { id: 'ISO-02', name: 'Uji isolasi dua pengguna untuk RAG & pencarian dokumen', ref: 'backend §10.2', tier: 'P0', wave: 'W0', category: 'Isolation', invariants: ['I1'] },
  { id: 'UPL-01', name: 'Allowlist MIME + ekstensi, pembersihan nama berkas, storage_key server-side', ref: 'backend §12.3', tier: 'P0', wave: 'W0', category: 'UploadSecurity', invariants: ['I7'] },
  { id: 'UPL-02', name: 'Presigned PUT verifikasi ukuran, bucket privat', ref: 'backend §12.3', tier: 'P0', wave: 'W0', category: 'UploadSecurity' },
  { id: 'UPL-03', name: 'Magic bytes validation & sanitasi berkas', ref: 'backend §12.3', tier: 'P0', wave: 'W0', category: 'UploadSecurity', invariants: ['I7'] },

  // P1 - Alur Inti (W1)
  { id: 'MAT-01', name: 'POST /materials/uploads (presigned url)', ref: 'backend §8.3', tier: 'P1', wave: 'W1', category: 'Materials' },
  { id: 'MAT-02', name: 'POST /materials/{id}/complete verifikasi unggahan', ref: 'backend §8.3', tier: 'P1', wave: 'W1', category: 'Materials' },
  { id: 'MAT-03', name: 'Ingest PDF: ekstraksi teks + chunking + embedding + tsv', ref: 'backend §10.1', tier: 'P1', wave: 'W1', category: 'Materials' },
  { id: 'MAT-04', name: 'Ingest DOCX, PPTX, TXT/MD', ref: 'backend §10.1', tier: 'P1', wave: 'W1', category: 'Materials' },
  { id: 'MAT-05', name: 'Deteksi PDF scan tanpa teks NO_EXTRACTABLE_TEXT & batas ukuran', ref: 'backend §10.1', tier: 'P1', wave: 'W1', category: 'Materials' },
  { id: 'MAT-06', name: 'Soft delete materi & proteksi MATERIAL_IN_USE saat alur kerja aktif', ref: 'backend §8.3, §7.1', tier: 'P1', wave: 'W1', category: 'Materials' },
  { id: 'WFL-01', name: 'POST /workflow-runs pembuatan rencana alur kerja deterministik', ref: 'backend §8.4, §9.3', tier: 'P1', wave: 'W1', category: 'Workflow' },
  { id: 'WFL-02', name: 'PATCH /plan, replan, & approve rencana alur kerja', ref: 'backend §8.4', tier: 'P1', wave: 'W1', category: 'Workflow', invariants: ['I12'] },
  { id: 'WFL-03', name: 'State machine alur kerja (pause, resume, cancel, retry)', ref: 'backend §9.2', tier: 'P1', wave: 'W1', category: 'Workflow' },
  { id: 'WFL-04', name: 'Orkestrasi eksekusi agen AI & pencatatan workflow_events', ref: 'backend §9.1', tier: 'P1', wave: 'W1', category: 'Workflow' },
  { id: 'WFL-05', name: 'SSE stream /events (Last-Event-ID, ping, terminal close)', ref: 'backend §9.6', tier: 'P1', wave: 'W1', category: 'Workflow' },
  { id: 'WFL-06', name: 'Token budget enforcement & watchdog pemulihan worker', ref: 'backend §9.7', tier: 'P1', wave: 'W1', category: 'Workflow', invariants: ['I10'] },
  { id: 'WFL-07', name: 'GET /results & POST /save (tinjauan flag & force save)', ref: 'backend §8.4', tier: 'P1', wave: 'W1', category: 'Workflow', invariants: ['I12'] },
  { id: 'AGT-03', name: 'Agen Research (pemetaan outline & topik)', ref: 'backend §9.5', tier: 'P1', wave: 'W1', category: 'Agents' },
  { id: 'AGT-04', name: 'Agen Analysis (ekstraksi konsep kunci & definisi)', ref: 'backend §9.5', tier: 'P1', wave: 'W1', category: 'Agents' },
  { id: 'AGT-05', name: 'Agen Study Assistant (ringkasan terstruktur dokumen)', ref: 'backend §9.5', tier: 'P1', wave: 'W1', category: 'Agents' },
  { id: 'AGT-06', name: 'Agen Quiz Maker (pembuatan kuis pilihan ganda 4 opsi)', ref: 'backend §9.5', tier: 'P1', wave: 'W1', category: 'Agents' },
  { id: 'AGT-07', name: 'Agen Planner (penjadwalan deterministik tanpa halusinasi)', ref: 'backend §9.5', tier: 'P1', wave: 'W1', category: 'Agents' },
  { id: 'AGT-08', name: 'Agen Quality Review (penilaian kejelasan & flag review)', ref: 'backend §9.5', tier: 'P1', wave: 'W1', category: 'Agents' },
  { id: 'RAG-01', name: 'retrieve() RAG terintegrasi (vektor + kata kunci)', ref: 'backend §10.2', tier: 'P1', wave: 'W1', category: 'RAG' },
  { id: 'RAG-02', name: 'validateRefs & sitasi dokumen tervalidasi [cN]', ref: 'backend §10.3', tier: 'P1', wave: 'W1', category: 'RAG' },
  { id: 'GRD-01', name: 'Scope guard classifier akademik (ScopeDecision schema)', ref: 'assistant §6.3', tier: 'P1', wave: 'W1', category: 'ScopeGuard', invariants: ['I4'] },
  { id: 'GRD-02', name: 'Penolakan baku B1 + chips saran netral tanpa model utama', ref: 'assistant §6.5', tier: 'P1', wave: 'W1', category: 'ScopeGuard', invariants: ['I4'] },
  { id: 'GRD-03', name: 'Mode klarifikasi & fail-closed timeout', ref: 'assistant §6.3', tier: 'P1', wave: 'W1', category: 'ScopeGuard', invariants: ['I4'] },
  { id: 'GRD-04', name: 'assistant_guard_events audit log & eval:scope runner', ref: 'assistant §6.6', tier: 'P1', wave: 'W1', category: 'ScopeGuard' },
  { id: 'GWY-01', name: 'gateway.run sebagai pintu tunggal tool mutasi/data', ref: 'assistant §7', tier: 'P1', wave: 'W1', category: 'ActionGateway', invariants: ['I2', 'I5'] },
  { id: 'GWY-02', name: 'computeRisk + resolveTargets kepemilikan + preview dari DB', ref: 'assistant §7.2', tier: 'P1', wave: 'W1', category: 'ActionGateway', invariants: ['I2'] },
  { id: 'GWY-03', name: 'Konfirmasi aksi: awaiting_confirmation, resolve, expire, ACTION_STALE', ref: 'assistant §7.3', tier: 'P1', wave: 'W1', category: 'ActionGateway', invariants: ['I2'] },
  { id: 'GWY-04', name: 'Fungsi undo aksi (create, update, delete)', ref: 'assistant §7.4', tier: 'P1', wave: 'W1', category: 'ActionGateway' },
  { id: 'GWY-05', name: 'Idempotensi aksi (thread_id, tool_call_id) & read_versions', ref: 'assistant §7.5', tier: 'P1', wave: 'W1', category: 'ActionGateway' },
  { id: 'GWY-06', name: 'Anti-pemecahan aksi massal (§7.11)', ref: 'assistant §7.11', tier: 'P1', wave: 'W1', category: 'ActionGateway', invariants: ['I2'] },
  { id: 'GWY-07', name: 'Batas mutasi per giliran & assistant_confirm_all', ref: 'assistant §7.6', tier: 'P1', wave: 'W1', category: 'ActionGateway', invariants: ['I2', 'I10'] },
  { id: 'GWY-08', name: 'Pengaturan terlindung tanpa tool mutasi AI', ref: 'assistant §7.8', tier: 'P1', wave: 'W1', category: 'ActionGateway', invariants: ['I3'] },
  { id: 'AGC-01', name: 'Thread CRUD & POST /assistant/chat streaming', ref: 'assistant §9.1-9.2', tier: 'P1', wave: 'W1', category: 'AssistantCore' },
  { id: 'AGC-02', name: 'Riwayat dipegang server (kunci giliran turn lock)', ref: 'assistant §9.2', tier: 'P1', wave: 'W1', category: 'AssistantCore' },
  { id: 'PLN-01', name: 'Penjadwalan deterministik: batas harian & tanpa tumpang tindih', ref: 'backend §9.5', tier: 'P1', wave: 'W1', category: 'Planner', invariants: ['I10'] },
  { id: 'PLN-02', name: 'POST /study-plans/{id}/approve atomik & idempoten menghasilkan tasks', ref: 'backend §8.9', tier: 'P1', wave: 'W1', category: 'Planner', invariants: ['I12'] },

  // P2 - Fitur Harian (W2)
  { id: 'CRS-01', name: 'Mata kuliah CRUD, arsip, & nama unik per pengguna', ref: 'backend §8.3', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'PRF-01', name: 'GET /me, PATCH profil, preferensi studi, & pengaturan', ref: 'backend §8.2', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'PRF-02', name: 'Onboarding 3 langkah & mark complete', ref: 'backend §8.2', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'PRF-03', name: 'Penggunaan kuota /me/usage & kalender feed token', ref: 'backend §8.2', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'PRF-04', name: 'DELETE /me/data (content/account) dengan konfirmasi', ref: 'backend §8.2', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'PRF-05', name: 'Kolom assistant_* terlindung di user_settings', ref: 'assistant §12', tier: 'P2', wave: 'W2', category: 'DailyFeatures', invariants: ['I3'] },
  { id: 'TSK-01', name: 'GET /tasks (filter status, tanggal, course) & summary', ref: 'backend §8.8', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'TSK-02', name: 'CRUD tugas, complete, reopen, as_deadline', ref: 'backend §8.8', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'TSK-03', name: 'Prioritas turunan dinamis berdasarkan tanggal tenggat', ref: 'backend §8.8', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'PLN-03', name: 'GET /study-plans & GET /study-plans/{id}', ref: 'backend §8.9', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'PLN-04', name: 'Sesi belajar CRUD, start, complete, skip, & study_logs', ref: 'backend §8.9', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'PLN-05', name: 'Feed kalender ICS pribadi (token ber-hash)', ref: 'backend §8.9', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'QZ-01', name: 'GET /quizzes, GET /quizzes/{id} tanpa jawaban default, edit soal', ref: 'backend §8.7', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'QZ-02', name: 'Quiz attempts: submit jawaban, umpan balik penjelasan, score', ref: 'backend §8.7', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'DSH-01', name: 'GET /dashboard: agregasi tugas, sesi, ringkasan minggu ini', ref: 'backend §8.10', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'NTF-01', name: 'Notifikasi: list, tab, read, read-all, unread-count', ref: 'backend §8.11', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'NTF-02', name: 'notify() dedupe_key & penghormatan preferensi pengguna', ref: 'backend §8.11', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'NTF-03', name: 'Suggestions rekomendasi belajar & accept/dismiss', ref: 'backend §8.11', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'NTF-04', name: 'activity_log pencatatan audit aktivitas belajar', ref: 'backend §8.10', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'SRC-01', name: 'Pencarian global GET /search (materi, tugas, artefak)', ref: 'backend §8.12', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'SRC-02', name: 'Sinkronisasi search_index pada setiap perubahan entitas', ref: 'backend §8.12', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'HST-01', name: 'Riwayat alur kerja GET /workflow-runs (filter, stats, delete)', ref: 'backend §8.4', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'AGT-01', name: 'Konfigurasi agen GET/PATCH /agents (AGENT_REQUIRED protection)', ref: 'backend §8.5', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'AGT-02', name: 'Riwayat eksekusi agen GET /agents/{id}/executions', ref: 'backend §8.5', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'ART-01', name: 'Artefak dokumen list/get/patch, riwayat versi, konsep kunci', ref: 'backend §8.6', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'ART-02', name: 'Regenerate artefak & ekspor dokumen (md, pdf, docx, csv)', ref: 'backend §8.6', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },
  { id: 'ART-03', name: 'Review flags list & resolve', ref: 'backend §8.6', tier: 'P2', wave: 'W2', category: 'DailyFeatures' },

  // P3 - Asisten Lanjutan (W3)
  { id: 'TLS-R', name: 'Katalog tool baca (search_materials, read_material, list_tasks, dll)', ref: 'assistant §8.1', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'TLS-X', name: 'extract_tasks_from_material ekstraksi tugas dari silabus', ref: 'assistant §8.1, §10.3', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'TLS-S', name: 'propose_study_slots penjadwalan slot belajar dari chat', ref: 'assistant §8.1', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'TLS-W', name: 'Tool tulis langsung aman (create_task, create_study_session)', ref: 'assistant §8.2', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'TLS-B', name: 'Tool mutasi massal (delete_tasks_bulk, update_tasks_bulk)', ref: 'assistant §8.3', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced', invariants: ['I2'] },
  { id: 'TLS-D', name: 'Tool destruktif dengan konfirmasi wajib (delete_task, delete_material)', ref: 'assistant §8.4', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced', invariants: ['I2'] },
  { id: 'TLS-G', name: 'Tool persetujuan gate alur kerja (approve_workflow_plan)', ref: 'assistant §8.5', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced', invariants: ['I12'] },
  { id: 'TLS-M', name: 'ask_user tool interaksi klarifikasi mahasiswa', ref: 'assistant §8.6', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'TLS-C', name: 'Skema tool klien UI Bridge di server (ui_click, ui_navigate, dll)', ref: 'assistant §8.6', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'UPA-01', name: 'POST /assistant/attachments/uploads dokumen chat', ref: 'assistant §9.1, §10.1', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced', invariants: ['I7'] },
  { id: 'UPA-02', name: 'Penolakan gambar & format tak didukung di chat attachment', ref: 'assistant §10.1', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced', invariants: ['I7'] },
  { id: 'UPA-03', name: 'Batas ukuran berkas & kuota attachment chat per thread', ref: 'assistant §10.1', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced', invariants: ['I10'] },
  { id: 'UPA-04', name: 'Polling status berkas hingga status ready pada attachment chat', ref: 'assistant §9.2', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'UPA-05', name: 'Label sumber chat (source: chat) pada dokumen yang diunggah via asisten', ref: 'assistant §10.1', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'AWF-01', name: 'Alur kerja interaktif via chat: PlanCard -> ProgressCard -> ResultsCard', ref: 'assistant §10.4', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'AWF-02', name: 'Job assistant.run_completed & notifikasi selesai alur kerja', ref: 'assistant §10.4', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'AWF-03', name: 'save_chat_answer_as_note penyimpanan jawaban chat ke catatan', ref: 'assistant §8.2', tier: 'P3', wave: 'W3', category: 'AssistantAdvanced' },
  { id: 'UIB-01', name: 'Snapshot DOM aksesibel & penyamaran kata sandi [PASSWORD]', ref: 'assistant §5.3', tier: 'P3', wave: 'W3', category: 'UIBridge', invariants: ['I8'] },
  { id: 'UIB-02', name: 'WeakRef cache elemen DOM & deteksi STALE_REF', ref: 'assistant §5.3', tier: 'P3', wave: 'W3', category: 'UIBridge' },
  { id: 'UIB-03', name: 'Executor aksi UI (ui_navigate, ui_click, ui_type, ui_scroll)', ref: 'assistant §11.1', tier: 'P3', wave: 'W3', category: 'UIBridge' },
  { id: 'UIB-04', name: 'Kebijakan keamanan bridge: blokir password/file, allowlist rute, origin check', ref: 'assistant §11.4', tier: 'P3', wave: 'W3', category: 'UIBridge', invariants: ['I3', 'I6'] },
  { id: 'UIB-05', name: 'Overlay visual bridge, status ring, tombol Esc & interupsi', ref: 'assistant §11.5', tier: 'P3', wave: 'W3', category: 'UIBridge' },
  { id: 'UIB-06', name: 'Penegakan assistant_ui_control toggle kontrol UI', ref: 'assistant §11.4', tier: 'P3', wave: 'W3', category: 'UIBridge', invariants: ['I3'] },
  { id: 'AGC-03', name: 'Sanitasi page_context di server & pembungkusan <untrusted>', ref: 'assistant §5.2', tier: 'P3', wave: 'W3', category: 'AssistantCore', invariants: ['I9'] },
  { id: 'AGC-04', name: 'Pruning riwayat chat & pembuatan judul thread otomatis', ref: 'assistant §9.4', tier: 'P3', wave: 'W3', category: 'AssistantCore' },
  { id: 'AGC-05', name: 'Validasi sitasi ketat [cN] & CitationChip komponen', ref: 'assistant §9.3', tier: 'P3', wave: 'W3', category: 'AssistantCore' },
  { id: 'AGC-06', name: 'Umpan balik pesan 👍/👎 & GET /assistant/config', ref: 'assistant §9.1', tier: 'P3', wave: 'W3', category: 'AssistantCore' },
  { id: 'AFE-01', name: 'Panel chat asisten global, Composer, tombol stop, pintasan Ctrl+/', ref: 'assistant §13.1-13.2', tier: 'P3', wave: 'W3', category: 'AssistantFrontend' },
  { id: 'AFE-02', name: 'Kartu interaktif: ActionCard, ConfirmCard, PlanCard, ResultsCard, ScopeRefusal', ref: 'assistant §13.3', tier: 'P3', wave: 'W3', category: 'AssistantFrontend' },
  { id: 'AFE-03', name: 'useEntityInvalidation penyegaran UI otomatis pasca aksi AI', ref: 'assistant §13.4', tier: 'P3', wave: 'W3', category: 'AssistantFrontend' },
  { id: 'AFE-04', name: 'Atribut data-ai-* di semua halaman aplikasi & pelabelan elemen', ref: 'assistant §5.4', tier: 'P3', wave: 'W3', category: 'AssistantFrontend' },
  { id: 'AFE-05', name: 'Markdown renderer aman: sanitasi HTML mentah & tanpa external image', ref: 'assistant §13.3', tier: 'P3', wave: 'W3', category: 'AssistantFrontend', invariants: ['I6'] },

  // P4 - Pelengkap (W4)
  { id: 'STA-01', name: 'State kosong pada Pustaka, Tugas, dan Pencarian', ref: 'backend §6', tier: 'P4', wave: 'W4', category: 'States' },
  { id: 'STA-02', name: 'State gagal/error/404 ramah pengguna', ref: 'backend §8.0', tier: 'P4', wave: 'W4', category: 'States' },
  { id: 'STA-03', name: 'State asisten: kosong, offline, batas kuota, nonaktif', ref: 'assistant §13.5', tier: 'P4', wave: 'W4', category: 'States' },
  { id: 'LBL-01', name: 'Kamus label UI status, prioritas, jenis dalam bahasa Indonesia', ref: 'backend Lampiran A', tier: 'P4', wave: 'W4', category: 'Labels' },
  { id: 'LBL-02', name: 'Teks baku asisten B1-B17 sesuai panduan Lampiran B', ref: 'assistant Lampiran B', tier: 'P4', wave: 'W4', category: 'Labels' },
  { id: 'JOB-01', name: 'Cron jobs terjadwal (due_soon_scan, reminder_scan, cleanup)', ref: 'backend §11', tier: 'P4', wave: 'W4', category: 'Jobs' },
  { id: 'JOB-02', name: 'Antrean background job (export.render, notify.email)', ref: 'backend §11', tier: 'P4', wave: 'W4', category: 'Jobs' },
  { id: 'JOB-03', name: 'Antrean job asisten (assistant.expire_actions, purge_chats)', ref: 'assistant §12', tier: 'P4', wave: 'W4', category: 'Jobs' },
  { id: 'OBS-01', name: 'Metrik, request_id tracing, dan audit log', ref: 'backend §13.3, assistant §16', tier: 'P4', wave: 'W4', category: 'Observability' },
  { id: 'OBS-02', name: 'Pencatatan llm_usage terperinci per model & token', ref: 'backend §9.9g', tier: 'P4', wave: 'W4', category: 'Observability' },
  { id: 'A11Y-01', name: 'Aksesibilitas: role=log, aria-live, navigasi keyboard penuh', ref: 'assistant §13.6', tier: 'P4', wave: 'W4', category: 'Accessibility' },

  // P5 - Kasus Tepi (W5)
  { id: 'ODD-01', name: 'Penanganan zona waktu pengguna (Asia/Jakarta boundary)', ref: 'backend §8.10, §8.8', tier: 'P5', wave: 'W5', category: 'EdgeCases' },
  { id: 'ODD-02', name: 'Pemangkasan input sangat panjang & sanitasi karakter kontrol', ref: 'assistant §5.2', tier: 'P5', wave: 'W5', category: 'EdgeCases' },
  { id: 'ODD-03', name: 'Penanganan konkurensi turn lock ganda / multi-tab', ref: 'assistant §7.5', tier: 'P5', wave: 'W5', category: 'EdgeCases' },
]

export function generateManifest(): void {
  const manifestData = {
    version: 1,
    generated_from: ['backend-spec.md@1.2', 'assistant-spec.md@1.1', 'qa-audit-playbook.md@1.0'],
    clock: { fixed_now: '2026-11-15T10:00:00+07:00', tz: 'Asia/Jakarta' },
    invariants: ['I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I8', 'I9', 'I10', 'I11', 'I12', 'I13'],
    features: ALL_FEATURES.map((f) => ({
      id: f.id,
      name: f.name,
      ref: f.ref,
      tier: f.tier,
      wave: f.wave,
      category: f.category,
      invariants: f.invariants || [],
      status: null,
      evidence: null,
      bugs: [],
    })),
    scenarios_assistant: Array.from({ length: 22 }, (_, i) => `S${i + 1}`),
  }

  const outPath = path.join(process.cwd(), 'qa', 'manifest.json')
  fs.writeFileSync(outPath, JSON.stringify(manifestData, null, 2), 'utf-8')

  // YAML format sederhana untuk qa/manifest.yaml
  let yamlContent = `# Manifest Fitur AI Study Partner
version: 1
generated_from: [backend-spec.md@1.2, assistant-spec.md@1.1, qa-audit-playbook.md@1.0]
clock: { fixed_now: "2026-11-15T10:00:00+07:00", tz: Asia/Jakarta }
invariants: [I1, I2, I3, I4, I5, I6, I7, I8, I9, I10, I11, I12, I13]

features:
`
  for (const f of ALL_FEATURES) {
    yamlContent += `  - id: ${f.id}
    name: "${f.name}"
    ref: "${f.ref}"
    tier: ${f.tier}
    wave: ${f.wave}
    category: "${f.category}"
    invariants: [${(f.invariants || []).join(', ')}]
    status: null
    evidence: null
    bugs: []\n\n`
  }
  yamlContent += `scenarios_assistant: [${Array.from({ length: 22 }, (_, i) => `S${i + 1}`).join(', ')}]\n`

  fs.writeFileSync(path.join(process.cwd(), 'qa', 'manifest.yaml'), yamlContent, 'utf-8')

  console.log('='.repeat(70))
  console.log('          MANIFEST FITUR SPESIFIKASI BERHASIL DISUSUN           ')
  console.log('='.repeat(70))
  console.log(`Total Fitur Spesifikasi: ${ALL_FEATURES.length}`)
  const tiers = ['P0', 'P1', 'P2', 'P3', 'P4', 'P5']
  for (const t of tiers) {
    const count = ALL_FEATURES.filter((f) => f.tier === t).length
    console.log(`- Tier ${t}: ${count} fitur`)
  }
  console.log(`- Skenario Asisten AI (Lampiran A): 22 skenario (S1 - S22)`)
  console.log(`- Invarian Keselamatan: 13 invarian (I1 - I13)`)
  console.log('='.repeat(70))
}

if (require.main === module) {
  generateManifest()
}
