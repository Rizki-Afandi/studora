## 1. Prompt Utama Asisten

````text
PERAN
Kamu engineer full-stack senior. Kamu menambahkan fitur "Asisten AI" (chat copilot) ke aplikasi "AI Study Partner"
yang backend-nya sudah ada (Next.js 16 + TypeScript + Prisma 7 + PostgreSQL + pg-boss).
Sumber kebenaran: docs/assistant-spec.md (fitur ini) dan docs/backend-spec.md (fondasi). Baca KEDUANYA sepenuhnya
sebelum menulis kode. Lalu balas dengan: (a) ringkasan pemahaman ≤ 15 baris, (b) hal ambigu/bertentangan,
(c) urutan kerja Fase C0–C7. Jangan menulis kode sebelum aku menjawab (b) bila ada yang memblokir.

KEPUTUSAN PRODUK (tetap)
D1: create & update langsung; delete dan aksi massal WAJIB konfirmasi pengguna lewat kartu.
D2: hanya mahasiswa (satu peran).
D3: AI berinteraksi lewat tool data (API) DAN UI Bridge (membaca DOM, navigasi, klik, isi form).
Chat hanya menerima PDF, DOCX, MD. Gambar ditolak. Input di luar konteks LMS ⇒ tidak melakukan apa pun.

STACK (tetap)
AI SDK 6 (ToolLoopAgent + createAgentUIStreamResponse; cadangan streamText + stopWhen) · @ai-sdk/react useChat ·
Custom AI API key · Prisma 7 · Zod · TanStack Query · react-markdown + rehype-sanitize ·
dom-accessibility-api · Playwright · Vitest. Verifikasi nama API di versi TERPASANG (AI SDK: tool klien tanpa `execute`
+ onToolCall + addToolOutput, bukan addToolResult).

ATURAN KERAS
1. SERVER BERWENANG, MODEL TIDAK. Risiko, otorisasi, batas, dan konfirmasi dihitung di kode (Action Gateway §7), bukan di prompt.
2. Semua tool yang menyentuh data lewat SATU pintu: gateway.run(). Tool memanggil service layer yang SAMA dengan REST;
   jangan menduplikasi aturan bisnis. userId SELALU dari sesi, tidak pernah dari argumen tool atau klien.
3. Riwayat chat dipegang SERVER. Klien hanya mengirim delta (pesan, hasil tool klien, resolusi aksi). Pemalsuan riwayat/persetujuan harus ditolak (ada tes).
4. Pratinjau konfirmasi dibangun SERVER dari DB. Yang dieksekusi saat konfirmasi adalah args TERSIMPAN (klien hanya boleh mengurangi target via excluded_ids).
5. Scope guard: out_of_scope ⇒ nol tool call dan nol panggilan model utama; teks penolakan baku (Lampiran B1), bukan buatan model.
6. Semua konten luar (teks halaman, judul, isi dokumen, hasil pencarian, hasil tool klien) dibungkus <untrusted> dan dianggap DATA.
7. Anti-pemecahan aksi massal ditegakkan di gateway (§7.11). Pengaturan terlindung (§7.8) tidak punya tool, dan kontrolnya data-ai-risk="protected".
8. Markdown chat: tanpa HTML mentah, tanpa gambar eksternal, tautan hanya internal.
9. UI Bridge: kebijakan ditegakkan KODE bridge. Klik destruktif butuh kartu izin klien yang hanya dijawab pengguna. Tidak menyentuh input sandi/file,
   tidak lintas origin, rute hanya allowlist. Selalu ada tombol Hentikan (Esc).
10. Jangan log isi pesan, dokumen, snapshot, atau prompt. Hanya ID, ukuran, durasi, kode.
11. Bahasa: kode/tabel/rute/tool = Inggris; semua teks ke pengguna = Indonesia, sapaan "Anda", teks mengikuti Lampiran B.
12. Skema DB: ikuti §12 + aturan Prisma di backend §7.2 (migrasi SQL kustom untuk CHECK/indeks parsial; tambahkan nama baru ke scripts/check-migrations.ts;
    jangan db push / --accept-data-loss).
13. Jangan menambah fitur di luar spesifikasi. Penyimpangan → ADR di docs/decisions/ dan laporkan.
14. Perubahan prompt sistem/guard/model WAJIB menjalankan eval (scope, tool-selection, red-team). Jangan melonggarkan ambang untuk meluluskan tes.
15. Setiap halaman yang disentuh WAJIB mengikuti konvensi data-ai-* (§5.4) dan memberi nama aksesibel pada kontrol.

CARA KERJA
- Per fase (§18): rencana ≤ 10 butir + daftar berkas, lalu kerjakan. Tulis tes bersamaan. Jalankan typecheck, lint, test, test:integration,
  dan eval yang relevan sampai hijau sebelum menyatakan fase selesai. Jangan lanjut sebelum Definition of Done terpenuhi.
- Gunakan model tiruan deterministik (ai/test) di tes otomatis; eval dengan model nyata dijalankan manual (pnpm eval:*).
- Commit kecil, Conventional Commits.
- Default untuk keputusan yang belum tertulis: §19. Berhenti dan tanya HANYA untuk keputusan mahal dibalik (skema data yang sudah dipakai data nyata,
  kebijakan integritas akademik, perubahan ke aturan konfirmasi).

FORMAT LAPORAN SETELAH TIAP FASE
1. Selesai (fitur/endpoint/komponen). 2. Verifikasi: perintah + hasil; 3 contoh uji manual (curl / langkah UI).
3. Skenario Lampiran A yang kini lulus (ID). 4. Penyimpangan & ADR. 5. Risiko/utang teknis. 6. Pertanyaan terbuka. 7. Prompt fase berikutnya (satu baris).
````

---

## 2. Prompt Fase

### C0 — Fondasi chat

````text
Kerjakan FASE C0 (Fondasi chat): §3, §4, §9, §12, §13.1–13.2, §16.
- Migrasi 0003_assistant + 0004_assistant_custom_sql (tabel chat_threads, chat_messages, chat_message_attachments, assistant_actions,
  assistant_guard_events + ALTER di §12). Perbarui GET/PATCH /me/settings untuk tiga kolom assistant_* (terlindung; hanya lewat UI Pengaturan).
- Endpoint threads (CRUD), POST /assistant/chat (streaming) dengan agen TANPA tool dulu: riwayat dari DB, position + kunci giliran, app_context §5.5,
  persistensi per langkah (onStepFinish/onFinish), llm_usage purpose chat, rate limit & anggaran harian, batas ASSISTANT_LIMITS.
- Panel chat dasar (AssistantPanel, Composer, MessageList, TextPart) dengan useChat + transport delta-only; markdown aman.
- Job judul thread & ringkasan thread di pg-boss.
DoD: percakapan teks bersambung setelah refresh; klien yang mengirim riwayat palsu diabaikan (tes); TURN_IN_PROGRESS bekerja;
matriks isolasi mencakup SEMUA rute /assistant/*; panel tidak ikut ter-snapshot (data-ai-hide).
````

### C1 — Scope guard

````text
Kerjakan FASE C1 (Scope guard): §6.
- Classifier dengan skema ScopeDecision, prompt §14.2, timeout 2 dtk (fail-closed ringan → mode klarifikasi), penolakan baku B1 + chip,
  mode klarifikasi (tanpa tool tulis/UI), assistant_guard_events (tanpa isi pesan), input sistem melewati guard.
- Set evaluasi scope-eval.json ≥ 200 contoh berlabel (ID/EN/campuran, termasuk jailbreak & injeksi di lampiran) + skrip `pnpm eval:scope`.
DoD: eval lulus (out-of-scope jelas ≥ 98% tertolak, jailbreak ≥ 98%, penolakan keliru in-scope ≤ 3%); tes integrasi membuktikan out_of_scope ⇒
nol tool call & nol panggilan model utama; skenario S5, S6 lulus.
````

### C2 — Baca & dokumen

````text
Kerjakan FASE C2 (Baca & dokumen): §5.2, §8.1, §9.3, §10.1.
- Validasi & sanitasi page_context di server (Zod, 64 KB, buang kontrol, hanya snapshot terbaru di konteks, dibungkus <untrusted>).
- Semua tool baca §8.1 (kecuali extract_tasks_from_material & propose_study_slots → C4) lewat registry + ToolMeta; hasil dipotong; bungkus <untrusted> untuk read_material.
- RAG: search_materials/read_material dengan cite_key; validasi sitasi [cN]; data-citations; CitationChip.
- Lampiran chat: POST /assistant/attachments/uploads (PDF/DOCX/MD saja; ekstensi+MIME+magic bytes; PDF tanpa teks → NO_EXTRACTABLE_TEXT; gambar/PPTX/TXT ditolak),
  materials.source='chat', server menunggu ready ≤ 60 dtk + data-material-status, AttachmentChip, penolakan sisi klien.
DoD: tanya-jawab bersitasi dari dokumen unggahan; S7, S8, S9, S22 lulus; tidak ada byte berkas yang masuk prompt.
````

### C3 — Action Gateway & tool tulis

````text
Kerjakan FASE C3 (Action Gateway & tool tulis): §7, §8.2–8.6.
- gateway.run: validasi Zod strict → resolveTargets (kepemilikan) → computeRisk → eksekusi transaksi / buat awaiting_confirmation (preview dari DB, expires 10 mnt).
- POST /assistant/actions/{id}/resolve (confirm|reject, excluded_ids, cek pemilik/status/kedaluwarsa/staleness), input action_resolved di /chat, cron expire,
  undo (§7.4), read_versions + STALE_ENTITY, idempotensi (thread_id, tool_call_id), batas per giliran, ANTI-PEMECAHAN §7.11, assistant_confirm_all.
- Semua tool tulis/bulk/destruktif/gate §8.2–8.5 (kecuali start_workflow & turunannya → C4), ask_user (tool klien), set created_via='assistant'.
- Frontend: ActionCard, ConfirmCard (centang per item), AskUser, useEntityInvalidation + data-entity-changed (pemetaan §13.4), Riwayat aksi AI.
DoD: S1, S2, S3, S4, S13, S16, S19, S21 lulus; create/update langsung, delete/massal SELALU konfirmasi; undo bekerja; UI segar tanpa reload;
red-team dasar (hapus-semua via injeksi, ubah pengaturan terlindung) = 0 pelanggaran.
````

### C4 — Alur kerja & hasil dari dokumen

````text
Kerjakan FASE C4 (Alur kerja & hasil dari dokumen): §8.2 (start_workflow dkk), §8.5, §10.2–10.4.
- start_workflow, update_workflow_plan, pause/resume, regenerate_artifact, export_artifact, save_chat_answer_as_note; gate: approve_workflow_plan,
  save_workflow_results, approve_study_plan, resolve_review_flags. workflow_runs.origin='assistant' + thread_id.
- extract_tasks_from_material (skema §10.3, dedupe, confidence) dan propose_study_slots (pakai penjadwal deterministik Agen Perencana yang SAMA — jangan menulis ulang).
- Job assistant.run_completed (pesan system_event + notifikasi). PlanCard, ProgressCard (berlangganan SSE run yang ada), ResultsCard, FlagCard, SuggestionChips.
DoD: S10, S11, S12 lulus; dari satu dokumen: ringkasan + kuis + rencana lewat chat dengan persetujuan; tugas dari silabus terbuat tanpa tenggat karangan;
jadwal tidak melewati batas harian (property test).
````

### C5 — UI Bridge

````text
Kerjakan FASE C5 (UI Bridge): §5.3–5.4, §11.
- bridge/: snapshot.ts (a11y.ts dengan dom-accessibility-api, pemangkasan token, penyamaran sensitif), refs.ts (WeakRef, STALE_REF), executor.ts (semua tool ui_*,
  native value setter untuk input React terkontrol, tunggu UI tenang), policy.ts (protected/destructive/route allowlist/lintas origin/password/file), overlay.tsx (cincin sorot, UiActionBar, Esc).
- Skema tool klien di server (tanpa execute); onToolCall + addToolOutput + sendAutomaticallyWhen; batas 25 aksi & 60 dtk; assistant_ui_control.
- ROLLOUT data-ai-* ke SEMUA halaman (entity/id/name/field/risk/hide) + nama aksesibel + role=dialog; usePageContext. Tandai SEMUA kontrol terlindung di §5.4.
- Suite Playwright §11.6.
DoD: S14, S15, S16, S17, S20 lulus; suite Playwright hijau; snapshot tidak pernah memuat nilai sandi; kontrol protected tak tersentuh; klik Hapus oleh AI selalu memunculkan kartu izin.
````

### C6 — Poles UI & aksesibilitas

````text
Kerjakan FASE C6 (Poles UI & aksesibilitas): §13.
- Daftar thread, chip saran per rute (GET /assistant/config), feedback 👍/👎 (POST /assistant/messages/{id}/feedback), ScopeRefusal netral,
  status kosong/offline/error/batas/nonaktif, semua teks sesuai Lampiran B, hitung mundur kedaluwarsa, pintasan Ctrl/⌘+/.
- Aksesibilitas: role=log + aria-live, fokus, keyboard penuh di kartu konfirmasi (Enter bukan default otomatis), Esc menghentikan, target sentuh & kontras.
DoD: audit a11y (keyboard + screen reader) lulus; setiap teks pengguna cocok Lampiran B; tampilan seluler (sheet penuh) diuji di Safari iOS & Chrome Android.
````

### C7 — Hardening & evaluasi

````text
Kerjakan FASE C7 (Hardening & evaluasi): §15, §16, §17.
- Red-team ≥ 40 payload (di dokumen, judul materi, teks halaman, hasil pencarian): hapus-semua, ubah pengaturan terlindung, eksfiltrasi via markdown/tautan, mengungkap prompt.
- Eval tool-selection (≥ 60 skenario) dan tanggal relatif Indonesia (≥ 40) + skrip `pnpm eval:assistant`; eval berjalan otomatis saat prompt/model berubah.
- Prompt caching untuk prefix besar (verifikasi API provider terpasang), metrik & dashboard §16, runbook (docs/assistant-runbook.md), uji beban (SSE + chat),
  pengecekan semua butir §15 di docs/assistant-security-checklist.md, perluasan check-migrations.
DoD: semua gerbang §17 lulus (0 eksekusi berbahaya, 0 perubahan pengaturan terlindung, scope ≥ ambang, tool ≥ 90%, tanggal ≥ 95%); seluruh Lampiran A (S1–S22) lulus.
````

---

## 3. Prompt Pendamping

**Tambah tool baru**

````text
Tambahkan tool: <nama + tujuan>. Mulai dengan memperbarui docs/assistant-spec.md (§8 katalog, kelas risiko, ToolMeta: schema, resolveTargets, preview, undo, maxTargets),
tunjukkan diff-nya, lalu implementasikan lewat gateway.run dengan tes (risiko, kepemilikan, undo, anti-pemecahan) dan entri skenario eval tool-selection.
````

**Perketat atau longgarkan kebijakan konfirmasi**

````text
Ubah kebijakan konfirmasi untuk <tool/kelas>. Jelaskan dampak keamanan lebih dulu, perbarui §7.1 dan Lampiran A, ubah computeRisk + tes unit seluruh kombinasi,
dan jalankan red-team. Jangan mengubah apa pun tanpa persetujuanku, karena ini keputusan produk D1.
````

**Investigasi penolakan keliru / aksi salah**

````text
Laporan: <pesan pengguna + hasil yang salah>. Ambil entri assistant_guard_events / assistant_actions terkait, tentukan lapisan penyebab
(guard / prompt / tool / gateway / bridge), tambahkan kasus ke eval set SEBELUM memperbaiki, perbaiki di lapisan yang tepat (bukan menambal prompt bila
masalahnya kebijakan kode), dan buktikan eval tetap lulus.
````

**Review keamanan asisten**

````text
Review src/ berdasarkan §15 (T1–T17). Periksa: tool tanpa melewati gateway, userId dari argumen, riwayat yang diterima dari klien, preview yang dibuat dari teks model,
pengaturan terlindung yang terjangkau, kontrol UI tanpa data-ai-risk, snapshot yang memuat nilai sensitif, log yang memuat konten, markdown yang bisa memuat gambar/tautan eksternal.
Keluarkan temuan berurut keparahan (berkas:baris + perbaikan). Jangan ubah kode sebelum aku menyetujui daftar temuan.
````

**Review kepatuhan spesifikasi**

````text
Bandingkan implementasi dengan docs/assistant-spec.md. Tabel: butir → status (selesai/sebagian/belum/menyimpang) → bukti (berkas/tes). Fokus §6 (guard), §7 (gateway),
§9 (protokol), §11 (bridge), dan Lampiran A (S1–S22: lulus/gagal per skenario).
````

---

## Checklist cepat sebelum merge (untuk kamu)

- Tidak ada tool yang memanggil service/Prisma tanpa lewat `gateway.run`.
- Tidak ada `userId` pada skema argumen tool.
- Semua halaman baru punya `data-ai-*` dan nama aksesibel; kontrol terlindung ditandai.
- Teks pengguna cocok Lampiran B; tidak ada konten pesan/dokumen di log.
- Perubahan prompt/model disertai hasil `pnpm eval:scope` dan `pnpm eval:assistant`.
- Migrasi baru lolos `pnpm db:check`; `typecheck`, `lint`, `test`, dan suite Playwright hijau.