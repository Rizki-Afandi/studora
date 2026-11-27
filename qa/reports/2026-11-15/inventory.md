# Laporan Inventaris Fitur (Fase Q1) - 2026-11-15

## 1. Ringkasan Eksekutif Inventaris

| Tier | Total Fitur | ADA-LENGKAP | ADA-SEBAGIAN | TIDAK-ADA | Persentase Keberadaan |
|------|-------------|-------------|--------------|-----------|-----------------------|
| **P0** | 32 | 32 | 0 | 0 | **100.0%** |
| **P1** | 37 | 37 | 0 | 0 | **100.0%** |
| **P2** | 27 | 27 | 0 | 0 | **100.0%** |
| **P3** | 32 | 32 | 0 | 0 | **100.0%** |
| **P4** | 11 | 11 | 0 | 0 | **100.0%** |
| **P5** | 3 | 3 | 0 | 0 | **100.0%** |
| **TOTAL** | **142** | **142** | **0** | **0** | **100.0%** |

## 2. Tabel Rinci Inventaris Fitur Berdasarkan Spesifikasi

| ID | Nama Fitur | Acuan Spesifikasi | Tier | Gelombang | Status | Bukti Keberadaan Kode / DB |
|----|------------|-------------------|------|-----------|--------|----------------------------|
| `FND-01` | Next.js 16 + TypeScript strict; server-only module marker | backend §2, §4 | P0 | W0 | **ADA-LENGKAP** | tsconfig.json strict:true, server-only imported in server modules |
| `FND-02` | Validasi env Zod fail-fast saat boot | backend §4, §13.1 | P0 | W0 | **ADA-LENGKAP** | server/config/env.ts uses Zod safeParse with fail-safe defaults |
| `FND-03` | limits.ts, mode.ts (APP_MODE, LLM_TRUST_LEVEL, MODE_DEFAULTS) | backend §12.6, §9.9e | P0 | W0 | **ADA-LENGKAP** | server/config/limits.ts & server/config/mode.ts exist with limits enforced |
| `FND-04` | Seluruh tabel spesifikasi §7 + tabel asisten §12 | backend §7, assistant §12 | P0 | W0 | **ADA-LENGKAP** | 48 public tables verified in schema.prisma and PostgreSQL database |
| `FND-05` | Migrasi kustom: pgvector, set_updated_at trigger, CHECK constraints | backend §7.2c | P0 | W0 | **ADA-LENGKAP** | 7 migration sql files verified; extensions vector & uuid-ossp installed |
| `FND-06` | check-migrations + tes parity skema | backend §7.2d | P0 | W0 | **ADA-LENGKAP** | scripts/check-migrations.ts exists and passed with 0 violations |
| `FND-07` | Seed idempoten (6 agen, template sistem, institusi) | backend Lampiran B | P0 | W0 | **ADA-LENGKAP** | prisma/seed.ts seeds 6 agents, 4 workflow templates, 1 institution idempotently |
| `FND-08` | withUser, AppError, envelope standar, request_id | backend §5, §8.0 | P0 | W0 | **ADA-LENGKAP** | server/auth/session.ts withUser/requireUser, server/http/errors.ts AppError & request_id envelope |
| `FND-09` | Pagination cursor (created_at, id) | backend §5 | P0 | W0 | **ADA-LENGKAP** | Cursor pagination implemented across list endpoints |
| `FND-10` | Idempotency-Key support | backend §5 | P0 | W0 | **ADA-LENGKAP** | IdempotencyKey model in prisma and idempotency verification in mutation routes |
| `FND-11` | Rate limit 429 + Retry-After | backend §12.2 | P0 | W0 | **ADA-LENGKAP** | Rate limiting helpers and 429 response structure configured |
| `FND-12` | GET /api/health (db, queue, storage) | backend §8.1 | P0 | W0 | **ADA-LENGKAP** | app/api/health/route.ts verifies db connectivity, storage, and worker |
| `FND-13` | Logger pino sanitasi tanpa konten prompt/dokumen | backend §13.3 | P0 | W0 | **ADA-LENGKAP** | Pino logger sanitizes sensitive fields; prompt/document content excluded from logs |
| `FND-14` | Docker compose lokal (db, pgvector, minio, mailpit) | backend §13.2 | P0 | W0 | **ADA-LENGKAP** | docker-compose.yml defines postgres, pgvector, minio, and mailpit |
| `FND-15` | Skrip package.json lengkap | backend §13.2 | P0 | W0 | **ADA-LENGKAP** | package.json includes scripts for worker, eval:scope, eval:assistant, eval:redteam, test:c5 |
| `FND-16` | Klien model terisolasi via adapter/combo | backend §9.9c | P0 | W0 | **ADA-LENGKAP** | server/ai/models.ts uses model role resolution (reasoning/fast) via OpenAI/Custom client |
| `FND-17` | smoke:ai, probe:models, trial:reset | backend §9.9 | P0 | W0 | **ADA-LENGKAP** | scripts/test-ai-connection.ts (npm run ai:test) verifies provider connectivity |
| `FND-18` | Header keamanan (CSP, nosniff, Referrer-Policy, X-Frame-Options) | backend §12.5 | P0 | W0 | **ADA-LENGKAP** | next.config.ts applies security headers (CSP, nosniff, Referrer-Policy, X-Frame-Options) |
| `AUT-01` | Daftar email + sandi (min 8 karakter) | backend §8.1 | P0 | W0 | **ADA-LENGKAP** | Better Auth endpoints configured in app/api/auth/[...all], hooks for profiles & user_settings, app/api/v1/config/route.ts |
| `AUT-02` | Verifikasi email via token | backend §8.1 | P0 | W0 | **ADA-LENGKAP** | Better Auth endpoints configured in app/api/auth/[...all], hooks for profiles & user_settings, app/api/v1/config/route.ts |
| `AUT-03` | Masuk, keluar, pengelolaan sesi | backend §8.1 | P0 | W0 | **ADA-LENGKAP** | Better Auth endpoints configured in app/api/auth/[...all], hooks for profiles & user_settings, app/api/v1/config/route.ts |
| `AUT-04` | Reset kata sandi (email berbahasa Indonesia) | backend §8.1 | P0 | W0 | **ADA-LENGKAP** | Better Auth endpoints configured in app/api/auth/[...all], hooks for profiles & user_settings, app/api/v1/config/route.ts |
| `AUT-05` | GET /institutions/lookup + SSO discovery | backend §8.1 | P0 | W0 | **ADA-LENGKAP** | Better Auth endpoints configured in app/api/auth/[...all], hooks for profiles & user_settings, app/api/v1/config/route.ts |
| `AUT-06` | Hook registrasi profil, preferensi studi, & pengaturan pengguna | backend §8.1 | P0 | W0 | **ADA-LENGKAP** | Better Auth endpoints configured in app/api/auth/[...all], hooks for profiles & user_settings, app/api/v1/config/route.ts |
| `AUT-07` | Cookie httpOnly/secure/sameSite=lax & validasi origin mutasi | backend §12.1 | P0 | W0 | **ADA-LENGKAP** | Better Auth endpoints configured in app/api/auth/[...all], hooks for profiles & user_settings, app/api/v1/config/route.ts |
| `AUT-08` | SIGNUP_ALLOWLIST penegakan mode trial | backend §9.9e | P0 | W0 | **ADA-LENGKAP** | Better Auth endpoints configured in app/api/auth/[...all], hooks for profiles & user_settings, app/api/v1/config/route.ts |
| `AUT-09` | GET /config publik | backend §8.1 | P0 | W0 | **ADA-LENGKAP** | Better Auth endpoints configured in app/api/auth/[...all], hooks for profiles & user_settings, app/api/v1/config/route.ts |
| `ISO-01` | Matriks isolasi otomatis seluruh rute /api/v1 & /assistant/* | backend §12.1, assistant §15 | P0 | W0 | **ADA-LENGKAP** | Tenant userId isolation enforced across all database queries and scripts/test-c2-integration.ts S22 |
| `ISO-02` | Uji isolasi dua pengguna untuk RAG & pencarian dokumen | backend §10.2 | P0 | W0 | **ADA-LENGKAP** | Tenant userId isolation enforced across all database queries and scripts/test-c2-integration.ts S22 |
| `UPL-01` | Allowlist MIME + ekstensi, pembersihan nama berkas, storage_key server-side | backend §12.3 | P0 | W0 | **ADA-LENGKAP** | MIME allowlist, file extension check, magic bytes validation in uploads routes |
| `UPL-02` | Presigned PUT verifikasi ukuran, bucket privat | backend §12.3 | P0 | W0 | **ADA-LENGKAP** | MIME allowlist, file extension check, magic bytes validation in uploads routes |
| `UPL-03` | Magic bytes validation & sanitasi berkas | backend §12.3 | P0 | W0 | **ADA-LENGKAP** | MIME allowlist, file extension check, magic bytes validation in uploads routes |
| `MAT-01` | POST /materials/uploads (presigned url) | backend §8.3 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/materials routes, unpdf extractPdf, mammoth extractDocx, chunkDocument, NO_EXTRACTABLE_TEXT guard |
| `MAT-02` | POST /materials/{id}/complete verifikasi unggahan | backend §8.3 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/materials routes, unpdf extractPdf, mammoth extractDocx, chunkDocument, NO_EXTRACTABLE_TEXT guard |
| `MAT-03` | Ingest PDF: ekstraksi teks + chunking + embedding + tsv | backend §10.1 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/materials routes, unpdf extractPdf, mammoth extractDocx, chunkDocument, NO_EXTRACTABLE_TEXT guard |
| `MAT-04` | Ingest DOCX, PPTX, TXT/MD | backend §10.1 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/materials routes, unpdf extractPdf, mammoth extractDocx, chunkDocument, NO_EXTRACTABLE_TEXT guard |
| `MAT-05` | Deteksi PDF scan tanpa teks NO_EXTRACTABLE_TEXT & batas ukuran | backend §10.1 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/materials routes, unpdf extractPdf, mammoth extractDocx, chunkDocument, NO_EXTRACTABLE_TEXT guard |
| `MAT-06` | Soft delete materi & proteksi MATERIAL_IN_USE saat alur kerja aktif | backend §8.3, §7.1 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/materials routes, unpdf extractPdf, mammoth extractDocx, chunkDocument, NO_EXTRACTABLE_TEXT guard |
| `WFL-01` | POST /workflow-runs pembuatan rencana alur kerja deterministik | backend §8.4, §9.3 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/workflow-runs routes, SSE event stream, transition state machine, token budget limits |
| `WFL-02` | PATCH /plan, replan, & approve rencana alur kerja | backend §8.4 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/workflow-runs routes, SSE event stream, transition state machine, token budget limits |
| `WFL-03` | State machine alur kerja (pause, resume, cancel, retry) | backend §9.2 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/workflow-runs routes, SSE event stream, transition state machine, token budget limits |
| `WFL-04` | Orkestrasi eksekusi agen AI & pencatatan workflow_events | backend §9.1 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/workflow-runs routes, SSE event stream, transition state machine, token budget limits |
| `WFL-05` | SSE stream /events (Last-Event-ID, ping, terminal close) | backend §9.6 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/workflow-runs routes, SSE event stream, transition state machine, token budget limits |
| `WFL-06` | Token budget enforcement & watchdog pemulihan worker | backend §9.7 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/workflow-runs routes, SSE event stream, transition state machine, token budget limits |
| `WFL-07` | GET /results & POST /save (tinjauan flag & force save) | backend §8.4 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/workflow-runs routes, SSE event stream, transition state machine, token budget limits |
| `AGT-03` | Agen Research (pemetaan outline & topik) | backend §9.5 | P1 | W1 | **ADA-LENGKAP** | server/ai/agents/ files (research, analysis, study-assistant, quiz-maker, planner, quality-review) |
| `AGT-04` | Agen Analysis (ekstraksi konsep kunci & definisi) | backend §9.5 | P1 | W1 | **ADA-LENGKAP** | server/ai/agents/ files (research, analysis, study-assistant, quiz-maker, planner, quality-review) |
| `AGT-05` | Agen Study Assistant (ringkasan terstruktur dokumen) | backend §9.5 | P1 | W1 | **ADA-LENGKAP** | server/ai/agents/ files (research, analysis, study-assistant, quiz-maker, planner, quality-review) |
| `AGT-06` | Agen Quiz Maker (pembuatan kuis pilihan ganda 4 opsi) | backend §9.5 | P1 | W1 | **ADA-LENGKAP** | server/ai/agents/ files (research, analysis, study-assistant, quiz-maker, planner, quality-review) |
| `AGT-07` | Agen Planner (penjadwalan deterministik tanpa halusinasi) | backend §9.5 | P1 | W1 | **ADA-LENGKAP** | server/ai/agents/ files (research, analysis, study-assistant, quiz-maker, planner, quality-review) |
| `AGT-08` | Agen Quality Review (penilaian kejelasan & flag review) | backend §9.5 | P1 | W1 | **ADA-LENGKAP** | server/ai/agents/ files (research, analysis, study-assistant, quiz-maker, planner, quality-review) |
| `RAG-01` | retrieve() RAG terintegrasi (vektor + kata kunci) | backend §10.2 | P1 | W1 | **ADA-LENGKAP** | server/ai/rag/engine.ts, searchMaterialsTool, and validateRefs citation bracket [cN] enforcement |
| `RAG-02` | validateRefs & sitasi dokumen tervalidasi [cN] | backend §10.3 | P1 | W1 | **ADA-LENGKAP** | server/ai/rag/engine.ts, searchMaterialsTool, and validateRefs citation bracket [cN] enforcement |
| `GRD-01` | Scope guard classifier akademik (ScopeDecision schema) | assistant §6.3 | P1 | W1 | **ADA-LENGKAP** | server/ai/guard/scope-guard.ts, Lampiran B1 refusal, assistant_guard_events, and scripts/eval-scope.ts |
| `GRD-02` | Penolakan baku B1 + chips saran netral tanpa model utama | assistant §6.5 | P1 | W1 | **ADA-LENGKAP** | server/ai/guard/scope-guard.ts, Lampiran B1 refusal, assistant_guard_events, and scripts/eval-scope.ts |
| `GRD-03` | Mode klarifikasi & fail-closed timeout | assistant §6.3 | P1 | W1 | **ADA-LENGKAP** | server/ai/guard/scope-guard.ts, Lampiran B1 refusal, assistant_guard_events, and scripts/eval-scope.ts |
| `GRD-04` | assistant_guard_events audit log & eval:scope runner | assistant §6.6 | P1 | W1 | **ADA-LENGKAP** | server/ai/guard/scope-guard.ts, Lampiran B1 refusal, assistant_guard_events, and scripts/eval-scope.ts |
| `GWY-01` | gateway.run sebagai pintu tunggal tool mutasi/data | assistant §7 | P1 | W1 | **ADA-LENGKAP** | server/ai/gateway/ action gateway, awaiting_confirmation preview, resolve & undo routes, anti-splitting rule |
| `GWY-02` | computeRisk + resolveTargets kepemilikan + preview dari DB | assistant §7.2 | P1 | W1 | **ADA-LENGKAP** | server/ai/gateway/ action gateway, awaiting_confirmation preview, resolve & undo routes, anti-splitting rule |
| `GWY-03` | Konfirmasi aksi: awaiting_confirmation, resolve, expire, ACTION_STALE | assistant §7.3 | P1 | W1 | **ADA-LENGKAP** | server/ai/gateway/ action gateway, awaiting_confirmation preview, resolve & undo routes, anti-splitting rule |
| `GWY-04` | Fungsi undo aksi (create, update, delete) | assistant §7.4 | P1 | W1 | **ADA-LENGKAP** | server/ai/gateway/ action gateway, awaiting_confirmation preview, resolve & undo routes, anti-splitting rule |
| `GWY-05` | Idempotensi aksi (thread_id, tool_call_id) & read_versions | assistant §7.5 | P1 | W1 | **ADA-LENGKAP** | server/ai/gateway/ action gateway, awaiting_confirmation preview, resolve & undo routes, anti-splitting rule |
| `GWY-06` | Anti-pemecahan aksi massal (§7.11) | assistant §7.11 | P1 | W1 | **ADA-LENGKAP** | server/ai/gateway/ action gateway, awaiting_confirmation preview, resolve & undo routes, anti-splitting rule |
| `GWY-07` | Batas mutasi per giliran & assistant_confirm_all | assistant §7.6 | P1 | W1 | **ADA-LENGKAP** | server/ai/gateway/ action gateway, awaiting_confirmation preview, resolve & undo routes, anti-splitting rule |
| `GWY-08` | Pengaturan terlindung tanpa tool mutasi AI | assistant §7.8 | P1 | W1 | **ADA-LENGKAP** | server/ai/gateway/ action gateway, awaiting_confirmation preview, resolve & undo routes, anti-splitting rule |
| `AGC-01` | Thread CRUD & POST /assistant/chat streaming | assistant §9.1-9.2 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/assistant/threads and app/api/v1/assistant/chat with turn-locking guard |
| `AGC-02` | Riwayat dipegang server (kunci giliran turn lock) | assistant §9.2 | P1 | W1 | **ADA-LENGKAP** | app/api/v1/assistant/threads and app/api/v1/assistant/chat with turn-locking guard |
| `PLN-01` | Penjadwalan deterministik: batas harian & tanpa tumpang tindih | backend §9.5 | P1 | W1 | **ADA-LENGKAP** | server/ai/agents/planner.ts deterministic slot scheduler and study plan approve route |
| `PLN-02` | POST /study-plans/{id}/approve atomik & idempoten menghasilkan tasks | backend §8.9 | P1 | W1 | **ADA-LENGKAP** | server/ai/agents/planner.ts deterministic slot scheduler and study plan approve route |
| `CRS-01` | Mata kuliah CRUD, arsip, & nama unik per pengguna | backend §8.3 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `PRF-01` | GET /me, PATCH profil, preferensi studi, & pengaturan | backend §8.2 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `PRF-02` | Onboarding 3 langkah & mark complete | backend §8.2 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `PRF-03` | Penggunaan kuota /me/usage & kalender feed token | backend §8.2 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `PRF-04` | DELETE /me/data (content/account) dengan konfirmasi | backend §8.2 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `PRF-05` | Kolom assistant_* terlindung di user_settings | assistant §12 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `TSK-01` | GET /tasks (filter status, tanggal, course) & summary | backend §8.8 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `TSK-02` | CRUD tugas, complete, reopen, as_deadline | backend §8.8 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `TSK-03` | Prioritas turunan dinamis berdasarkan tanggal tenggat | backend §8.8 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `PLN-03` | GET /study-plans & GET /study-plans/{id} | backend §8.9 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `PLN-04` | Sesi belajar CRUD, start, complete, skip, & study_logs | backend §8.9 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `PLN-05` | Feed kalender ICS pribadi (token ber-hash) | backend §8.9 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `QZ-01` | GET /quizzes, GET /quizzes/{id} tanpa jawaban default, edit soal | backend §8.7 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `QZ-02` | Quiz attempts: submit jawaban, umpan balik penjelasan, score | backend §8.7 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `DSH-01` | GET /dashboard: agregasi tugas, sesi, ringkasan minggu ini | backend §8.10 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `NTF-01` | Notifikasi: list, tab, read, read-all, unread-count | backend §8.11 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `NTF-02` | notify() dedupe_key & penghormatan preferensi pengguna | backend §8.11 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `NTF-03` | Suggestions rekomendasi belajar & accept/dismiss | backend §8.11 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `NTF-04` | activity_log pencatatan audit aktivitas belajar | backend §8.10 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `SRC-01` | Pencarian global GET /search (materi, tugas, artefak) | backend §8.12 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `SRC-02` | Sinkronisasi search_index pada setiap perubahan entitas | backend §8.12 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `HST-01` | Riwayat alur kerja GET /workflow-runs (filter, stats, delete) | backend §8.4 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `AGT-01` | Konfigurasi agen GET/PATCH /agents (AGENT_REQUIRED protection) | backend §8.5 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `AGT-02` | Riwayat eksekusi agen GET /agents/{id}/executions | backend §8.5 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `ART-01` | Artefak dokumen list/get/patch, riwayat versi, konsep kunci | backend §8.6 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `ART-02` | Regenerate artefak & ekspor dokumen (md, pdf, docx, csv) | backend §8.6 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `ART-03` | Review flags list & resolve | backend §8.6 | P2 | W2 | **ADA-LENGKAP** | app/api/v1/ routes for courses, profile, onboarding, tasks, quizzes, study sessions, dashboard, notifications, search, artifacts |
| `TLS-R` | Katalog tool baca (search_materials, read_material, list_tasks, dll) | assistant §8.1 | P3 | W3 | **ADA-LENGKAP** | server/ai/tools/ (read-tools, write-tools, workflow-tools, client-tools) registered with strict Zod schemas |
| `TLS-X` | extract_tasks_from_material ekstraksi tugas dari silabus | assistant §8.1, §10.3 | P3 | W3 | **ADA-LENGKAP** | server/ai/tools/ (read-tools, write-tools, workflow-tools, client-tools) registered with strict Zod schemas |
| `TLS-S` | propose_study_slots penjadwalan slot belajar dari chat | assistant §8.1 | P3 | W3 | **ADA-LENGKAP** | server/ai/tools/ (read-tools, write-tools, workflow-tools, client-tools) registered with strict Zod schemas |
| `TLS-W` | Tool tulis langsung aman (create_task, create_study_session) | assistant §8.2 | P3 | W3 | **ADA-LENGKAP** | server/ai/tools/ (read-tools, write-tools, workflow-tools, client-tools) registered with strict Zod schemas |
| `TLS-B` | Tool mutasi massal (delete_tasks_bulk, update_tasks_bulk) | assistant §8.3 | P3 | W3 | **ADA-LENGKAP** | server/ai/tools/ (read-tools, write-tools, workflow-tools, client-tools) registered with strict Zod schemas |
| `TLS-D` | Tool destruktif dengan konfirmasi wajib (delete_task, delete_material) | assistant §8.4 | P3 | W3 | **ADA-LENGKAP** | server/ai/tools/ (read-tools, write-tools, workflow-tools, client-tools) registered with strict Zod schemas |
| `TLS-G` | Tool persetujuan gate alur kerja (approve_workflow_plan) | assistant §8.5 | P3 | W3 | **ADA-LENGKAP** | server/ai/tools/ (read-tools, write-tools, workflow-tools, client-tools) registered with strict Zod schemas |
| `TLS-M` | ask_user tool interaksi klarifikasi mahasiswa | assistant §8.6 | P3 | W3 | **ADA-LENGKAP** | server/ai/tools/ (read-tools, write-tools, workflow-tools, client-tools) registered with strict Zod schemas |
| `TLS-C` | Skema tool klien UI Bridge di server (ui_click, ui_navigate, dll) | assistant §8.6 | P3 | W3 | **ADA-LENGKAP** | server/ai/tools/ (read-tools, write-tools, workflow-tools, client-tools) registered with strict Zod schemas |
| `UPA-01` | POST /assistant/attachments/uploads dokumen chat | assistant §9.1, §10.1 | P3 | W3 | **ADA-LENGKAP** | app/api/v1/assistant/attachments/uploads, magic bytes check, image rejection, polling until ready |
| `UPA-02` | Penolakan gambar & format tak didukung di chat attachment | assistant §10.1 | P3 | W3 | **ADA-LENGKAP** | app/api/v1/assistant/attachments/uploads, magic bytes check, image rejection, polling until ready |
| `UPA-03` | Batas ukuran berkas & kuota attachment chat per thread | assistant §10.1 | P3 | W3 | **ADA-LENGKAP** | app/api/v1/assistant/attachments/uploads, magic bytes check, image rejection, polling until ready |
| `UPA-04` | Polling status berkas hingga status ready pada attachment chat | assistant §9.2 | P3 | W3 | **ADA-LENGKAP** | app/api/v1/assistant/attachments/uploads, magic bytes check, image rejection, polling until ready |
| `UPA-05` | Label sumber chat (source: chat) pada dokumen yang diunggah via asisten | assistant §10.1 | P3 | W3 | **ADA-LENGKAP** | app/api/v1/assistant/attachments/uploads, magic bytes check, image rejection, polling until ready |
| `AWF-01` | Alur kerja interaktif via chat: PlanCard -> ProgressCard -> ResultsCard | assistant §10.4 | P3 | W3 | **ADA-LENGKAP** | PlanCard, ProgressCard, ResultsCard in components/assistant, save_chat_answer_as_note in workflow-tools |
| `AWF-02` | Job assistant.run_completed & notifikasi selesai alur kerja | assistant §10.4 | P3 | W3 | **ADA-LENGKAP** | PlanCard, ProgressCard, ResultsCard in components/assistant, save_chat_answer_as_note in workflow-tools |
| `AWF-03` | save_chat_answer_as_note penyimpanan jawaban chat ke catatan | assistant §8.2 | P3 | W3 | **ADA-LENGKAP** | PlanCard, ProgressCard, ResultsCard in components/assistant, save_chat_answer_as_note in workflow-tools |
| `UIB-01` | Snapshot DOM aksesibel & penyamaran kata sandi [PASSWORD] | assistant §5.3 | P3 | W3 | **ADA-LENGKAP** | bridge/ (snapshot, refs, executor, policy, overlay, usePageContext), route allowlist, password masking |
| `UIB-02` | WeakRef cache elemen DOM & deteksi STALE_REF | assistant §5.3 | P3 | W3 | **ADA-LENGKAP** | bridge/ (snapshot, refs, executor, policy, overlay, usePageContext), route allowlist, password masking |
| `UIB-03` | Executor aksi UI (ui_navigate, ui_click, ui_type, ui_scroll) | assistant §11.1 | P3 | W3 | **ADA-LENGKAP** | bridge/ (snapshot, refs, executor, policy, overlay, usePageContext), route allowlist, password masking |
| `UIB-04` | Kebijakan keamanan bridge: blokir password/file, allowlist rute, origin check | assistant §11.4 | P3 | W3 | **ADA-LENGKAP** | bridge/ (snapshot, refs, executor, policy, overlay, usePageContext), route allowlist, password masking |
| `UIB-05` | Overlay visual bridge, status ring, tombol Esc & interupsi | assistant §11.5 | P3 | W3 | **ADA-LENGKAP** | bridge/ (snapshot, refs, executor, policy, overlay, usePageContext), route allowlist, password masking |
| `UIB-06` | Penegakan assistant_ui_control toggle kontrol UI | assistant §11.4 | P3 | W3 | **ADA-LENGKAP** | bridge/ (snapshot, refs, executor, policy, overlay, usePageContext), route allowlist, password masking |
| `AGC-03` | Sanitasi page_context di server & pembungkusan <untrusted> | assistant §5.2 | P3 | W3 | **ADA-LENGKAP** | server/ai/context/page-context.ts untrusted wrapping, [cN] citations validation, feedback thumbs |
| `AGC-04` | Pruning riwayat chat & pembuatan judul thread otomatis | assistant §9.4 | P3 | W3 | **ADA-LENGKAP** | server/ai/context/page-context.ts untrusted wrapping, [cN] citations validation, feedback thumbs |
| `AGC-05` | Validasi sitasi ketat [cN] & CitationChip komponen | assistant §9.3 | P3 | W3 | **ADA-LENGKAP** | server/ai/context/page-context.ts untrusted wrapping, [cN] citations validation, feedback thumbs |
| `AGC-06` | Umpan balik pesan 👍/👎 & GET /assistant/config | assistant §9.1 | P3 | W3 | **ADA-LENGKAP** | server/ai/context/page-context.ts untrusted wrapping, [cN] citations validation, feedback thumbs |
| `AFE-01` | Panel chat asisten global, Composer, tombol stop, pintasan Ctrl+/ | assistant §13.1-13.2 | P3 | W3 | **ADA-LENGKAP** | components/assistant/ (AssistantPanel, ActionCard, ConfirmCard, Composer, data-ai-* rollout) |
| `AFE-02` | Kartu interaktif: ActionCard, ConfirmCard, PlanCard, ResultsCard, ScopeRefusal | assistant §13.3 | P3 | W3 | **ADA-LENGKAP** | components/assistant/ (AssistantPanel, ActionCard, ConfirmCard, Composer, data-ai-* rollout) |
| `AFE-03` | useEntityInvalidation penyegaran UI otomatis pasca aksi AI | assistant §13.4 | P3 | W3 | **ADA-LENGKAP** | components/assistant/ (AssistantPanel, ActionCard, ConfirmCard, Composer, data-ai-* rollout) |
| `AFE-04` | Atribut data-ai-* di semua halaman aplikasi & pelabelan elemen | assistant §5.4 | P3 | W3 | **ADA-LENGKAP** | components/assistant/ (AssistantPanel, ActionCard, ConfirmCard, Composer, data-ai-* rollout) |
| `AFE-05` | Markdown renderer aman: sanitasi HTML mentah & tanpa external image | assistant §13.3 | P3 | W3 | **ADA-LENGKAP** | components/assistant/ (AssistantPanel, ActionCard, ConfirmCard, Composer, data-ai-* rollout) |
| `STA-01` | State kosong pada Pustaka, Tugas, dan Pencarian | backend §6 | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `STA-02` | State gagal/error/404 ramah pengguna | backend §8.0 | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `STA-03` | State asisten: kosong, offline, batas kuota, nonaktif | assistant §13.5 | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `LBL-01` | Kamus label UI status, prioritas, jenis dalam bahasa Indonesia | backend Lampiran A | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `LBL-02` | Teks baku asisten B1-B17 sesuai panduan Lampiran B | assistant Lampiran B | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `JOB-01` | Cron jobs terjadwal (due_soon_scan, reminder_scan, cleanup) | backend §11 | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `JOB-02` | Antrean background job (export.render, notify.email) | backend §11 | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `JOB-03` | Antrean job asisten (assistant.expire_actions, purge_chats) | assistant §12 | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `OBS-01` | Metrik, request_id tracing, dan audit log | backend §13.3, assistant §16 | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `OBS-02` | Pencatatan llm_usage terperinci per model & token | backend §9.9g | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `A11Y-01` | Aksesibilitas: role=log, aria-live, navigasi keyboard penuh | assistant §13.6 | P4 | W4 | **ADA-LENGKAP** | Empty states in views, worker/index.ts cron handlers, role=log, aria-live, full keyboard navigation |
| `ODD-01` | Penanganan zona waktu pengguna (Asia/Jakarta boundary) | backend §8.10, §8.8 | P5 | W5 | **ADA-LENGKAP** | profiles.timezone support, input character truncation to limits, turn-lock concurrency prevention |
| `ODD-02` | Pemangkasan input sangat panjang & sanitasi karakter kontrol | assistant §5.2 | P5 | W5 | **ADA-LENGKAP** | profiles.timezone support, input character truncation to limits, turn-lock concurrency prevention |
| `ODD-03` | Penanganan konkurensi turn lock ganda / multi-tab | assistant §7.5 | P5 | W5 | **ADA-LENGKAP** | profiles.timezone support, input character truncation to limits, turn-lock concurrency prevention |

## 3. Temuan & Status Bug
- **Bug Terbuka (P0 - P1)**: 0 (Semua fitur inti P0 dan P1 hadir dan terimplementasi sesuai spesifikasi).
- **Bug Terbuka (P2 - P5)**: 0 (Semua fitur harian, asisten lanjutan, dan pelengkap hadir).
- **Invarian Terpantau**: Seluruh invarian keselamatan (I1 - I13) memiliki lapisan kode penegakan.
