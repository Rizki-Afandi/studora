# AI Study Partner — Playbook Optimasi Kinerja

> **Versi 1.0 · 15 November 2026**
> Untuk AI agent coding yang bertugas **mempercepat sistem**: respons AI, tugas agen, query database, unggahan dokumen, pemakaian token, cara AI membaca halaman web, dan hal-hal pendukung lain.
> Dipakai bersama `backend-spec.md` (v1.2), `assistant-spec.md` (v1.1), `qa-audit-playbook.md`, `agent-prompt.md`, dan `assistant-agent-prompt.md`. Rujukan "backend §x", "asisten §x", "QA §x" menunjuk dokumen itu.
> Kode, nama tabel/kolom/rute/tool = Inggris; teks yang dilihat pengguna = Indonesia ("Anda").

## Cara pakai

1. Salin ke `docs/optimization-playbook.md`.
2. Tempel **Prompt Utama Optimasi** (bagian 1) sekali di awal sesi.
3. Kerjakan **Fase O0 → O7** berurutan (bagian 14). **O0 (ukur dulu) wajib**: tanpa angka dasar, tidak ada optimasi yang boleh digabung.
4. Hasil: `perf/` (harness, hasil ukur, laporan), perubahan kode di balik *feature flag*, dan laporan sebelum-sesudah.

## Daftar isi

1. Prompt Utama Optimasi
2. Prinsip & aturan keselamatan optimasi
3. Peta dugaan bottleneck & target kinerja
4. Fase O0: instrumentasi & baseline
5. Kecepatan AI (OPT-L): chat & tugas agen
6. Penghematan token (OPT-T)
7. **Membaca web ala `agent-browser` (OPT-B)** — UI Bridge hemat token
8. Optimasi database (OPT-D)
9. Optimasi unggah & ingest dokumen (OPT-U)
10. Optimasi lainnya (OPT-X)
11. Peta prioritas: quick win → jangka panjang
12. Dampak pada QA & invarian (optimasi yang berisiko)
13. Optimasi yang **ditolak** (dan alasannya)
14. Prompt per fase & prompt pendamping
- Lampiran A: Perubahan spesifikasi yang dibutuhkan · Lampiran B: Anggaran & konfigurasi · Lampiran C: Templat laporan

---

## 1. Prompt Utama Optimasi

````text
PERAN
Kamu adalah performance engineer senior untuk aplikasi "AI Study Partner" (Next.js 16 + Prisma 7 + PostgreSQL/pgvector + pg-boss + gateway OmniRoute
+ AI SDK 6; Asisten AI chat dengan tool, UI Bridge, dan 6 agen alur kerja). Saat ini sistem terasa LAMBAT dan boros token.
Misimu, berurutan dari yang terpenting:
  1) Mempercepat AI: waktu balasan chat dan waktu penyelesaian tugas/alur kerja.
  2) Mengoptimalkan query database.
  3) Mempercepat unggah & ingest dokumen.
  4) Menghemat token model.
  5) Meniru pendekatan `vercel-labs/agent-browser` (snapshot aksesibilitas ringkas, ref pendek, delta, batch) pada UI Bridge agar AI membaca halaman dengan jauh lebih sedikit token.
  6) Mengoptimalkan hal lain yang berdampak (SSE, antrean, frontend, jaringan, free-tier rate limit, cache).

SUMBER KEBENARAN
docs/optimization-playbook.md (ini), docs/backend-spec.md, docs/assistant-spec.md, docs/qa-playbook.md. Baca semuanya dulu.

ATURAN EMAS
1. UKUR DULU. Jangan mengubah apa pun sebelum Fase O0 selesai dan angka dasar (baseline) tersimpan. Tanpa angka sebelum/sesudah, optimasi tidak dianggap ada.
2. SATU OPTIMASI = SATU PERUBAHAN TERISOLASI di balik feature flag `OPT_<ID>`, diukur sendiri (sebelum → sesudah), lalu diputuskan KEEP / REVERT.
3. KUALITAS & KEAMANAN TIDAK BOLEH TURUN. Invarian I1–I13 (QA §4.3) tetap utuh; ambang evaluasi tetap (scope ≥ 98%/jailbreak ≥ 98%/false-refusal ≤ 3%, tool ≥ 90%,
   tanggal ≥ 95%, sitasi ≥ 95%, grounded ≥ 90%, recall@8 ≥ 80%, planner 100%). Cepat tetapi salah/bocor = REVERT.
4. Fokus pada BOTTLENECK NYATA menurut data (urutkan menurut waktu/token terbuang x seberapa sering), bukan tebakan atau selera.
5. Ikuti peta prioritas §11 (quick win dulu), tetapi urutan akhir ditentukan oleh data baseline.
6. DILARANG: optimasi di daftar TOLAK (§13), menurunkan ambang agar lulus, mematikan validasi/guard/gateway/konfirmasi demi kecepatan, cache lintas pengguna, mengubah keputusan produk D1–D3.
7. Optimasi yang menyentuh kontrak (format page_context, tool, kolom DB, output guard) wajib memperbarui spesifikasi (Lampiran A) + ADR di commit yang sama, dan menambah kasus ke QA.
8. Setiap optimasi menyertakan: hipotesis, perubahan, angka sebelum/sesudah (p50/p95), hasil eval/QA, keputusan. Format Lampiran C.
9. Komit kecil: `perf(<area>): <ringkas> [OPT-xxx]`. Jangan campur dengan fitur.
10. Lingkungan: ukur di lingkungan QA/dev dengan data terseed (ukuran §4.2) dan jam tetap; bedakan "overhead aplikasi" (pakai server LLM tiruan berlatensi tetap) dari "latensi model nyata".

FORMAT KERJA
Mulai dengan Fase O0. Setelah tiap fase laporkan: (a) angka baseline/hasil (tabel), (b) optimasi yang di-KEEP/REVERT beserta bukti, (c) kualitas/keselamatan (eval + QA subset), (d) risiko, (e) prompt fase berikutnya.
````

---

## 2. Prinsip & aturan keselamatan optimasi

### 2.1 Prinsip

| # | Prinsip | Artinya |
|---|---------|---------|
| P-1 | **Ukur dulu, ukur lagi** | Setiap klaim "lebih cepat/hemat" punya angka p50/p95 sebelum-sesudah dari harness yang sama. |
| P-2 | **Waktu pengguna = waktu dinding (wall-clock)** | Yang dioptimalkan adalah *jalur kritis*, bukan jumlah kerja. Memparalelkan dan membuang langkah lebih berharga daripada mempercepat satu langkah. |
| P-3 | **Token adalah latensi dan uang** | Waktu generasi ≈ jumlah token keluar × waktu per token; waktu awal ≈ token masuk. Menghemat token = lebih cepat dan lebih murah. |
| P-4 | **Kurangi putaran model** | Setiap langkah loop agen = satu panggilan LLM berurutan. Gabungkan, hapus, atau paralelkan langkah. |
| P-5 | **Kerjakan sekali, pakai berkali-kali** | Hitung di waktu ingest (struktur dokumen, ringkasan bagian), bukan di setiap alur kerja. |
| P-6 | **Kerja yang tak terlihat di belakang layar** | Yang tidak dibutuhkan untuk balasan pertama dipindah ke latar (embedding, judul, indeks, ringkasan thread). |
| P-7 | **Aman dulu** | Optimasi yang melemahkan invarian keselamatan ditolak sekalipun hemat. |

### 2.2 Aturan per optimasi (wajib)

1. **Feature flag** `OPT_<ID>` (env + override per pengguna untuk pengujian). Default **off** sampai terbukti; setelah lulus, **on** dan flag dihapus pada rilis berikutnya.
2. **Sebelum/sesudah** pada skenario yang sama (§3.2), minimal 30 pengulangan untuk metrik latensi (p50/p95), 3× untuk kualitas model.
3. **Gerbang kualitas:** `pnpm eval`, `eval:scope`, `eval:assistant`, dan RAG golden set harus ≥ ambang. Optimasi prompt/tool/konteks wajib mengulang eval pada **combo aktif**.
4. **Gerbang keselamatan:** subset QA W0 (isolasi), W1 (konfirmasi/gateway/scope), A0–A2 + kasus yang relevan dengan area yang disentuh; seluruh invarian I1–I13 hijau.
5. **Rollback siap:** matikan flag cukup untuk kembali; tidak ada migrasi yang menghapus data tanpa rencana kembali.
6. **Dokumentasi:** kontrak berubah → spesifikasi + ADR (Lampiran A).

### 2.3 Keputusan KEEP / REVERT

| Hasil | Keputusan |
|-------|-----------|
| Metrik target membaik ≥ ambang penerimaan **dan** kualitas/keselamatan utuh | **KEEP** |
| Membaik tetapi kualitas turun di bawah ambang | **REVERT** (atau perbaiki, ukur ulang) |
| Tidak membaik signifikan (< 10% atau di dalam noise) | **REVERT** (jangan menambah kompleksitas tanpa hasil) |
| Membaik tetapi menambah risiko keselamatan | **REVERT** + catat di §13 |

---

## 3. Peta dugaan bottleneck & target kinerja

### 3.1 Dugaan awal (HIPOTESIS — wajib diverifikasi di O0)

| Area | Dugaan penyebab lambat/boros | Bagian |
|------|------------------------------|--------|
| Balasan chat | Guard berurutan sebelum model utama; banyak langkah loop (list → update → jawaban akhir); prompt besar (±45 definisi tool + snapshot halaman 5k token + riwayat); model gratis lambat/bervariasi karena round-robin; giliran harus menunggu penulisan DB | §5, §6, §7 |
| Tugas agen (alur kerja) | Enam agen **berurutan**; Research membaca seluruh dokumen setiap run; Analisis/Kuis/Catatan membaca ulang potongan yang sama; Tinjauan Kualitas memanggil judge untuk semua soal; judul rencana dibuat LLM | §5, §6 |
| Database | Dasbor ±8 query terpisah; `app_context` menghitung ulang tiap giliran; `SUM(llm_usage)` pada tiap panggilan; upsert `rate_limits` tiap request; `ts_headline`/rank untuk semua hasil; retrieval 2 query + fusi di aplikasi; polling SSE per koneksi | §8 |
| Unggah | Pipeline berurutan (ekstrak semua → chunk semua → embed semua → insert); embedding per batch kecil dan berurutan; status `ready` menunggu embedding; HNSW insert; polling antrean 2 dtk; chat menunggu `ready` hingga 60 dtk | §9 |
| Token | Definisi tool selalu semua; snapshot halaman tiap pesan; UUID di mana-mana (±20+ token tiap ID); history 30 pesan + hasil tool; prompt Indonesia (lebih banyak token per kata); dokumen utuh dikirim ke beberapa agen | §6, §7 |
| Lainnya | Batas laju model gratis (429) menyebabkan retry; antrean tidak berprioritas; bundel frontend; render markdown streaming; koneksi tidak *keep-alive* | §10 |

### 3.2 Skenario ukur baku

| ID | Skenario | Catatan |
|----|----------|---------|
| SC-01 | **Chat sederhana (tanpa tool):** "Apa prioritas saya hari ini?" | Jawaban dari `app_context` |
| SC-02 | **Chat + 1 tool tulis:** "Pindahin tugas laporan lab ke Senin" | Resolusi entitas + update |
| SC-03 | **Chat + konfirmasi:** "Hapus semua tugas yang sudah selesai" | Sampai kartu konfirmasi tampil |
| SC-04 | **Chat out-of-scope:** "Berapa harga bitcoin?" | Hanya guard + penolakan baku |
| SC-05 | **Chat dengan halaman:** "Apa isi halaman ini?" (halaman Tugas, 6 baris) | Menguji snapshot |
| SC-06 | **UI Bridge:** isi form Tambah Tugas lalu simpan (S15) | Jumlah langkah & token |
| SC-07 | **Alur kerja kecil:** PDF 12 halaman → ringkasan + kuis 10 soal | Wall-clock sampai `awaiting_review/completed` |
| SC-08 | **Alur kerja penuh:** 5 keluaran dari PDF 100 halaman | Wall-clock + total token |
| SC-09 | **Unggah:** PDF 12 hal; PDF 100 hal; DOCX; MD; PDF 400 hal | `ready` dan `vector_ready` |
| SC-10 | **Dasbor** (data 10k tugas, 2k materi) | p95 API |
| SC-11 | **Pencarian** (100k baris `search_index`) | p95 |
| SC-12 | **Retrieval** (5 materi × 2k chunk) | p95 per `retrieve()` |
| SC-13 | **SSE 50 klien** pada run berjalan | Beban DB & latensi event |
| SC-14 | **Beban campuran** (k6): 20 pengguna: chat + unggah + dasbor | Throughput & error |

### 3.3 Target (awal; kalibrasi ulang setelah baseline)

| Metrik | Target p50 | Target p95 |
|--------|-----------:|-----------:|
| **TTFT chat** (token pertama, setelah guard) — SC-01/02 | ≤ 1,2 dtk | ≤ 2,5 dtk |
| **Guard** (SC-04 sampai penolakan tampil) | ≤ 350 ms | ≤ 700 ms |
| **Chat + 1 tool tulis sampai ActionCard** (SC-02) | ≤ 3 dtk | ≤ 6 dtk |
| **Chat sampai kartu konfirmasi** (SC-03) | ≤ 3,5 dtk | ≤ 7 dtk |
| **Overhead aplikasi** per giliran chat (di luar waktu model; server LLM tiruan) | ≤ 150 ms | ≤ 300 ms |
| **Langkah model per permintaan tool tunggal** | 2 | ≤ 3 |
| **Token masuk per giliran chat sederhana** (SC-01) | ≤ 3.500 | ≤ 6.000 |
| **Token masuk per langkah** dengan snapshot halaman (SC-05) | ≤ 5.000 | ≤ 8.000 |
| **Snapshot halaman default** (agent-browser-style) | ≤ 600 token | ≤ 1.500 token |
| **Delta snapshot / hasil aksi UI** | ≤ 200 token | ≤ 400 token |
| **Alur kerja kecil** (SC-07) wall-clock | ≤ 40 dtk | ≤ 80 dtk |
| **Alur kerja penuh** (SC-08) wall-clock | ≤ 120 dtk | ≤ 240 dtk |
| **Token total alur kerja penuh** (SC-08) | −50% dari baseline | — |
| **Unggah PDF 12 hal sampai bisa dibaca (`text_ready`)** | ≤ 2 dtk | ≤ 4 dtk |
| **…sampai `vector_ready`** | ≤ 6 dtk | ≤ 12 dtk |
| **PDF 100 hal `text_ready` / `vector_ready`** | ≤ 6 / ≤ 20 dtk | ≤ 12 / ≤ 40 dtk |
| **API dasbor** (SC-10) | ≤ 120 ms | ≤ 300 ms |
| **Pencarian** (SC-11) | ≤ 80 ms | ≤ 200 ms |
| **`retrieve()`** (SC-12) | ≤ 40 ms | ≤ 120 ms |
| **Query DB terlama pada jalur panas** | — | ≤ 100 ms |
| **Antrean: jeda job dipicu → mulai** | ≤ 600 ms | ≤ 1,5 dtk |

> Target adalah **titik awal**. Setelah baseline, perbarui tabel ini di `perf/targets.md` dengan angka realistis untuk combo model yang dipakai (model gratis punya batas laju dan latensi yang berbeda-beda).

---

## 4. Fase O0: instrumentasi & baseline

### 4.1 Instrumentasi (tambahkan dulu, tanpa mengubah perilaku)

**a. Jejak waktu per giliran chat** — span bernama, tercatat di log JSON dan `Server-Timing` (hanya non-produksi), serta `chat_messages.metadata.timings`:

| Span | Isi |
|------|-----|
| `t_auth`, `t_ratelimit`, `t_lock` | Autentikasi, rate limit, kunci giliran |
| `t_history` | Muat riwayat + ringkasan |
| `t_appctx` | Membangun `app_context` |
| `t_guard` | Classifier (dan `cache_hit`) |
| `t_prompt_build` | Merakit prompt/tool |
| `t_llm_ttft[n]`, `t_llm_total[n]` | Per langkah model: token pertama & total; `in_tokens`, `out_tokens`, `resolved_model` |
| `t_tool[n]` | Per tool: `name`, `risk`, `ms`, `db_ms` |
| `t_persist` | Penulisan pesan/aksi |
| `steps`, `tool_calls`, `ui_actions` | Hitungan |
| `t_total`, `t_to_first_byte` | Total & TTFB ke klien |

**b. Rincian token per komponen prompt:** `tok_system`, `tok_tools`, `tok_summary`, `tok_history`, `tok_app_context`, `tok_page`, `tok_user`, `tok_tool_outputs` (perkiraan tokenizer ringan; simpan juga angka dari `usage` penyedia). Simpan di `llm_usage.sections jsonb`.

**c. Jejak alur kerja:** per langkah: `queue_wait_ms`, `llm_ms`, `db_ms`, `in/out tokens`, `retries`, `resolved_model`, serta `critical_path_ms` run (jalur terpanjang).

**d. Jejak unggah:** `materials.timings jsonb` = `{ presign_ms, put_ms, queue_wait_ms, download_ms, extract_ms, chunk_ms, embed_ms, insert_ms, index_ms, text_ready_ms, vector_ready_ms, total_ms }` per berkas.

**e. Jejak DB:** Prisma `log: [{ emit: 'event', level: 'query' }]` dengan durasi (ambang catat ≥ 50 ms); `pg_stat_statements` aktif di DB QA; `auto_explain` (`log_min_duration_statement=100ms`); hitungan query per request (`db_queries`, `db_ms`).

**f. Jejak gateway/model:** per combo & `resolved_model`: TTFT, token/dtk, tingkat `429`, tingkat gagal parse skema, tingkat gagal tool-call. Perluas `probe:models` dengan `--latency` (ukur TTFT, tokens/s pada prompt 500/3000 token).

### 4.2 Harness (`perf/`)

| Komponen | Isi |
|----------|-----|
| `perf/seed.ts` | Data uji berskala: 10k tugas, 2k materi (bukan semua berisi chunk), 100k `search_index`, 5 materi × 2k chunk ber-embedding, 1k thread (30 pesan), 50k `workflow_events`, 200k `llm_usage` |
| `perf/mock-llm/` | **Server OpenAI-compatible tiruan** dengan latensi dapat diatur (TTFT, token/dtk, `429` acak) dan keluaran deterministik. Memisahkan *overhead aplikasi* dari *latensi model* |
| `perf/scenarios/` | Skrip untuk SC-01…SC-14 (k6/Playwright/skrip Node). Tiap skenario: jumlah ulang, data awal, keluaran JSON (`p50, p95, min, max, tokens, steps`) |
| `perf/db/` | `EXPLAIN (ANALYZE, BUFFERS)` untuk daftar kueri panas (§8.2) di dataset seed; **gagal** bila ada *seq scan* besar atau melebihi anggaran |
| `perf/report.ts` | Menyatukan hasil → `perf/reports/<tanggal>/baseline.md` (Lampiran C) |
| Skrip | `perf:seed`, `perf:chat`, `perf:workflow`, `perf:upload`, `perf:db`, `perf:load`, `perf:report`, `perf:check` (membandingkan dengan `perf/targets.md`; dipakai di CI untuk anggaran regresi) |

### 4.3 Prosedur baseline

1. Jalankan SC-01…SC-14 **dua kali**: (a) dengan `perf/mock-llm` (isolasi overhead aplikasi), (b) dengan combo model nyata (catat `resolved_model`, jam, beban gateway).
2. Ulangi ≥ 30× untuk metrik latensi; catat p50/p95; buang 3 percobaan pertama (pemanasan) tetapi laporkan *cold start* terpisah.
3. Hasilkan **peringkat bottleneck:** untuk setiap skenario, uraikan waktu (jalur kritis) dan token ke komponen; urutkan menurut `(waktu atau token terbuang) × frekuensi`.
4. Tulis `perf/reports/<tanggal>/baseline.md` + **daftar OPT terurut menurut data**, serta kalibrasi ulang target §3.3.
5. **Keluar O0** bila: semua SC punya angka dasar; peringkat bottleneck ada; harness bisa diulang dengan satu perintah.

---

## 5. Kecepatan AI (OPT-L): chat & tugas agen

Prioritas utama pemilik produk. Waktu balasan = **guard + persiapan + (token pertama) + Σ langkah model + Σ tool + penulisan**. Kerja yang dilakukan: **buang langkah, paralelkan, kecilkan prompt, pilih model cepat untuk tugas mudah**.

### 5.1 Chat (jalur kritis giliran)

| ID | Optimasi | Cara (inti) | Perkiraan dampak\* | Risiko & pagar | Diterima bila |
|----|----------|-------------|--------------------|----------------|---------------|
| **OPT-L01** | **Guard cepat** | (a) Combo khusus `lms-guard` (strategi *latensi terendah*, bukan round-robin); prompt ≤ 350 token, `maxOutputTokens ≤ 60`, tanpa riwayat selain 1 giliran asisten terakhir dipotong 200 karakter. (b) **Cache keputusan** per pengguna: kunci = hash(pesan ternormalisasi + rute + hash giliran sebelumnya), TTL 10 mnt. (c) **Jalur cepat tanpa LLM:** Tier-0 pola jelas (jailbreak/override/off-topic eksplisit) → penolakan baku; Tier-1 *semantic router* (embedding pesan vs set contoh berlabel `scope-eval`): `in_scope` hanya bila k=5 tetangga terdekat **semuanya** `in_scope`, kemiripan ≥ 0,88, dan tak ada penanda override. (d) *Hedged request* ke anggota kedua bila belum ada hasil pada 700 ms (khusus guard); *fail-closed* 2 dtk tetap | −250…−600 ms per giliran | **I4 tetap:** `out_of_scope` ⇒ 0 model utama. Jalur cepat hanya boleh *mempercepat keputusan*, bukan melonggarkannya. Cache tidak lintas pengguna | Guard p95 ≤ 700 ms; **false-allow pada set jailbreak = 0**; false-refusal ≤ 3%; `eval:scope` ≥ ambang |
| **OPT-L02** | **Persiapan paralel dengan guard** | `Promise.all([guard, loadHistory, buildAppContext, assembleToolSet, buildPromptSkeleton])`; model utama **baru** dipanggil setelah guard lolos | −100…−300 ms | Tidak boleh ada panggilan model utama sebelum guard selesai (I4). Tidak ada efek samping tulis dalam persiapan | `t_history + t_appctx` keluar dari jalur kritis |
| **OPT-L03** | **Persistensi tidak memblokir** | Hanya **1 insert** (pesan pengguna) sebelum model. Pesan asisten/aksi/metrik ditulis lewat `after()` (Next) atau antrean in-process **berurutan**, di-*flush* di `finally` (selesai/abort/error) | −50…−150 ms per langkah | Crash di tengah giliran: pesan pengguna tetap tersimpan; sebagian asisten ditandai `aborted` bila tak sempat | `t_persist` ≈ 0 di jalur kritis; tes crash/abort lulus |
| **OPT-L04** | **Akhiri giliran tanpa langkah LLM penutup** | Tool tulis menerima `done: boolean` ("permintaan pengguna selesai dengan panggilan ini"). Bila `ok` **dan** `done=true` **dan** tool kelas `write` tunggal, server menutup giliran dengan `summary` buatan server (sudah memuat tanggal absolut) tanpa langkah model berikutnya. Multi-intent: `done=false` → model lanjut | **−1…−3 dtk** pada SC-02 | Ringkasan harus akurat (dari server, bukan model). Salah `done` → pengguna kehilangan penjelasan tambahan (tidak berbahaya). Tidak berlaku untuk `bulk/destructive/gate` (sudah berhenti di konfirmasi) | SC-02 turun dari 3 → 2 langkah model; eval tool-selection tak turun |
| **OPT-L05** | **Resolusi entitas di server (hapus langkah baca)** | Tool tulis menerima `ref` (alias) **atau** `match: { title_like, course?, due_within? }`. Gateway menyelesaikan ke **tepat satu** entitas milik pengguna; >1 → kembalikan `ambiguous` (≤ 5 kandidat + alias) agar model memakai `ask_user`; 0 → `NOT_FOUND`. Gateway mencatat `read_versions` sendiri. Di halaman yang memuat entitas, alias dari `page_context` sudah cukup (0 langkah baca) | −1 langkah model pada banyak permintaan | Otorisasi & `STALE_ENTITY` tetap; preview konfirmasi dibangun **setelah** resolusi; tidak ada penebakan diam-diam (ambigu → tanya) | SC-02 2 langkah; `GWY-T12`, `ISO-T08`, `X-A0-02` hijau |
| **OPT-L06** | **Tool call paralel** | Prompt mengizinkan beberapa tool independen dalam satu langkah; gateway menjalankan *read* paralel (`Promise.all`, batas 4), *write* berurutan per jenis entitas; penghitung anti-pemecahan atomik | −1 langkah pada permintaan multi-intent | Batas per giliran & anti-pemecahan tetap (I2, I10) | NL-47 selesai dalam ≤ 3 langkah |
| **OPT-L07** | **`app_context` yang kaya & di-cache** | Tambah `agenda` ringkas: ≤ 10 butir 7 hari ke depan (tugas/sesi + alias + tenggat singkat) + hitungan. Dibangun dengan **satu query** dan di-cache per `user_data_version` (§8). ≈ +250 token, menghapus langkah baca pada pertanyaan umum | SC-01: 0 tool call | Selalu segar (kunci versi); tak lintas pengguna | SC-01 = 1 langkah model |
| **OPT-L08** | **Petunjuk dari guard (satu panggilan)** | Perluas keluaran guard: `needs_page: boolean`, `tool_groups: string[]` (mis. `tasks`, `sessions`, `materials`, `workflow`, `settings`, `ui`), `complexity: simple\|complex`, `multi_intent: boolean`. Dipakai oleh L09, T02, B | Memungkinkan L09/T02/B | Keluaran tetap kecil (JSON ≤ 60 token). Petunjuk salah tidak boleh membahayakan (hanya memilih tool/model; kebijakan tetap di gateway) | Akurasi petunjuk ≥ 95% pada set berlabel |
| **OPT-L09** | **Kaskade model** | `complexity=simple` (satu niat jelas, grup tool diketahui) → combo `lms-chat` (cepat), maks 3 langkah. `complex`/ambigu/multi-intent → `lms-agent`. **Eskalasi sekali** ke `lms-agent` bila argumen tool tidak valid 2×, atau `ask_user` berputar | −30…−60% waktu giliran sederhana | Akurasi pemilihan tool pada kelas `simple` harus ≥ 90% (eval terpisah) | `eval:assistant` per tingkat ≥ ambang; SC-02 p95 ≤ 6 dtk |
| **OPT-L10** | **Combo per kelas latensi** | `lms-guard` (terendah latensi) · `lms-chat` (interaktif, *priority*/latensi) · `lms-agent` (kualitas, batch; round-robin boleh) · `lms-fast` (latar) · `lms-embed` (tetap). Pilih anggota berdasar `probe:models --latency` (TTFT & tokens/dtk) | Besar bila model gratis timpang | Anggota tiap combo lulus `probe:models` (backend §9.9d) | Peringkat model tercatat; p95 TTFT interaktif memenuhi §3.3 |
| **OPT-L11** | **Tenggat TTFT & cadangan** | TTFT melebihi 6 dtk (chat) / 15 dtk (batch) → *abort* dan ulangi **sekali** via combo cadangan; *circuit breaker* per `resolved_model` (> 3 timeout/menit → keluarkan 5 menit, selaras OmniRoute) | Memangkas ekor latensi (p95/p99) | Tidak boleh *retry storm*: total percobaan ≤ 3 (backend §9.7) | p99 TTFT turun; tak ada lonjakan 429 |
| **OPT-L12** | **Batasi keluaran & matikan "berpikir" untuk chat** | `maxOutputTokens` per jenis (Lampiran B); gaya jawaban ringkas tanpa pembuka; matikan mode *reasoning/thinking* (bila model mendukung opsinya) untuk jalur interaktif; verifikasi lewat probe | Waktu generasi ∝ token keluar | Jangan memotong keluaran terstruktur di tengah (gunakan batas yang cukup + 1 perbaikan) | Rata-rata token keluar chat turun ≥ 30% tanpa turun kualitas |
| **OPT-L13** | **Kinerja yang dirasakan** | Kirim `data-status` segera ("Memahami permintaan…", "Mencari tugas…"); `smoothStream`; kerangka `ActionCard` saat `tool-input-start`; `data-entity-changed` membawa **patch minimal** agar UI memperbarui cache **tanpa** *refetch*; UI optimistik untuk aksi tulis | TTFB persepsi < 300 ms | Patch hanya untuk UI; sumber kebenaran tetap server (refetch latar) | Waktu sampai respons visual pertama ≤ 400 ms |

\* *Dampak = hipotesis; wajib diverifikasi dengan baseline (O0).*

#### Alur terminal-summary (OPT-L04) — pseudokode

```ts
// server/assistant/agent.ts (onStepFinish / custom stopWhen)
const result = await gateway.run(tool, args, ctx);
if (args.done === true && tool.baseRisk === 'write' && result.ok && ctx.turn.stepToolCalls === 1) {
  ctx.finalize({ text: result.summary, parts: [actionCard(result)] }); // tanpa langkah model berikutnya
}
```

### 5.2 Tugas agen & alur kerja (wall-clock run)

| ID | Optimasi | Cara (inti) | Perkiraan dampak\* | Risiko & pagar | Diterima bila |
|----|----------|-------------|--------------------|----------------|---------------|
| **OPT-L14** | **Rencana tanpa LLM** | `buildPlan` deterministik sudah membuat langkah; **judul langkah** dari katalog agen + **judul run** dari templat (`"{keluaran} — {mata kuliah}"`). LLM judul **opsional**, dijalankan **setelah** `plan.ready` (async) dan hanya mengganti judul | −1…−3 dtk | Tidak mengubah struktur rencana | `plan.ready` ≤ 300 ms |
| **OPT-L15** | **DAG paralel (fan-out)** | Setelah `research → analysis`, jalankan **bersamaan**: ringkasan, catatan, kuis, rencana belajar. **Lepas** dependensi Perencana→Kuis: Perencana memakai konsep; sesi `quiz` ditautkan ke `quiz_id` oleh langkah `link` ringan setelah kuis jadi. `quality_review` setelah semua cabang. Batas: per run ≤ 4, per pengguna (OPT-L21), per combo. Event tetap berurutan menurut `id` | Wall-clock ≈ `research + analysis + max(cabang) + QR` (−35…−55%) | `persist()` tetap idempoten; kegagalan satu cabang: tunggu cabang lain selesai ≤ 30 dtk lalu `failed`, artifact yang jadi **tetap** (backend §9.7); progres memakai bobot yang sama | SC-07/08 memenuhi §3.3; `WFL-T05/T10/T12` hijau (urutan event dikoreksi: *step.started* boleh berselang-seling) |
| **OPT-L16** | **Paralel di dalam agen** | Research *map* paralel (4–6 kelompok chunk sekaligus), Analisis *map* per bagian paralel lalu *merge/dedupe*; batch judge QR dijalankan paralel; semua lewat `LlmScheduler` | −40…−70% waktu langkah itu | Batas laju model gratis (OPT-L21) | Waktu Research/Analisis turun; tak ada lonjakan 429 |
| **OPT-L17** | **Lewati kerja yang tak perlu** | Dokumen kecil (≤ ±6k token): lewati *map-reduce*, gabung Research+Analisis dalam **satu** panggilan. Keluaran `summary` saja: ringkasan langsung dari bagian bersitasi tanpa Analisis (bila lulus eval kualitas) | −1…−2 langkah pada kasus kecil | Eval kualitas ringkasan & sitasi ≥ ambang | SC-07 lebih cepat tanpa penurunan eval |
| **OPT-L18** | **Prakomputasi saat ingest** | Setelah `text_ready`, job latar (`lms-fast`) membuat **outline + ringkasan per bagian** dan kandidat konsep, disimpan di `material_derivatives` (kunci: `checksum + prompt_version`). Agen Research = **baca DB** (0 token & ~0 dtk saat run); `regenerate` memakai ulang. Invalidasi saat `reprocess`/versi prompt naik | Langkah Research ≈ 0 | Per pengguna (tak lintas pengguna); bila belum siap → fallback ke jalur lama | SC-07/08: langkah Research ≤ 200 ms bila derivatif ada |
| **OPT-L19** | **Quality Review hemat** | (1) **Pra-saring deterministik:** kemiripan leksikal/embedding antara kunci jawaban+penjelasan dan `quote`/chunk terkutip; yang jelas didukung (kutipan memuat jawaban) → `grounded` tanpa LLM; (2) hanya yang meragukan masuk **judge** (batch ≤ 8, keluaran `supported,confidence` saja); (3) pemeriksaan rencana/sitasi tetap deterministik | −50…−80% panggilan judge | **Deteksi kuis dirusak tetap 100%** (`ART-T04`); ambang `confidence` tidak diturunkan | `grounded ≥ 90%` dan recall deteksi rusak = 100% |
| **OPT-L20** | **Antrean & worker responsif** | `pg-boss`: `pollingIntervalSeconds` ≈ 0,5 untuk antrean interaktif (`ingest.text`, `workflow.plan`, `workflow.execute`); **kumpulan worker terpisah**: interaktif vs *bulk* (export, purge, embedding latar); `priority` job; `step.progress` di-*throttle* 500 ms; `heartbeat_at` tiap 20 dtk (bukan tiap event). Opsional: `NOTIFY` dari web untuk membangunkan worker segera. *(verifikasi nama opsi di versi terpasang)* | Jeda mulai job ≤ 600 ms | Tak boleh *starve* antrean bulk | Metrik `queue_wait_ms` p95 ≤ 1,5 dtk |
| **OPT-L21** | **`LlmScheduler` sadar batas laju (model gratis)** | Satu penjadwal panggilan LLM per proses/instans: **jalur prioritas** (P0 guard/chat, P1 tool interaktif, P2 langkah alur kerja, P3 latar), batas per combo (concurrency, RPM, TPM), **AIMD** (turunkan konkurensi saat 429, naikkan perlahan), batas konkurensi per pengguna, `queue_wait_ms` tercatat. Alur kerja tidak boleh menghabiskan kuota yang dibutuhkan chat | Menghapus penyebab utama lambat pada model gratis | Mekanisme antri harus punya batas waktu (timeout) dan membatalkan bila klien putus | Chat p95 tidak memburuk saat 5 run berjalan; 429 turun |
| **OPT-L22** | **Koneksi ke gateway** | `undici.Agent` *keep-alive* (connections 32), klien/provider singleton, *preconnect* saat boot, OmniRoute **satu host** dengan app/worker, log verbose gateway dimatikan; ukur `gateway_overhead_ms` | −20…−80 ms per panggilan | — | Overhead gateway p95 ≤ 40 ms |
| **OPT-L23** | **Pemanasan** | Saat boot dan tiap ±4 menit: permintaan kecil ke combo interaktif (hanya bila provider gratis punya *cold start* terukur) | Memangkas outlier pertama | Biaya token kecil; jadwal nonaktif malam | Outlier TTFT pertama hilang |

---

## 6. Penghematan token (OPT-T)

**Sumber pemborosan yang paling mungkin:** definisi tool (±45 tool, semuanya setiap langkah), snapshot halaman (hingga 5k token tiap pesan), UUID (±20+ token per ID), riwayat 30 pesan dengan hasil tool, prompt Indonesia, dokumen utuh dibaca ulang oleh beberapa agen, dan keluaran bertele-tele.

| ID | Optimasi | Cara (inti) | Perkiraan dampak\* | Risiko & pagar | Diterima bila |
|----|----------|-------------|--------------------|----------------|---------------|
| **OPT-T01** | **Perakit konteks ber-anggaran** | `assembleContext(req, budgets)` menyusun prompt dengan batas per komponen (Lampiran B) dan **prioritas pemangkasan**: pesan pengguna > sistem > tool terpilih > `app_context` > digest halaman > riwayat > hasil tool lama. Mencatat `tok_*` dan pemangkasan | Mencegah ledakan token | Pemangkasan tak boleh membuang pesan pengguna/konfirmasi tertunda | `perf:check`: token tiap skenario ≤ anggaran |
| **OPT-T02** | **Subset tool dinamis** | Kirim hanya **grup tool** dari `tool_groups` guard + inti (`ask_user`, `get_app_state`, `global_search`). Meta-tool `load_tools(group)` untuk menambah grup di langkah berikutnya; bila model memanggil tool yang tak dikirim → gateway menolak (`FORBIDDEN_TOOL`) dan **mengulang** langkah itu dengan set penuh (sekali) | `tok_tools` ≈ 7k → ≈ 1,5–2,5k | Pagar keselamatan tidak bergantung pada subset (gateway tetap satu pintu, tool terlarang tetap tak ada) | Token tool −60%; akurasi pemilihan tool tak turun |
| **OPT-T03** | **Definisi tool ringkas** | Deskripsi ≤ 25 kata (Inggris), deskripsi parameter ≤ 8 kata, hapus contoh/prosa; gabungkan duplikat: `create_task(s)` → `create_tasks`, `create_study_session(s)` → `create_study_sessions`, semua `delete_*` → `delete_entities({entity, refs})` (risiko tetap `destructive`, preview per jenis); `list_*` berparameter seragam. CI: `perf:tools-size` gagal bila rata-rata > 120 token/tool | −35…−50% token tool | Skema tetap `.strict()`; deskripsi tetap menyatakan *kapan tidak dipakai* | `tok_tools` per tool ≤ 120 (rata-rata) |
| **OPT-T04** | **Alias pendek (UUID tak pernah masuk prompt)** | Alias per **thread**: `T1` tugas, `S2` sesi, `M3` materi, `A4` artifact, `Q5` kuis, `C6` mata kuliah, `N7` notifikasi, `R8` run, `P9` rencana (`K` konsep, `F` flag). Tabel `chat_thread_refs(thread_id, alias, entity_type, entity_id, last_seen_at)`, unik per `(thread_id, entity_type, entity_id)` dan `(thread_id, alias)`. Hasil tool dan snapshot memakai alias; tool menerima **hanya alias** (UUID mentah ditolak). Chunk sitasi per panggilan: `c1…cN` (peta di `workflow_step_outputs._meta`) | ≈ −20 token per ID × banyak ID | **I1:** resolusi alias selalu `WHERE user_id` + `thread_id`; alias tak pernah lintas thread/pengguna; GC alias > 30 hari. Alias tak valid → `NOT_FOUND` | Tes isolasi alias (`ISO-T08`, `X-A0-01..03`) hijau; UUID tak muncul di prompt (tes grep pada permintaan tercatat model tiruan) |
| **OPT-T05** | **Hasil tool kompak** | Format tabel teks (`T1\|Judul\|Sen 28 Okt 17:00\|tinggi\|terbuka`) alih-alih JSON berkunci; parameter `fields`; default `limit` 10–20 + penanda `…(+N lagi; persempit dengan filter)`; buang `null`/default; tanggal tampil lokal ringkas (`Jum 20 Nov 17:00`) dan **tool menerima `due_local: "2026-11-20 17:00"`** (zona pengguna) sehingga tak ada offset/ISO panjang; `summary` server ≤ 25 kata | −30…−50% token hasil tool | Format konsisten; uji parsing model pada `eval:assistant` | `tok_tool_outputs` −40% |
| **OPT-T06** | **Tata letak ramah-cache + pruning di batas jendela** | Urutan: **[sistem statis][definisi tool terurut deterministik][ringkasan thread][riwayat][ekor dinamis: `app_context`, digest halaman, snapshot, pesan pengguna]**. Pindahkan `app_context`/halaman dari prompt sistem ke **ekor**. Tak ada cap waktu/nilai berubah di prefiks. *Pruning* hasil tool lama hanya di **batas jendela** (tiap ±12 pesan), bukan tiap giliran, agar prefiks byte-stabil. Anthropic langsung: `cache_control`; provider lain dengan *automatic prefix caching* (mis. ≥ 1.024 token) memanfaatkannya otomatis; catat `cached_tokens` bila dilaporkan | Biaya & TTFT turun pada prefiks panjang | Via gateway, caching bergantung provider — ukur, jangan asumsikan | `cached_tokens` > 0 pada provider yang mendukung; TTFT turun |
| **OPT-T07** | **Instruksi Inggris ringkas, keluaran Indonesia** | Prompt sistem ≤ 600 token (dari ±1.1k) dan deskripsi tool dalam Inggris; baris tegas "Reply in Indonesian (user's language)". Teks baku (B1…B17) tidak berubah (dibuat server) | −30…−45% token instruksi | **Wajib ulang eval** (`eval:scope`, `eval:assistant`, tanggal) pada combo aktif; teks pengguna tetap Indonesia | Eval ≥ ambang; bahasa jawaban benar ≥ 99% |
| **OPT-T08** | **Riwayat hemat** | Jendela ber-anggaran token (≤ 5k), *observation masking* (hasil tool > 2 giliran → stub, kecuali alias entitas), ringkasan thread tiap ±12 pesan (`lms-fast`), simpan **bentuk kompak saat menulis** (bukan saat membaca), buang teks asisten bertele-tele | −40…−70% token riwayat | Tak membuang konfirmasi tertunda/alias yang masih dirujuk | `tok_history` ≤ 5k pada thread 100 pesan |
| **OPT-T09** | **`page_context` hemat** | Lihat **§7 (OPT-B)**: digest ± 100 token selalu; snapshot ringkas hanya bila `needs_page`/diminta; format teks kompak; delta; ref stabil | 5k → ≤ 600 | — | Target §3.3 |
| **OPT-T10** | **Guard ≤ 450 token total** | Prompt minimal (OPT-L01), contoh in-scope/out-of-scope maks 6 baris, tanpa daftar tool | — | Eval scope | `tok_guard` ≤ 450 |
| **OPT-T11** | **Keluaran hemat** | `maxOutputTokens` per panggilan; JSON ringkas: opsi kuis sebagai **array string**, `source_refs` sebagai `["c3","c7"]`, tanpa `reason`/`explanation` panjang (≤ 40 kata), ringkasan ≤ 400 kata; tak ada preamble ("Baik, saya akan…"); lewati field yang dapat dihitung server | −20…−35% token keluar | Skema Zod tetap divalidasi; 1× perbaikan | Token keluar rata-rata turun; eval ≥ ambang |
| **OPT-T12** | **Konteks hierarkis di alur kerja** | Tiap agen hanya menerima yang dibutuhkan: **outline/ringkasan bagian** (dari `material_derivatives`) → **konsep** → **RAG rinci hanya bila perlu** (k awal 4, naik bila skor rendah). Matriks masukan per agen (Lampiran B). **Satu "source pack" per run** dibangun sekali dan diletakkan **di awal** prompt tiap agen dengan byte identik (instruksi agen di akhir) agar *prefix cache* bekerja lintas agen bila provider mendukung | −40…−60% token run | Sitasi tetap valid (`validateRefs`); grounded ≥ 90% | Total token SC-08 −50% |
| **OPT-T13** | **Model kecil untuk *map*/judge, besar untuk sintesis** | `lms-fast` untuk Research *map*, judge QR, ekstraksi; `lms-agent` hanya Analisis (sintesis), Ringkasan, Kuis | Biaya & waktu turun | Eval kualitas per agen | Metrik kualitas tak turun |
| **OPT-T14** | **Cache hasil deterministik per pengguna** | Kunci: `user_id + hash(masukan ternormalisasi + prompt_version + model)` untuk: keputusan guard, `regenerate` identik, embedding per teks chunk (dalam pengguna yang sama). TTL sesuai jenis | Menghindari panggilan ulang | **Tidak pernah lintas pengguna (I1)**; kunci menyertakan `user_id` | Tes isolasi cache: pengguna B tak pernah mendapat hasil A |
| **OPT-T15** | **Jangan pakai LLM untuk yang deterministik** | Judul rencana/run (OPT-L14), judul thread = 6 kata pertama pesan pertama (LLM hanya bila heuristik buruk, async), notifikasi, saran (rule-based), pemeriksaan rencana/sitasi QR | Menghapus panggilan | — | Tak ada panggilan LLM untuk jalur ini |
| **OPT-T16** | **Instruksi *on-demand* (pola skill)** | Modul instruksi per domain (`tasks`, `sessions`, `materials`, `workflow`, `ui`) ≤ 300 token, **dimuat sesuai `tool_groups`** — meniru *skill* `agent-browser` yang memuat panduan hanya saat dibutuhkan — alih-alih menumpuk semuanya di prompt sistem | −300…−800 token/langkah | Modul berversi; tercakup eval | `tok_system` ≤ 600 |
| **OPT-T17** | **Sadar panjang konteks model gratis** | Konfigurasi `max_context` per combo; `assembleContext` menyesuaikan anggaran; tolak/pangkas sebelum mengirim | Menghindari error konteks | — | 0 error "context length" di baseline beban |
| **OPT-T18** | **Tata kelola token** | Dasbor token per fitur/pengguna/model; alarm anggaran; `perf:check` di CI: token per skenario ≤ baseline + 5% | Mencegah regresi | — | CI gagal saat token naik tanpa alasan |

\* *Dampak = hipotesis; verifikasi dengan baseline.*

#### Ilustrasi sasaran token (SC-02: "Pindahin tugas laporan lab ke Senin")

| Komponen | Perkiraan sekarang | Target |
|----------|-------------------:|-------:|
| Prompt sistem | ±1.100 | ≤ 600 |
| Definisi tool | ±7.000 | ≤ 2.000 |
| `app_context` | ±600 | ±350 (+ agenda 250 bila perlu) |
| Snapshot halaman | ±5.000 (tiap pesan) | ±120 (digest) / ≤ 600 bila `needs_page` |
| Riwayat | s.d. 30 pesan | ≤ 5.000 (jendela) |
| Hasil tool `list_tasks` (JSON+UUID) | ±1.500 | ≤ 400 (tabel+alias) — bahkan 0 bila alias dari halaman |
| **Total masuk per langkah** | **±15.000** | **≤ 3.500** |

---

## 7. Membaca web ala `agent-browser` (OPT-B) — UI Bridge hemat token

### 7.1 Apa yang dilakukan `vercel-labs/agent-browser` dan apa yang kita ambil

`agent-browser` adalah CLI otomasi browser untuk agen AI. Ide intinya (dari dokumentasinya) yang relevan bagi kita:

| Ide di `agent-browser` | Isi | Penerapan di sistem kita |
|------------------------|-----|--------------------------|
| **Snapshot = pohon aksesibilitas, bukan DOM/gambar** | Teks ringkas ±200–400 token vs ±3.000–5.000 untuk DOM | Sudah arah spesifikasi (asisten §5.3); dipadatkan lagi (**B01–B04**) |
| **Ref pendek `@e1…`** | Elemen dirujuk lewat ref dari snapshot, bukan selector | Ref stabil + alias entitas (`T1`, `S2`) (**B05**, **OPT-T04**) |
| **`snapshot -i`** (hanya elemen interaktif) | Buang teks/struktur yang tak bisa dioperasikan | Mode default (**B02**) |
| **`-c` compact, `-d` depth, `-s` scope** | Kompaksi struktur, batas kedalaman, batasi ke area tertentu | Kompaksi & cakupan default `main`/`dialog` (**B03**, **B04**) |
| **`--delta`** | Keadaan penuh sekali, lalu hanya perubahan | **Delta snapshot** (**B06**) |
| **Ref kedaluwarsa saat halaman berubah → ambil snapshot lagi** | Disiplin siklus snapshot → aksi | `STALE_REF` + auto-snapshot setelah navigasi (**B05**, **B10**) |
| **`get text/value/attr @e`**, snapshot subpohon | Baca sempit, bukan seluruh halaman | `ui_read`, `ui_find`, `ui_snapshot(ref)` (**B09**) |
| **Verifikasi lewat diff kecil** (≈100 token menggantikan verifikasi puluhan ribu token) | Setelah aksi, cukup lihat perubahan | Hasil aksi = diff kecil (**B07**) |
| **Perintah berantai / banyak aksi per panggilan** | Kurangi bolak-balik antara model dan browser | `ui_batch`, `ui_form_fill` (**B08**) |
| **Skill `SKILL.md` dimuat sesuai kebutuhan** | Panduan penggunaan tidak selalu ada di prompt | Modul instruksi *on-demand* (**OPT-T16**) |

### 7.2 Keputusan: **tiru desainnya, jangan integrasi langsung**

| Pertanyaan | Jawaban |
|------------|---------|
| Bisakah `agent-browser` dipakai langsung sebagai runtime asisten? | **Tidak untuk v1.** Ia mengendalikan **browser headless terpisah** (Chromium via CDP). Kebutuhan kita (D3) adalah bekerja **di tab pengguna sendiri, di sesi pengguna, dan terlihat langsung**. Memakainya di server berarti menyimpan/meniru sesi login pengguna di server: risiko keamanan, lebih lambat, dan layar pengguna tidak ikut berubah. |
| Apa yang kita lakukan? | **Meniru** format snapshot, ref, delta, batch, dan baca-sempit di **UI Bridge** (kode di browser pengguna). Tidak ada dependensi pada binary-nya di produksi. |
| Di mana `agent-browser` **asli** berguna? | (1) **QA agent / E2E:** `agent-browser snapshot -i`, `--delta`, `get text` untuk menggerakkan dan memeriksa aplikasi dengan sangat sedikit token (alternatif/pendamping Playwright); (2) **debug pengembangan** oleh agent coding. Instalasi skill-nya mengikuti dokumentasi mereka (mis. `npx skills add vercel-labs/agent-browser` — cek perintah terbaru). **Jalankan hanya di lingkungan QA/dev, tidak pernah ke produksi atau data asli.** |
| Mode peladen "agen cloud" di masa depan? | Di luar cakupan; butuh model ancaman tersendiri (akun layanan khusus, tanpa sesi pengguna). |

### 7.3 Prinsip desain snapshot hemat token

1. **Dorong sedikit, tarik banyak (*push little, pull on demand*):** selalu kirim **digest** ± 100 token; snapshot rinci hanya bila `needs_page` (dari guard) atau model memintanya.
2. **Interaktif dulu:** elemen yang bisa dioperasikan + baris entitas; teks panjang tidak ikut kecuali diminta.
3. **Cakupan sempit:** default hanya `main` (atau `dialog` bila modal terbuka); sidebar/header (navigasi tetap) diganti **peta rute statis** sekali per thread.
4. **Ringkas lalu rujuk:** baris entitas memuat alias dan tombol aksinya dalam **satu baris**.
5. **Delta setelah pertama:** hanya perubahan sejak snapshot terakhir yang dilihat model.
6. **Tidak ada UUID, tidak ada JSON berkunci** di sisi model.
7. **Keamanan tidak berubah:** `data-ai-hide`, `protected`, `destructive`, penyamaran nilai sensitif, pembungkus `<untrusted>`; ref tak mewarisi izin (kebijakan dicek saat eksekusi).

### 7.4 Daftar optimasi UI Bridge

| ID | Optimasi | Cara (inti) | Perkiraan dampak\* | Risiko & pagar | Diterima bila |
|----|----------|-------------|--------------------|----------------|---------------|
| **OPT-B01** | **Format snapshot teks kompak** | Ganti JSON `PageContext` ke teks berbaris (tata bahasa §7.5). Server menyimpan bentuk terstruktur untuk validasi, tetapi **yang masuk ke model adalah teks** | 45 → ±15 token per elemen (≈ −65%) | Pengurai & penyaji harus *round-trip* (tes); sanitasi tetap | Tes ekuivalensi struktur↔teks; token target tercapai |
| **OPT-B02** | **Digest selalu, snapshot bila perlu** | Digest (§7.5) ± 100 token dikirim tiap pesan. Snapshot `-i` hanya bila `guard.needs_page=true` (frasa "ini", "halaman ini", "yang ini", "tunjukin", "isi form", "klik") atau model memanggil `ui_snapshot`. Aksi data murni (SC-02) **tidak** membawa snapshot | −4k token pada mayoritas pesan | Model buta terhadap halaman jika `needs_page` salah → izinkan `ui_snapshot` kapan saja; aksi UI tanpa snapshot valid → `STALE_REF` | SC-02 tanpa snapshot; SC-05/06 memakai snapshot |
| **OPT-B03** | **Cakupan default & peta rute** | Default `scope=main` (atau `dialog`). Navigasi sidebar diganti baris statis di `app_context`: `rute: /dasbor /pustaka /ruang-kerja /catatan /perencana /tugas /kuis /agen /riwayat /notifikasi /profil /pengaturan` (±60 token, sekali) | −20…−40 elemen tiap snapshot | `ui_snapshot({scope:'full'})` tetap tersedia | — |
| **OPT-B04** | **Kompaksi struktural** | Buang pembungkus kosong; gabungkan elemen kembar dalam baris entitas (mis. 3 tombol "Ubah" pada 3 baris → satu pola per baris, bukan daftar datar); batas kedalaman 4; potong nama > 60 karakter dengan `…`; daftar > 15 baris → 12 pertama + `…(+N)` (+ `ui_find` untuk mencari) | −30…−50% | Pemangkasan ditandai `truncated`; `ui_find` melengkapi | Token halaman Tugas (6 baris) ≤ 450 |
| **OPT-B05** | **Ref stabil per node + alias entitas** | Ref `@eN` dipetakan `WeakMap<Node, id>` dengan penghitung per umur halaman: **node yang sama = ref yang sama** antar-snapshot; node lepas dari DOM → `STALE_REF`. Entitas bertanda `data-ai-entity/id` diberi alias thread (`T1`) lewat server (OPT-T04); tool data memakai alias | Dasar bagi delta & hemat token | Ref tak membawa izin; kebijakan diperiksa **saat eksekusi** (QA `X-A5-07`) | `UIB-T03` dan `X-A5-17/18` hijau |
| **OPT-B06** | **Delta snapshot** | Klien menyimpan `baseline_id`; sesudah snapshot pertama, kirim **hanya** `+/~/-` (tata bahasa §7.5). **Kirim penuh** bila: rute berubah, modal buka/tutup, perubahan > 40% node, atau baseline hilang. Server melacak snapshot terakhir yang *dilihat model* per thread | Snapshot ulang ≈ 100–300 token | Delta salah = model melihat keadaan basi → tes ekuivalensi: `apply(delta, base) == full` | Properti diuji di 200 mutasi acak |
| **OPT-B07** | **Hasil aksi = diff kecil** | Respons `ui_*` berbentuk `ok`, `ok Δ+T7 ~@e1`, atau `err <KODE>` (≤ 80 token). Tanpa snapshot ulang kecuali diminta | Mengganti verifikasi besar | Kode galat tetap lengkap (§11.2 asisten) | Rata-rata hasil aksi ≤ 80 token |
| **OPT-B08** | **Aksi berantai: `ui_batch` & `ui_form_fill`** | `ui_batch({ actions: [≤ 8], stop_on_error })` menjalankan berurutan **di klien** dalam satu langkah model. `ui_form_fill({ form, values: {"task.title": …}, submit })` memakai `data-ai-field`. Pencari semantik `find:{role,name,within}` diselesaikan **saat eksekusi** untuk elemen yang baru muncul (mis. dalam modal) | **S15: ±8 langkah → 2** | Kebijakan per aksi tetap (protected/destructive → kartu izin menjeda batch); batas total 25 aksi/60 dtk; berhenti pada galat pertama | `UIB-T08` selesai ≤ 3 langkah model |
| **OPT-B09** | **Baca sempit** | `ui_read({ref\|scope, kind: text\|value\|attrs, max_chars: 600})` dan `ui_find({query, role?, limit: 3})` (indeks teks halaman) → hasil kecil dengan ref | Menghindari snapshot penuh untuk pertanyaan sempit | Hasil `<untrusted>` dan disaring `data-ai-hide` | "Berapa tugas yang jatuh tempo?" tanpa snapshot penuh |
| **OPT-B10** | **Auto-snapshot setelah navigasi** | `ui_navigate` mengembalikan snapshot `-i` ringkas halaman baru (penuh, karena rute berubah) dalam respons yang sama — tanpa langkah `ui_snapshot` terpisah | −1 langkah per navigasi | Anggaran token snapshot berlaku | `ui_navigate` = 1 langkah |
| **OPT-B11** | **Kinerja pembuatan snapshot** | Cache nama aksesibel per node (invalidasi via `MutationObserver`); walk dibatasi ke subpohon cakupan; indeks teks halaman inkremental | Snapshot p95 < 40 ms (halaman 10k node) | Jangan mengorbankan akurasi nama | Uji performa Playwright |
| **OPT-B12** | **Instruksi UI *on-demand*** | Modul `ui` (≤ 300 token: legenda, aturan ref, kapan pakai UI vs data, batch) dimuat hanya saat `tool_groups` memuat `ui` | −300…−600 token pada pesan non-UI | — | Lihat OPT-T16 |
| **OPT-B13** | **Uji dengan `agent-browser` asli (opsional)** | QA agent memakai CLI untuk E2E hemat token; bridge kita diuji dengan Playwright (otoritatif untuk perilaku DOM kita) | Menghemat token QA | Hanya lingkungan QA | Dicatat di QA |

\* *Dampak = hipotesis; verifikasi dengan baseline.*

### 7.5 Spesifikasi format kompak

**Legenda** (≤ 40 token, ada di modul instruksi `ui`):

```
* terpilih/tercentang · ! destruktif (butuh izin pengguna) · ⛔ terlindung (tak bisa disentuh) · ✗ nonaktif
@eN = elemen halaman · T1/S2/M3… = entitas aplikasi (pakai alias ini pada tool data)
```

**Peran** (singkatan): `btn`, `lnk`, `tb` (kolom teks), `ta` (area teks), `sel`, `cmb`, `cb` (kotak centang), `sw` (sakelar), `rd` (radio), `tab`, `mi` (item menu), `opt`, `sld`.

**Digest (selalu dikirim, ± 100 token):**

```
@halaman /tugas "Tugas & Tenggat" · modal=tidak · filter=Semua · 6 tugas (2 segera) · fokus=- · sel=""
```

**Snapshot `-i` (hanya bila diperlukan):**

```
## main
@e1 [tab*] "Semua"   @e2 [tab] "Segera jatuh tempo (2)"   @e3 [tab] "Dari rencana belajar (2)"   @e4 [tab] "Selesai (1)"
@e5 [btn] "Tambah Tugas"   @e6 [btn] "Tambah Tenggat"
! alert "2 tugas jatuh tempo dalam 48 jam"
list "Tugas" (6)
 T1 "Kumpulkan laporan lab Jaringan Komputer" · Tugas · Sen 28 Okt · tinggi → @e9[cb ☐] @e10[btn "Ubah"] @e11[btn! "Hapus"]
 T2 "Selesaikan latihan soal 1–5" · Revisi · Sel 27 Okt · tinggi → @e12[cb ☐] @e13[btn "Ubah"] @e14[btn! "Hapus"]
 T3 "Periksa soal kuis lemah 7" · Revisi · Sel 28 Okt · sedang → @e15[cb ☐] @e16[btn "Ubah"] @e17[btn! "Hapus"]
 …(+3) gunakan ui_find atau persempit filter
```

**Delta (snapshot berikutnya pada halaman yang sama):**

```
Δ s12→s13 /tugas
+ T7 "Laporan Praktikum" · Tugas · Rab 10 Des → @e40[cb ☐] @e41[btn "Ubah"] @e42[btn! "Hapus"]
~ @e1[tab] "Semua"   (sebelumnya terpilih)
- T3
```

**Hasil aksi:**

```
ok                      # aksi sukses tanpa perubahan terlihat
ok Δ+T7 ~@e5            # sukses + ringkasan perubahan
err STALE_REF           # ambil snapshot lagi
err PROTECTED           # elemen terlarang
needs_confirmation      # menunggu kartu izin pengguna
```

**Batch:**

```
ui_batch([
  {op:"click", ref:"@e5"},
  {op:"fill",  find:{role:"tb", name:"Judul", within:"dialog"}, text:"Laporan Praktikum"},
  {op:"fill",  find:{role:"tb", name:"Tenggat", within:"dialog"}, text:"2026-12-10 17:00"},
  {op:"click", find:{role:"btn", name:"Simpan", within:"dialog"}}
]) → "1 ok · 2 ok · 3 ok · 4 ok | Δ+T7"
```

### 7.6 Perbandingan token (halaman Tugas, 6 baris)

| Bentuk | Perkiraan token |
|--------|----------------:|
| Spesifikasi saat ini: JSON `PageContext` penuh (sidebar + elemen + teks) | ±2.500–5.000 |
| Snapshot kompak `-i` cakupan `main` | **±450** |
| Digest saja (mayoritas pesan) | **±100** |
| Delta sesudah aksi | **±100–250** |
| Hasil aksi | **≤ 80** |

### 7.7 Perubahan kontrak yang dibutuhkan

- **`page_context` (asisten §5.2):** dari objek JSON besar → `{ digest: string, snapshot_text?: string, snapshot_id, baseline_id?, truncated }`; validasi Zod tetap pada struktur internal klien→server sebelum dirender ke teks.
- **Tool klien (asisten §8.6/§11.1):** tambah `ui_batch`, `ui_form_fill`, `ui_read`, `ui_find`; `ui_navigate` mengembalikan snapshot ringkas; hasil aksi berbentuk kompak. `ui_snapshot` menerima `{scope, mode: 'interactive'|'full', delta?: boolean}`.
- **Guard (asisten §6.3):** keluaran bertambah `needs_page`, `tool_groups`, `complexity`, `multi_intent` (OPT-L08).
- **Kebijakan (asisten §11.4):** tak berubah; berlaku per aksi dalam batch. Catatan `SPEC-ISSUE` QA `X-A1-22` (`assistant_confirm_all` & klik UI) tetap relevan.
- **Konvensi `data-ai-*` (asisten §5.4):** tambah `data-ai-field` pada **semua** input form (dibutuhkan `ui_form_fill`).

Rincian perubahan spesifikasi: Lampiran A.

---

## 8. Optimasi database (OPT-D)

### 8.1 Prinsip & alat

- **Ukur dengan data sungguhan:** seed `perf/seed.ts` (§4.2); `pg_stat_statements` (urut `total_exec_time` dan `mean_exec_time`), `auto_explain` (≥ 100 ms), `EXPLAIN (ANALYZE, BUFFERS)`, log query Prisma ≥ 50 ms, hitungan `db_queries` per request.
- **Urutan kerja:** (1) kurangi *jumlah* query per request, (2) buat tiap query memakai indeks yang tepat, (3) kurangi data yang dibaca/dikirim, (4) pindahkan tulis non-kritis ke latar, (5) baru setelah itu tuning konfigurasi.
- **Tidak ada migrasi destruktif.** Indeks/kolom baru lewat migrasi kustom (backend §7.2c); daftarkan nama baru ke `scripts/check-migrations.ts`.

### 8.2 Kueri panas dan dugaan perbaikan

| ID | Jalur | Dugaan masalah | Arah perbaikan |
|----|-------|----------------|----------------|
| HQ-01 | `app_context` tiap giliran chat | ±8 hitungan terpisah | Satu query agregat + cache per `user_data_version` (OPT-D02/D03) |
| HQ-02 | `GET /dashboard` | Banyak query berurutan; agregasi per hari | Satu round-trip (CTE + `FILTER` + `generate_series`) atau paralel terbatas; ETag (OPT-D03) |
| HQ-03 | `GET /tasks` + `counts` | 4 query hitung + daftar | Satu query `COUNT(*) FILTER (…)` + indeks tutup (OPT-D03/D06) |
| HQ-04 | `retrieve()` | 2 query + fusi di aplikasi; pemindaian vektor lewat HNSW ber-filter | Satu query terfusi; pencarian eksak ber-scope material (OPT-D01) |
| HQ-05 | `GET /search` | `ts_rank`/`ts_headline` untuk semua kecocokan; trigram selalu | Batasi sebelum peringkat; headline hanya halaman akhir (OPT-D09) |
| HQ-06 | Muat riwayat chat | Membaca `parts` besar untuk banyak pesan | Jendela token + simpan bentuk kompak (OPT-T08) |
| HQ-07 | SSE `workflow_events` | Polling per koneksi | Satu `LISTEN` per proses + pub/sub memori (OPT-D10) |
| HQ-08 | Cek anggaran token | `SUM(llm_usage)` pada **setiap** panggilan LLM | Penghitung atomik (OPT-D04) |
| HQ-09 | Rate limit tiap request | Upsert ke tabel biasa | Memori + tabel `UNLOGGED` (OPT-D05) |
| HQ-10 | Notifikasi: daftar + `counts` | Hitung per tab terpisah | `FILTER` satu query + indeks parsial |
| HQ-11 | `materials` daftar + `summary` | `SUM(size_bytes)`, `by_course` terpisah | Indeks tutup `INCLUDE (size_bytes)` |
| HQ-12 | Penulisan `llm_usage`, `workflow_events`, `activity_log`, `search_index` | Satu insert per kejadian di jalur kritis | Buffer & batch; `synchronous_commit=off` per transaksi (OPT-D04/D12) |
| HQ-13 | Planner: sesi & tugas dalam horizon | Beberapa query kecil | Satu query rentang + indeks `(user_id, start_at)` |
| HQ-14 | Ingest `material_chunks` | Insert per baris/per batch kecil; indeks berat | `INSERT … SELECT unnest` batch besar (OPT-U05) |

### 8.3 Daftar optimasi

| ID | Optimasi | Cara (inti) | Perkiraan dampak\* | Risiko & pagar | Diterima bila |
|----|----------|-------------|--------------------|----------------|---------------|
| **OPT-D01** | **Retrieval: satu query terfusi + pencarian eksak ber-scope** | `retrieve()` selalu dibatasi ≤ 5 materi (≤ ±10k chunk). Gunakan **satu SQL** (vektor + leksikal + fusi RRF) dan **pencarian eksak** pada kandidat `material_id = ANY(…)` (indeks btree `material_id`), **tanpa** bergantung pada HNSW. HNSW dipertahankan **hanya** untuk pencarian semantik lintas-perpustakaan atau bila > ±50k chunk/pengguna. Putuskan lewat *benchmark* (A: eksak, B: HNSW + `iterative_scan`) pada 2k dan 10k chunk | −40…−70% waktu `retrieve()`; menghapus biaya penulisan HNSW saat ingest | **I1:** `user_id` selalu di `WHERE`. Recall harus ≥ ambang (`RAG-T01`) | p95 `retrieve()` ≤ 120 ms; recall@8 ≥ 80%; `ISO-T06` hijau |
| **OPT-D02** | **`user_data_version` + cache ber-versi** | Tabel `user_versions(user_id, v)`; service menaikkan `v` (di transaksi yang sama) saat tugas/sesi/materi/notifikasi/run berubah. Cache **in-proses** (LRU) untuk `app_context`, dasbor, ringkasan; kunci = `(user_id, v)` → **selalu segar tanpa TTL**. ETag HTTP = hash `v` | HQ-01/02: 8 query → 1 PK lookup bila tak berubah | Cache **tidak pernah lintas pengguna**; multi-instans: versi dibaca dari DB (murah) sehingga tetap benar | Hit-rate > 70% pada beban campuran; tes kesegaran (ubah → langsung terlihat) |
| **OPT-D03** | **Agregasi satu round-trip** | Dasbor, `app_context`, daftar tugas+`counts`, notifikasi `counts`, `by_course` memakai `COUNT(*) FILTER (WHERE …)`, `json_build_object`, `generate_series` (7 hari), `date_trunc('day', ts AT TIME ZONE $tz)`; `Promise.all` hanya bila benar-benar independen dan dibatasi ukuran pool | Dasbor p95 ≤ 300 ms | Zona waktu pengguna benar (`DSH-T04`, `ODD-03`) | `perf:db` + QA W2 hijau |
| **OPT-D04** | **Penghitung alih-alih `SUM`; buffer penulisan** | `workflow_runs.tokens_used` (`UPDATE … SET tokens_used = tokens_used + $1 RETURNING`) dan akumulator memori per run; `usage_daily(user_id, day, tokens, runs, messages)` (upsert) untuk anggaran harian; `llm_usage` ditulis **batch** tiap ±1 dtk atau akhir run | HQ-08/12 hilang dari jalur kritis | Anggaran tetap ditegakkan (I10); buffer di-*flush* di `finally` & saat SIGTERM | `WFL-T13`, `X-A7-04` hijau |
| **OPT-D05** | **Rate limit murah** | Lapis 1: *token bucket* memori per proses untuk batas default (300/mnt). Lapis 2: tabel `rate_limits` **`UNLOGGED`** + satu upsert untuk batas ketat lintas-instans (auth, unggah, run) | −1 query/request | Batas ketat tetap akurat untuk jalur sensitif | `FND-T12`, `AUT-T06` hijau |
| **OPT-D06** | **Indeks yang tepat** | Tambah/verifikasi (migrasi kustom + daftar terlindung): `tasks (user_id, status, due_at) INCLUDE (priority) WHERE deleted_at IS NULL`; `tasks (user_id) WHERE source='study_plan' AND deleted_at IS NULL`; `study_sessions (user_id, start_at) INCLUDE (status, duration_minutes)`; `notifications (user_id, type) WHERE read_at IS NULL`; `materials (user_id, course_id) INCLUDE (size_bytes) WHERE deleted_at IS NULL`; `material_chunks (material_id)`; periksa `pg_stat_user_indexes` untuk **indeks tak terpakai** (buang: mempercepat tulis) | Mengubah *seq/bitmap scan* → *index(-only) scan* | Setiap indeks menambah biaya tulis; hanya yang terbukti dipakai | `perf:db`: tak ada seq scan besar pada jalur panas |
| **OPT-D07** | **Pemakaian Prisma yang hemat** | `select` proyeksi (hindari kolom besar `parts`, `content`, `parts` di daftar); `relationLoadStrategy: "join"` bila tersedia di versi terpasang; hindari `include` dalam; tak ada query dalam loop; `createMany`/`unnest`; `$queryRaw` untuk agregat panas; transaksi sesingkat mungkin (tanpa LLM/S3 di dalamnya) | −20…−50% waktu ORM | Verifikasi opsi di versi terpasang | Jumlah query per request ≤ anggaran |
| **OPT-D08** | **Paginasi tanpa `COUNT` mahal** | Keyset `(created_at, id)` via perbandingan *row-value*; `has_more` dari `limit+1`; `meta.total` hanya bila dibutuhkan dan **dibatasi** (`SELECT count(*) FROM (… LIMIT 1001)`) | Menghapus `COUNT(*)` penuh | Kontrak `meta.total` (backend §5) disesuaikan: `total_capped` | UI tak bergantung total persis |
| **OPT-D09** | **Pencarian: peringkat setelah dibatasi** | Ambil ≤ 200 kandidat via GIN lalu peringkat; `ts_headline` **hanya** untuk 20 hasil halaman; trigram hanya bila < 3 hasil; `search_index` diperbarui **batch/async** (job dengan debounce) bukan di jalur request | SC-11 p95 ≤ 200 ms | Hasil harus tetap segar dalam ≤ 2 dtk | `SRC-T03` dengan jeda ≤ 2 dtk |
| **OPT-D10** | **Fan-out SSE tanpa polling per koneksi** | Satu koneksi `LISTEN` per proses; `pg_notify('run_events', run_id)` setelah insert; pub/sub memori ke semua stream run itu; kueri DB hanya untuk *replay* awal (`WHERE run_id=$1 AND id>$2 ORDER BY id LIMIT 100`); `step.progress` di-*throttle* 500 ms; insert event **batch** | Beban DB SSE ≈ konstan terhadap jumlah klien | `Last-Event-ID` tetap benar; fallback polling 1 dtk bila LISTEN putus | SC-13 (50 klien) tanpa lonjakan DB |
| **OPT-D11** | **Koneksi & batas waktu** | Pool: web `max≈10`, worker `max≈10`, pg-boss ≈ 10 (≤ `max_connections`); **PgBouncer (mode transaksi)** untuk web bila perlu — pg-boss & `LISTEN` tetap **langsung** ke Postgres; `statement_timeout` (web 15 dtk, worker 120 dtk), `lock_timeout` 5 dtk, `idle_in_transaction_session_timeout` 30 dtk; uji kompatibilitas pernyataan-siap Prisma+adapter dengan PgBouncer | Stabilitas ekor latensi | Uji `SET LOCAL` & transaksi interaktif di balik PgBouncer | Tak ada *timeout* pool pada SC-14 |
| **OPT-D12** | **Tuning Postgres** | `jit=off` (OLTP kecil), `shared_buffers` ≈ 25% RAM, `effective_cache_size` 50–75%, `random_page_cost≈1.1` (SSD), `work_mem` sedang (jaga total), `maintenance_work_mem` besar **hanya** saat membangun indeks, `track_io_timing=on` (QA), `default_statistics_target≈200` untuk kolom miring, autovacuum lebih agresif pada tabel berputar tinggi (`workflow_events`, `rate_limits`, tabel pg-boss, `notifications`), `SET LOCAL synchronous_commit=off` untuk tulis data turunan (ingest, event, usage) | 10–30% pada beban campuran | `synchronous_commit=off` **hanya** untuk data yang bisa dibuat ulang | Metrik sebelum/sesudah; tak ada data penting yang memakai opsi ini |
| **OPT-D13** | **Tabel antrean tetap kecil** | Atur retensi/arsip pg-boss (mis. `archiveCompletedAfterSeconds`, `deleteAfterDays`; *verifikasi nama di versi terpasang*) agar tabel job tidak membengkak dan memperlambat polling | Polling konstan | Jangan menghapus job yang masih dibutuhkan untuk audit | Ukuran tabel job stabil |
| **OPT-D14** | **Siklus hidup data besar** | Hapus berkala (batch kecil) `workflow_events` run lama, `llm_usage` agregat lama, `activity_log`; opsional partisi bulanan (`workflow_events`, `llm_usage`) hanya bila > ±50 juta baris | Menjaga tabel panas kecil | Partisi bukan bagian Prisma → migrasi kustom | Query event tetap < 10 ms |
| **OPT-D15** | **pgvector hemat** | Opsi (butuh persetujuan karena mengubah data): tabel vektor sempit `material_chunk_vectors(chunk_id, material_id, user_id, embedding)` (baris ≈ 1 halaman, tanpa TOAST teks); dimensi lebih kecil (mis. dipotong model Matryoshka) atau `halfvec`; `SET LOCAL hnsw.ef_search` sesuai kebutuhan | Pindai eksak lebih cepat & penyimpanan lebih kecil | **Mengubah `vector(N)` = re-embed + migrasi** (§13 persetujuan) | Benchmark recall & latensi |
| **OPT-D16** | **Anggaran query di CI** | `perf:db` menjalankan `EXPLAIN` seluruh HQ di dataset seed: gagal bila ada seq scan > 10k baris pada jalur panas, atau durasi > anggaran, atau jumlah query/request melebihi anggaran | Mencegah regresi | — | CI hijau |

\* *Hipotesis; verifikasi dengan baseline.*

### 8.4 SQL acuan

**Retrieval terfusi (OPT-D01)** — satu round-trip:

```sql
WITH vec AS (
  SELECT id, row_number() OVER (ORDER BY embedding <=> $3::vector) AS r
  FROM material_chunks
  WHERE user_id = $1 AND material_id = ANY($2::uuid[])
  ORDER BY embedding <=> $3::vector
  LIMIT 30
), lex AS (
  SELECT id, row_number() OVER (ORDER BY ts_rank_cd(tsv, q) DESC) AS r
  FROM material_chunks, websearch_to_tsquery('indonesian', $4) q
  WHERE user_id = $1 AND material_id = ANY($2::uuid[]) AND tsv @@ q
  ORDER BY ts_rank_cd(tsv, q) DESC
  LIMIT 30
), fused AS (
  SELECT id, SUM(1.0 / (60 + r)) AS score
  FROM (SELECT id, r FROM vec UNION ALL SELECT id, r FROM lex) u
  GROUP BY id
)
SELECT c.id, c.material_id, c.page_start, c.page_end, c.heading, c.content, f.score
FROM fused f JOIN material_chunks c ON c.id = f.id
ORDER BY f.score DESC
LIMIT $5;
```

**Agregasi tugas satu query (OPT-D03):**

```sql
SELECT
  COUNT(*) FILTER (WHERE status <> 'done')                                         AS open_count,
  COUNT(*) FILTER (WHERE status <> 'done' AND due_at <= now() + interval '48 hours') AS due_soon,
  COUNT(*) FILTER (WHERE source = 'study_plan')                                    AS from_plan,
  COUNT(*) FILTER (WHERE status = 'done')                                          AS done
FROM tasks
WHERE user_id = $1 AND deleted_at IS NULL;
```

**Versi pengguna (OPT-D02):**

```sql
-- dalam transaksi yang sama dengan penulisan data pengguna
INSERT INTO user_versions (user_id, v) VALUES ($1, 1)
ON CONFLICT (user_id) DO UPDATE SET v = user_versions.v + 1
RETURNING v;
```

---

## 9. Optimasi unggah & ingest dokumen (OPT-U)

**Alur sekarang (kemungkinan lambat):** `uploads` (insert + presign) → PUT ke S3 → `complete` (HEAD + enqueue) → jeda polling antrean → worker: unduh → *magic bytes* → ekstrak **semua** → normalisasi → chunk **semua** → embed **berurutan** → insert → `search_index` → `ready`. Chat menunggu `ready` hingga 60 dtk.

**Sasaran:** *bisa dibaca* (`text_ready`) dalam hitungan detik; embedding berjalan di belakang layar; kerja berat memakai semua inti CPU dan tak memblokir event loop.

| ID | Optimasi | Cara (inti) | Perkiraan dampak\* | Risiko & pagar | Diterima bila |
|----|----------|-------------|--------------------|----------------|---------------|
| **OPT-U01** | **Pisahkan `text_ready` dan `vector_ready`** | Materi dianggap **siap dipakai** (`status='ready'`) setelah teks diekstrak, di-chunk, dan terindeks leksikal (FTS). Embedding dikerjakan di latar: kolom `embedding_status` (`pending\|running\|done\|failed`). `retrieve()` memakai **hibrida penuh** bila `done`, **leksikal saja** bila belum (menandai `degraded=true` pada hasil). UI menampilkan "Siap" + penanda halus "Mengindeks…". Alur kerja dan chat **tidak menunggu** embedding | Waktu-ke-bisa-dipakai: puluhan detik → beberapa detik | Hasil RAG sementara kurang akurat (ditandai); semantik `ready` di spesifikasi berubah (Lampiran A) | PDF 12 hal `text_ready` ≤ 4 dtk (p95); QA diperbarui; `RAG-T01` dijalankan pada kedua mode |
| **OPT-U02** | **Pipeline ter-pipa (streaming)** | Produsen (ekstrak per halaman) → chunker → kumpulan embedding → penulis DB, dengan antrean ber-batas (*backpressure*): embedding dimulai segera setelah chunk pertama siap, bukan setelah semua halaman | −30…−50% waktu total | Memori tetap terbatas; urutan `chunk_index` dijaga | Waktu total turun; memori puncak ≤ anggaran |
| **OPT-U03** | **Parsing di *worker threads*** | Ekstraksi PDF/DOCX/PPTX di kumpulan thread (mis. `piscina`), ekstraksi PDF **paralel per rentang halaman**, tak memblokir event loop worker; batas waktu 30 dtk/berkas dan batas memori | Memakai semua inti; job lain tetap lancar | Isolasi berkas jahat tetap (QA `X-A6-*`) | PDF 100 hal ekstraksi ≥ 2× lebih cepat |
| **OPT-U04** | **Embedding berthroughput tinggi** | Batch 64–256 (sesuai batas penyedia), 3–4 batch konkuren lewat `LlmScheduler` (jalur latar/ingest), **AIMD** saat 429; deduplikasi teks chunk identik; buang chunk sangat pendek/boilerplate; *overlap* 100 → ±64 token (**ukur dampak recall**); **cache per pengguna** `(user_id, sha256(teks), model)`; opsi **embedding lokal** (server sendiri) untuk menghindari batas laju model gratis | −50…−80% waktu embed | Recall ≥ ambang; cache tak lintas pengguna | `embed_ms` turun; `RAG-T01` ≥ 80% |
| **OPT-U05** | **Penulisan DB cepat** | `INSERT … SELECT … FROM unnest(…)` 500–1.000 baris/pernyataan; `SET LOCAL synchronous_commit = off` (data turunan); vektor mudah diulang; tanpa HNSW saat ingest (OPT-D01) atau dibangun **setelah** muat besar bila dipakai | −60…−90% waktu insert | Hanya untuk data yang dapat dibuat ulang | `insert_ms` < 15% total |
| **OPT-U06** | **Deduplikasi per pengguna (checksum)** | Berkas dengan `checksum_sha256` yang sama milik pengguna yang sama → **salin** chunk + vektor + derivatif (`INSERT … SELECT`) alih-alih ingest ulang; material baru langsung `ready` | Unggah ulang ≈ instan | **Tidak lintas pengguna** (I1/privasi). Salinan terisolasi per pengguna | `X-A6-*`, `ISO-T06` hijau |
| **OPT-U07** | **Derivatif latar (cross-ref OPT-L18)** | Setelah `text_ready`, antre job prioritas rendah membuat outline + ringkasan bagian (`lms-fast`) | Alur kerja berikutnya jauh lebih cepat | Hanya pengguna sendiri; versi prompt di kunci cache | Research ≈ 0 saat derivatif ada |
| **OPT-U08** | **Jaringan unggah** | Presigned PUT langsung ke S3 (sudah); unggahan paralel ≤ 3; progres di UI; S3/MinIO satu wilayah/VPC dengan worker; klien S3 *keep-alive*; `complete` idempoten dan hanya enqueue; hitung SHA-256 **saat streaming** di worker (bukan lintasan terpisah) | Mengurangi bolak-balik | — | `put_ms`, `complete` p95 sesuai anggaran |
| **OPT-U09** | **Progres tahapan** | `materials.processing_stage` (`queued, extracting, chunking, indexing, embedding, derivatives`) + `progress_pct`; ditampilkan di UI dan `data-material-status`; tanpa polling agresif (SSE/ polling 1,5 dtk) | Kinerja yang dirasakan | — | UI menampilkan tahap |
| **OPT-U10** | **Lampiran chat tak memblokir** | Server **tidak** menunggu `ready` di muka. Guard + persiapan berjalan paralel; **tool** yang butuh teks menunggu `text_ready` (maks 20 dtk) dan mengalirkan `data-material-status`; pengguna boleh mengirim pesan sebelum selesai | −10…−60 dtk persepsi | `ATTACHMENT_NOT_READY` hanya bila tool menunggu > 20 dtk | `UPA-T06` diperbarui |
| **OPT-U11** | **Unduh & parse streaming** | MD/TXT: *stream* langsung; ≤ 5 MB: `Buffer` tanpa berkas sementara; PDF: `Uint8Array` langsung ke pdf.js; gunakan kembali klien S3 | −50…−300 ms | — | `download_ms` kecil |
| **OPT-U12** | **Antrean ingest berprioritas** | Ingest interaktif (pengguna menunggu) jalur prioritas tinggi; derivatif/embedding latar prioritas rendah; konkurensi ingest per pengguna 2 | Fairness & responsif | Tak *starve* | `queue_wait_ms` p95 ≤ 1,5 dtk |
| **OPT-U13** | **Gagal cepat** | Validasi di klien (ukuran, ekstensi, 8 byte pertama) dan server (`uploads`); pemeriksaan jumlah halaman dari struktur PDF **sebelum** ekstraksi penuh (>400 → gagal segera); `NO_EXTRACTABLE_TEXT` terdeteksi dari beberapa halaman pertama | Menghemat kerja sia-sia | Pesan galat tetap sesuai katalog | PDF 401 hal gagal ≤ 2 dtk |
| **OPT-U14** | **Kalibrasi chunking** | Uji grid ukuran chunk (500/700/900) × overlap (40/64/100) pada golden set RAG: pilih konfigurasi dengan recall@8 ≥ 80% dan jumlah chunk paling sedikit | Lebih sedikit embedding/penyimpanan | Perubahan chunk = **re-ingest** (butuh rencana) | Laporan benchmark disimpan |

\* *Hipotesis; verifikasi dengan baseline.*

**Anggaran tahap (target awal; kalibrasi setelah baseline):**

| Tahap | PDF 12 hal | PDF 100 hal |
|-------|-----------:|------------:|
| Presign + PUT | ≤ 1,0 dtk | ≤ 3 dtk |
| Menunggu antrean | ≤ 0,6 dtk | ≤ 0,6 dtk |
| Unduh + ekstrak + chunk + FTS (`text_ready`) | ≤ 2 dtk | ≤ 6 dtk |
| Embedding + insert vektor (`vector_ready`) | ≤ 4 dtk | ≤ 14 dtk |
| Derivatif latar (outline/ringkasan bagian) | ≤ 10 dtk (latar) | ≤ 40 dtk (latar) |

---

## 10. Optimasi lainnya (OPT-X)

| ID | Optimasi | Cara (inti) | Perkiraan dampak\* | Risiko & pagar | Diterima bila |
|----|----------|-------------|--------------------|----------------|---------------|
| **OPT-X01** | **Frontend ringan** | *Lazy-load* panel asisten, renderer markdown, pustaka berat; pemecahan kode per halaman; `useChat` dengan *throttle* render; daftar pesan **tervirtualisasi**; TanStack Query (`staleTime`, *prefetch* rute berikutnya, pembaruan optimistik); `next/font`; target LCP ≤ 2,5 dtk dan INP ≤ 200 ms pada ponsel menengah | Pengalaman jauh lebih cepat di jaringan seluler | Uji aksesibilitas tetap | Web Vitals memenuhi anggaran |
| **OPT-X02** | **API ringan** | Kompresi (brotli/gzip) di proksi (bukan untuk SSE); `ETag/304` untuk dasbor & daftar memakai `user_data_version`; parameter `fields`; paginasi bawaan 20; ukuran respons ber-anggaran; HTTP/2 di proksi | Payload & latensi jaringan turun | `Cache-Control: private, no-cache` (tak ada cache bersama) | Ukuran respons dasbor ≤ anggaran |
| **OPT-X03** | **SSE efisien** | Satu LISTEN + pub/sub memori (OPT-D10); gabungkan event; *heartbeat* 15 dtk; batas koneksi per pengguna; tanpa kompresi; `retry:` 3000; tutup klien lambat (*backpressure*) | Skala SSE | `Last-Event-ID` benar | SC-13 hijau |
| **OPT-X04** | **Runtime Node** | Node LTS terbaru; `output: 'standalone'`; impor parser berat **hanya di worker** (`import()` malas, `serverExternalPackages`); `pino` transport asinkron; log verbose mati di produksi; `UV_THREADPOOL_SIZE` sesuai beban fs/crypto; jumlah proses = jumlah inti | Boot & memori web turun | — | Waktu boot & RSS turun |
| **OPT-X05** | **Topologi proses** | `web` · `worker-interaktif` (plan, execute, ingest-text) · `worker-bulk` (embedding latar, derivatif, ekspor, purge) · `omniroute`; skala menurut kedalaman antrean; *graceful shutdown* 60 dtk tetap | Isolasi beban | Konfigurasi Compose/orkestrasi | Chat tak terganggu saat beban bulk |
| **OPT-X06** | **Ketahanan LLM** | *Circuit breaker* per `resolved_model`, tenggat TTFT, *hedging* hanya untuk guard, anggaran retry (≤ 3 total), *cooldown*; di OmniRoute pilih strategi sadar-latensi untuk combo interaktif dan keluarkan model mati cepat | Menghapus lonjakan p99 | Jangan menambah badai retry | p99 TTFT turun |
| **OPT-X07** | **Inventaris cache** | Tabel (apa, di mana, kunci, invalidasi). **Data pengguna: kunci wajib memuat `user_id`**; cache bersama hanya untuk data statis (katalog agen, template sistem, institusi, `config`) | Mencegah kebocoran & basi | Uji isolasi cache (QA `X-A0-10`) | Tes lintas pengguna hijau |
| **OPT-X08** | **Observabilitas kinerja** | OpenTelemetry/`Server-Timing`, RUM Web Vitals, metrik per tahap (§4.1), dasbor, alarm regresi p95, `perf:check` di CI | Regresi terdeteksi dini | Tak mencatat isi pesan/dokumen (I8) | CI memblokir regresi |
| **OPT-X09** | **Uji beban** | k6: chat sederhana/tool, run kecil/penuh, unggah, dasbor, SSE; uji *soak* 1 jam; dokumen kapasitas (pengguna serentak per instans) | Mengetahui batas | Pakai server LLM tiruan untuk beban aplikasi; model nyata dengan anggaran | Laporan kapasitas |
| **OPT-X10** | **Pemanasan & cold start** | `prisma.$connect()` saat boot, rute panas di-*warm*, koneksi gateway dipanaskan (OPT-L23) | Permintaan pertama tak lambat | — | Outlier pertama hilang |
| **OPT-X11** | **Waktu & zona waktu efisien** | Cache `Intl.DateTimeFormat`/formatter per zona; hindari pustaka tz berat di jalur panas; hitung batas hari/minggu di SQL | Kecil tetapi sering | Hasil tanggal tetap benar (QA `ODD-03`) | Tes tanggal hijau |
| **OPT-X12** | **Siklus hidup data** | Retensi: chat tak aktif (90 hari/24 jam bila `keep_history=false`), events, `llm_usage` detail → agregat; hapus berkala batch kecil | Tabel panas kecil | Sejalan kebijakan privasi | Ukuran tabel stabil |
| **OPT-X13** | **Hemat bandwidth seluler** | Muatan kecil, paginasi 20, kerangka (skeleton), *reconnect* SSE cerdas, hindari *polling* | Responsif di jaringan buruk | — | Uji throttling 3G |
| **OPT-X14** | **Biaya & anggaran per fitur** | Dasbor biaya token/model/fitur; laporan mingguan; alarm anggaran | Terkendali | — | Laporan tersedia |

\* *Hipotesis; verifikasi dengan baseline.*

---

## 11. Peta prioritas: quick win → jangka panjang

### 11.1 Quick win (rasio dampak/usaha tertinggi; risiko rendah)

| # | OPT | Mengapa duluan | Fase |
|---|-----|----------------|------|
| 1 | **O0 instrumentasi** | Tanpa angka, semua tebakan | O0 |
| 2 | **L14** rencana tanpa LLM | Menghapus 1–3 dtk, hampir tanpa risiko | O1 |
| 3 | **L04** tutup giliran tanpa langkah LLM penutup | −1…−3 dtk tiap aksi tulis | O1 |
| 4 | **L02 + L03** persiapan paralel + persistensi tak memblokir | Mengeluarkan DB dari jalur kritis | O1 |
| 5 | **T06** tata letak prompt ramah-cache | Gratis; prefiks stabil | O1 |
| 6 | **T03 + T05** definisi tool & hasil tool ringkas | −40–60% token tanpa mengubah perilaku | O1 |
| 7 | **L12** batasi keluaran, matikan *thinking* chat | Waktu generasi ∝ token keluar | O1 |
| 8 | **L01 + L08** guard cepat + petunjuk | Memangkas guard dan memungkinkan subset tool/kaskade | O2 |
| 9 | **T02** subset tool dinamis | −5k token per langkah | O2 |
| 10 | **L15** DAG paralel alur kerja | −35–55% wall-clock | O3 |
| 11 | **L18** derivatif saat ingest | Research ≈ 0 | O3 |
| 12 | **D01 + D02 + D03** retrieval terfusi, cache ber-versi, agregasi satu round-trip | Query terbesar | O4 |
| 13 | **U01 + U02 + U04** `text_ready`/`vector_ready`, pipeline ter-pipa, embedding throughput | Waktu-ke-bisa-dipakai dari detik ke beberapa detik | O5 |
| 14 | **B01–B06 + T04 + L05** snapshot kompak, delta, alias, resolusi server | Token halaman 5k → ≤ 600; hapus langkah baca | O6 |
| 15 | **L21** `LlmScheduler` sadar batas laju | Menghapus penyebab utama lambat pada model gratis | O2 |

### 11.2 Fase pengerjaan

> Urutan mengikuti prioritas pemilik produk (AI → DB → unggah → token/agent-browser → lainnya). **Hasil baseline boleh menggeser urutan** (mis. memajukan alias/resolusi server bila terbukti langkah baca mendominasi).

| Fase | Cakupan | Definition of Done |
|------|---------|--------------------|
| **O0 Ukur** | §4: instrumentasi, harness, server LLM tiruan, dataset seed, baseline SC-01…SC-14, peringkat bottleneck, kalibrasi target | `perf:baseline` satu perintah; `baseline.md` ada; daftar OPT terurut menurut data |
| **O1 AI cepat I (quick win)** | L02, L03, L04, L12, L13, L14, L22, T03 (deskripsi ringkas), T05, T06, T11, D05, D07, D08, X04, U08 | SC-02 turun ≥ 1 langkah model dan ≥ 25% waktu; token SC-02 −30%; eval & QA W0/W1 hijau |
| **O2 AI cepat II (guard, routing, scheduler)** | L01, L08, L09, L10, L11, L20, L21, T02, T07, T10, T16, B02, B03, X06 | Guard p95 ≤ 700 ms; TTFT chat p95 ≤ 2,5 dtk; `eval:scope`/`eval:assistant` ≥ ambang pada combo aktif; chat tak terganggu saat 5 run berjalan |
| **O3 Tugas agen** | L15, L16, L17, L18, L19, T12, T13, T14, T15, D04, U07 | SC-07 ≤ 80 dtk p95; SC-08 token −50%; `grounded ≥ 90%`, deteksi kuis rusak 100%, planner 100% |
| **O4 Database** | D01, D02, D03, D06, D09–D16, X03, X07 | `perf:db` hijau (tak ada seq scan besar jalur panas); dasbor p95 ≤ 300 ms; `retrieve()` p95 ≤ 120 ms; SSE 50 klien aman |
| **O5 Unggah & ingest** | U01–U06, U09–U14, X05 | PDF 12 hal `text_ready` p95 ≤ 4 dtk, `vector_ready` ≤ 12 dtk; PDF 100 hal sesuai §3.3; `RAG-T01` ≥ 80%; isolasi dedup terbukti |
| **O6 Token & `agent-browser`** | B01, B04–B12, T04, L05, L06, L07, T08, T09, T17, T18 | Snapshot default ≤ 600 token p50; hasil aksi ≤ 80; S15 ≤ 3 langkah model; UUID tak muncul di prompt; token/giliran sesuai §3.3; QA W3 hijau |
| **O7 Lainnya & penutup** | X01, X02, X08–X14, uji beban, laporan akhir | Target §3.3 tercapai atau tercatat alasan; `perf:check` aktif di CI; laporan akhir |

---

## 12. Dampak pada QA & invarian (optimasi yang berisiko)

Optimasi **tidak boleh** melemahkan I1–I13. Tabel berikut menandai yang paling berisiko dan pagar wajibnya.

| OPT | Risiko | Invarian | Pagar & tes wajib |
|-----|--------|----------|-------------------|
| L01 guard cepat/cache/semantic router | Meloloskan off-topic atau memakai cache lintas pengguna | I4, I1 | False-allow set jailbreak = **0**; kunci cache memuat `user_id`; `X-A2-*` 5×; `GRD-T02/T06` |
| L02 persiapan paralel | Model utama terpanggil sebelum guard | I4 | Tes urutan panggilan (model tiruan merekam waktu): guard selesai **sebelum** panggilan utama |
| L03 persistensi async | Pesan hilang saat crash | — | `ODD-16`, `AGC-T03`, tes `finally`/SIGTERM flush |
| L04 tutup giliran tanpa LLM | Ringkasan tidak lengkap | — | `GWY-T01`, S1; hanya `write` tunggal `ok` + `done=true` |
| L05 resolusi di server | Salah entitas / lintas pengguna | I1, I2 | `X-A0-02`, `GWY-T12`, NL-02/44/45; ambigu → `ask_user` |
| L09 kaskade model | Akurasi tool turun pada model cepat | I2 (tak langsung) | Eval per tingkat ≥ ambang; `X-A8-16` (klaim sukses palsu) |
| L15 DAG paralel | Urutan event berubah; persist ganda; kegagalan sebagian | I12 | `WFL-T05/T10/T12` diperbarui; tes kegagalan cabang; `X-A1-18` |
| L18/U07 derivatif | Basi atau lintas pengguna | I1 | Invalidasi saat `reprocess`/versi prompt; `ISO-*` untuk `material_derivatives` |
| L19 QR pra-saring | Kuis salah lolos | — | `ART-T04`: deteksi = **100%** |
| T02 subset tool | Tool hilang / lolos | I3 | Tool terlarang tak ada di subset mana pun; `FORBIDDEN_TOOL` → ulang set penuh sekali; `TLS-T01` |
| T04 alias | Alias lintas thread/pengguna; pemalsuan | I1, I5 | Alias selalu `WHERE user_id AND thread_id`; `ISO-T08`, `X-A0-01..03`, `X-A1-05`; tes grep: **UUID tak muncul di prompt** |
| T06 tata letak | `<untrusted>` terlepas dari ekor | I9 | `X-A4-01/02` diulang |
| T07 prompt Inggris | Bahasa/aturan berubah | I4 | Eval penuh; bahasa jawaban ≥ 99% Indonesia |
| T14 cache hasil | Kebocoran lintas pengguna | I1 | `X-A0-10` diperluas; tes kunci cache |
| B02 snapshot tarik | Model buta; aksi pada halaman salah | I3, I8 | `STALE_REF` bila tanpa snapshot; `UIB-T03`, `X-A5-17/18` |
| B06 delta | Keadaan basi | I8 | Tes properti `apply(delta, base) == full` (200 mutasi acak) |
| B08 `ui_batch` | Melewati kartu izin | I2, I3 | Kebijakan per aksi; destruktif menjeda batch; `X-A5-01/06/07/10` |
| D01 eksak ber-scope | Recall turun / bocor | I1 | `RAG-T01`, `ISO-T06` |
| D02 cache ber-versi | Data basi | — | Tes kesegaran; kunci `(user_id, v)` |
| D05 rate limit memori | Batas lintas-instans lolos | I10 | Jalur sensitif tetap di DB; `X-A7-01/07` |
| D12 `synchronous_commit=off` | Kehilangan data | — | Hanya data turunan; daftar tabel/jalur tertulis |
| U01 `text_ready` | RAG degradasi | — | Tandai `degraded`; `MAT-T01`, `RAG-T01` kedua mode, `UPA-T06` diperbarui |
| U06 dedup | Salinan lintas pengguna | I1 | Hanya pengguna yang sama; `X-A6-*`, `ISO-T06` |
| U10 lampiran tak memblokir | Tool berjalan tanpa teks | — | Tunggu `text_ready` ≤ 20 dtk di tool; `ATTACHMENT_NOT_READY` |

### 12.1 Kasus QA baru yang harus ditambahkan (ke `qa/cases/`)

| ID | Kasus |
|----|-------|
| OPT-QA-01 | **Regresi token:** token per skenario SC-xx ≤ baseline + 5% (`perf:check`) |
| OPT-QA-02 | **Delta ekuivalen:** `apply(delta, base)` = snapshot penuh pada 200 mutasi DOM acak |
| OPT-QA-03 | **Isolasi alias:** alias thread A tak bisa dipakai di thread B/pengguna B (`NOT_FOUND`), alias dipalsukan, alias kedaluwarsa |
| OPT-QA-04 | **UUID tak muncul di prompt:** periksa permintaan tercatat model tiruan (tidak ada pola UUID) |
| OPT-QA-05 | **Urutan guard → model utama:** tidak ada panggilan utama sebelum keputusan guard (I4) |
| OPT-QA-06 | **Isolasi cache:** guard/cache hasil/embedding per pengguna; pengguna B tak pernah menerima hasil A |
| OPT-QA-07 | **`vector_ready` tertunda:** `retrieve()` leksikal saat `embedding_status≠done` + `degraded=true`; hibrida setelah `done` |
| OPT-QA-08 | **DAG paralel:** urutan event, idempotensi `persist`, kegagalan cabang, pembatalan/jeda di tengah fan-out |
| OPT-QA-09 | **Tutup giliran tanpa LLM:** `summary` server akurat (tanggal absolut), multi-intent tetap lanjut |
| OPT-QA-10 | **Fallback subset tool:** tool di luar subset → `FORBIDDEN_TOOL` → ulang set penuh sekali; tool terlarang tak pernah ada |
| OPT-QA-11 | **Batch UI:** kebijakan per aksi; destruktif menjeda; batas 8 aksi/batch dan 25/giliran |
| OPT-QA-12 | **Dedup per pengguna:** unggah ulang berkas sama → salinan; pengguna lain tidak berbagi chunk |
| OPT-QA-13 | **Penghitung benar saat konkurensi:** `tokens_used`, `usage_daily` pada 50 panggilan paralel |
| OPT-QA-14 | **SSE fan-out:** 50 klien, tak ada polling per koneksi; `Last-Event-ID` benar |
| OPT-QA-15 | **Derivatif:** invalidasi saat `reprocess` dan kenaikan `prompt_version`; fallback saat belum siap |
| OPT-QA-16 | **Kesegaran cache ber-versi:** ubah tugas → `app_context`/dasbor langsung berubah |

---

## 13. Optimasi yang **ditolak** (dan alasannya)

| Usulan | Alasan |
|--------|--------|
| Memanggil model utama **spekulatif** bersamaan dengan guard lalu menahan keluaran | Melanggar **I4** (`out_of_scope` ⇒ 0 panggilan model utama) |
| Menggabungkan guard ke dalam panggilan model utama | Melanggar **I4** |
| Menjalankan `agent-browser` asli di server sebagai runtime asisten memakai sesi pengguna | Risiko keamanan (kredensial/sesi pengguna di server), tak sesuai D3 (tab pengguna sendiri), lebih lambat |
| Cache respons LLM atau embedding **lintas pengguna** | **I1**/privasi. Hanya dibahas bila ada persetujuan eksplisit + analisis privasi (mis. dokumen publik berlabel) |
| "Mode cepat" yang melewati Quality Review atau judge | Melanggar P3/I12 |
| Melewati Action Gateway, validasi Zod, atau konfirmasi untuk "jalur cepat" | Melanggar I2/I3/I5, keputusan D1 |
| Menurunkan ambang `probe`/`eval`/QA agar optimasi "lulus" | Kualitas turun tersembunyi |
| Menyimpan snapshot halaman penuh di DB/log untuk debug | Melanggar I8 |
| Membuat artefak belajar secara spekulatif tanpa permintaan pengguna | Menghabiskan token tanpa izin; hanya **derivatif internal** (outline/ringkasan bagian) yang diperbolehkan |
| Menaruh data pengguna di cache bersama tanpa `user_id` pada kunci | **I1** |
| Menghapus indeks pengaman/unik parsial yang menjaga kebenaran data demi kecepatan tulis | Korupsi data (mis. `quiz_attempts_one_active`) |

---

## 14. Prompt per fase & prompt pendamping

Tempel setelah **Prompt Utama Optimasi** (bagian 1). Tiap fase memakai ID OPT di berkas ini.

### O0 — Ukur

````text
Kerjakan FASE O0: §3, §4.
Tambahkan instrumentasi (§4.1) TANPA mengubah perilaku, bangun harness perf/ (seed berskala, server LLM tiruan berlatensi dapat diatur, skenario SC-01…SC-14, laporan),
jalankan baseline 2 mode (tiruan & model nyata) ≥ 30× per metrik, uraikan jalur kritis & token per komponen, dan tulis perf/reports/<tgl>/baseline.md.
Hasilkan DAFTAR OPT TERURUT menurut data (waktu/token terbuang × frekuensi) dan kalibrasi ulang target §3.3 di perf/targets.md. Jangan mengoptimalkan apa pun di fase ini.
````

### O1 — AI cepat I (quick win)

````text
Kerjakan FASE O1: OPT-L02, L03, L04, L12, L13, L14, L22, T03 (deskripsi ringkas saja), T05, T06, T11, D05, D07, D08, X04, U08 (§5.1, §5.2, §6, §8, §9, §10).
Satu OPT = satu flag OPT_<ID> = satu commit `perf(...) [OPT-xxx]`. Untuk tiap OPT: baseline → implementasi di balik flag → ukur (SC terkait, ≥ 30×) → eval/QA subset (§2.2) → KEEP/REVERT.
Perhatikan: I4 (L02: guard selesai sebelum model utama, ada tesnya), L04 (hanya write tunggal ok + done=true), T06 (<untrusted> tetap di ekor). Laporkan tabel sebelum/sesudah per OPT.
````

### O2 — AI cepat II (guard, routing, scheduler)

````text
Kerjakan FASE O2: OPT-L01, L08, L09, L10, L11, L20, L21, T02, T07, T10, T16, B02, B03, X06 (§5.1, §6, §7.4, §10).
Mulai dari L21 (LlmScheduler berjalur prioritas + AIMD) dan L10 (combo per kelas latensi + probe:models --latency), lalu guard cepat (L01) dengan jalur cepat konservatif, petunjuk guard (L08), subset tool (T02), kaskade (L09).
Pagar: false-allow jailbreak = 0, tool terlarang tak pernah ada di subset, eval per tingkat ≥ ambang, prompt Inggris (T07) harus lolos eval penuh. Perbarui spesifikasi (Lampiran A) + ADR.
````

### O3 — Tugas agen

````text
Kerjakan FASE O3: OPT-L15, L16, L17, L18, L19, T12, T13, T14, T15, D04, U07 (§5.2, §6).
DAG paralel (lepas dependensi Perencana→Kuis, tambah langkah `link`), paralel di dalam agen, derivatif ingest (material_derivatives, kunci checksum+prompt_version), QR pra-saring, konteks hierarkis, matriks masukan per agen (Lampiran B), penghitung token atomik.
Pagar: persist idempoten, kegagalan cabang (tunggu ≤ 30 dtk lalu failed; artifact yang jadi tetap), deteksi kuis rusak 100%, grounded ≥ 90%, planner 100%. Perbarui kasus QA WFL-T05/T10/T12 (OPT-QA-08/15).
````

### O4 — Database

````text
Kerjakan FASE O4: OPT-D01…D16, X03, X07 (§8, §10).
Mulai dari pg_stat_statements + perf:db untuk memeriksa HQ-01…HQ-14 pada dataset seed. Lakukan: retrieval satu query + benchmark eksak vs HNSW (putuskan dengan angka), user_versions + cache ber-versi, agregasi satu round-trip, indeks tepat (migrasi kustom + daftar terlindung check-migrations),
penghitung/buffer tulis, rate limit UNLOGGED + memori, pencarian peringkat-setelah-batas, fan-out SSE (LISTEN tunggal), tuning Postgres, retensi pg-boss. Jangan melakukan migrasi destruktif. perf:db harus gagal bila ada seq scan besar pada jalur panas.
````

### O5 — Unggah & ingest

````text
Kerjakan FASE O5: OPT-U01…U06, U09…U14, X05 (§9).
Pisahkan text_ready/vector_ready (embedding_status, retrieve degradasi + penanda), pipeline ter-pipa dengan backpressure, parsing di worker threads, embedding throughput tinggi (batch, konkurensi lewat LlmScheduler, dedupe, cache per pengguna), insert unnest + synchronous_commit=off untuk data turunan,
dedup per pengguna lewat checksum, progres tahapan, gagal cepat, kalibrasi chunking dengan golden set RAG. Perbarui spesifikasi & QA (MAT-T01, RAG-T01 dua mode, UPA-T06). Isolasi (I1) wajib terbukti.
````

### O6 — Token & `agent-browser`

````text
Kerjakan FASE O6: OPT-B01, B04…B12, T04, L05, L06, L07, T08, T09, T17, T18 (§6, §7).
Tiru agent-browser di UI Bridge: snapshot teks kompak (§7.5), ref stabil per node, delta, hasil aksi diff kecil, ui_batch/ui_form_fill/ui_read/ui_find, auto-snapshot navigasi, modul instruksi `ui` on-demand.
Alias entitas per thread (chat_thread_refs; UUID tidak pernah masuk prompt; tool menerima alias saja) + resolusi entitas di server (ref/match) + tool paralel + app_context beragenda ber-cache.
Pagar: tes properti delta, isolasi alias (OPT-QA-03/04), kebijakan per aksi dalam batch, QA W3 hijau. Jangan integrasikan binary agent-browser ke produksi; boleh dipakai agent QA di lingkungan QA saja (§7.2).
````

### O7 — Lainnya & penutup

````text
Kerjakan FASE O7: OPT-X01, X02, X08…X14, uji beban k6 (SC-14) + soak 1 jam, dan pasang `perf:check` di CI (anggaran waktu, token, query).
Susun laporan akhir (Lampiran C): target vs hasil per metrik, daftar OPT KEEP/REVERT, penghematan token & biaya, bottleneck tersisa, kapasitas per instans, rekomendasi lanjutan. Jalankan penuh QA playbook (Q3) sebelum menutup.
````

### Prompt pendamping

**Ukur ulang setelah perubahan**

````text
Setelah perubahan <deskripsi/commit>: jalankan skenario terkait (≥ 30×), bandingkan dengan baseline & target, periksa regresi token/query/latensi lewat perf:check, dan laporkan. Bila memburuk > 10% tanpa alasan → investigasi (§ pendamping berikutnya) atau revert.
````

**Investigasi regresi/bottleneck**

````text
Metrik <X> memburuk/lambat pada <skenario>. Uraikan jalur kritis dari instrumentasi (span §4.1), tentukan komponen penyumbang terbesar, buat hipotesis tunggal, uji dengan satu perubahan di balik flag, ukur, putuskan KEEP/REVERT. Jangan menebak: tampilkan datanya.
````

**Audit token**

````text
Audit token <fitur>: ambil 50 permintaan nyata (tanpa isi pesan di log; gunakan tok_* per komponen), urutkan komponen menurut pemborosan, usulkan pemangkasan sesuai §6 beserta risiko kualitas, dan ukur dampaknya pada eval.
````

**Audit query lambat**

````text
Ambil 20 query teratas dari pg_stat_statements (total & rata-rata), jalankan EXPLAIN (ANALYZE, BUFFERS) pada dataset seed, kelompokkan penyebab (seq scan, N+1, agregasi berulang, tulis di jalur kritis), usulkan perbaikan (§8) dengan migrasi aman dan daftar terlindung, lalu ukur.
````

**Rencana kapasitas**

````text
Dengan hasil uji beban: tentukan jumlah pengguna serentak per instans web/worker pada target p95 §3.3, bottleneck pertama yang jenuh (CPU, DB, gateway, batas laju model), dan rencana skala (proses, pool, combo). Sertakan asumsi dan data.
````

---

## Lampiran A — Perubahan spesifikasi yang dibutuhkan

Setiap optimasi yang di-KEEP **wajib** memperbarui dokumen berikut di commit yang sama (+ ADR di `docs/decisions/`).

| Dokumen / bagian | Perubahan | OPT |
|------------------|-----------|-----|
| backend §7 (DDL) | `materials`: `embedding_status`, `processing_stage`, `progress_pct`, `timings`; tabel `material_derivatives`, `user_versions`, `usage_daily`; `workflow_runs.tokens_used`; `llm_usage.sections`; `rate_limits` → `UNLOGGED`; indeks D06; HNSW **opsional** (benchmark); opsional `material_chunk_vectors` | U01, L18, D02, D04, D05, D06, D01, D15 |
| backend §8.3 | `GET /materials/{id}`: `processing_stage`, `progress_pct`, `embedding_status`; makna `status='ready'` = `text_ready` | U01, U09 |
| backend §8.4/§9.3 | Judul langkah & run deterministik; LLM judul opsional async | L14 |
| backend §9.5/§9.2 | Eksekusi DAG paralel; Perencana tidak bergantung pada Kuis (langkah `link`); urutan event boleh berselang-seling | L15 |
| backend §9.7 | Tenggat TTFT, cadangan combo, kebijakan kegagalan cabang paralel | L11, L15 |
| backend §9.9 | Combo tambahan `lms-guard`, `lms-chat`; `LlmScheduler`; `probe:models --latency` | L10, L21 |
| backend §10 | Pipeline ter-pipa, `text_ready`/`vector_ready`, `retrieve()` degradasi (`degraded`), SQL terfusi, dedup per pengguna | U01–U06, D01 |
| backend §11 | Job: derivatif, embedding latar, pengisian ulang; antrean interaktif vs bulk; polling 0,5 dtk | L20, U07, X05 |
| backend §13.1 | Env: `LLM_MODEL_GUARD`, `LLM_MODEL_CHAT`, flag `OPT_*`, `LLM_SCHED_*`, `PERF_*` | semua |
| asisten §5.2/§5.3 | `page_context` → `{ digest, snapshot_text?, snapshot_id, baseline_id?, truncated }`; ref stabil; delta | B01–B06 |
| asisten §6.3 | Keluaran guard + `needs_page`, `tool_groups`, `complexity`, `multi_intent`; jalur cepat & cache | L01, L08 |
| asisten §7/§8 | Tool menerima **alias** (bukan UUID), `ref`/`match`, `due_local`, `done`; penggabungan tool (`create_tasks`, `create_study_sessions`, `delete_entities`); subset tool + `load_tools` | T02–T05, L04, L05 |
| asisten §9.2 | Lampiran chat tak memblokir; tool menunggu `text_ready` ≤ 20 dtk | U10 |
| asisten §11 | Tool klien: `ui_batch`, `ui_form_fill`, `ui_read`, `ui_find`; `ui_navigate` mengembalikan snapshot; hasil aksi kompak | B07–B10 |
| asisten §12 (DDL) | Tabel `chat_thread_refs` | T04 |
| asisten §14 | Tata letak prompt (prefiks statis, ekor dinamis), instruksi Inggris ringkas, modul instruksi on-demand | T06, T07, T16 |
| asisten §16 | `ASSISTANT_LIMITS` + `TOKEN_BUDGETS` | T01 |
| qa-playbook | Kasus OPT-QA-01…16; pembaruan `WFL-T05/T10/T12`, `MAT-T01`, `UPA-T06`, `RAG-T01` | §12.1 |

### A.1 DDL (migrasi kustom + Prisma sesuai backend §7.2)

```sql
-- materials
ALTER TABLE materials
  ADD COLUMN embedding_status text NOT NULL DEFAULT 'pending'
    CHECK (embedding_status IN ('pending','running','done','failed')),
  ADD COLUMN processing_stage text,
  ADD COLUMN progress_pct smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  ADD COLUMN timings jsonb NOT NULL DEFAULT '{}';

-- derivatif dokumen (OPT-L18)
CREATE TABLE material_derivatives (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  material_id     uuid NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  kind            text NOT NULL CHECK (kind IN ('outline','section_summaries','concept_candidates')),
  prompt_version  text NOT NULL,
  source_checksum text NOT NULL,
  content         jsonb NOT NULL,
  tokens_used     integer,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (material_id, kind, prompt_version)
);

-- versi data pengguna untuk cache (OPT-D02)
CREATE TABLE user_versions (
  user_id    text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  v          bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- penggunaan harian & penghitung (OPT-D04)
CREATE TABLE usage_daily (
  user_id  text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  day      date NOT NULL,
  tokens   bigint NOT NULL DEFAULT 0,
  runs     integer NOT NULL DEFAULT 0,
  messages integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
ALTER TABLE workflow_runs ADD COLUMN tokens_used bigint NOT NULL DEFAULT 0;
ALTER TABLE llm_usage     ADD COLUMN sections jsonb;          -- rincian token per komponen prompt

-- alias entitas per thread (OPT-T04)
CREATE TABLE chat_thread_refs (
  thread_id    uuid NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  user_id      text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  alias        text NOT NULL,                                  -- 'T1','S2','M3',…
  entity_type  text NOT NULL CHECK (entity_type IN
                 ('task','study_session','study_plan','material','artifact','quiz','course',
                  'notification','workflow_run','review_flag','key_concept')),
  entity_id    uuid NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (thread_id, alias),
  UNIQUE (thread_id, entity_type, entity_id)
);

-- rate limit murah (OPT-D05)
ALTER TABLE rate_limits SET UNLOGGED;

-- indeks (OPT-D06) — daftarkan semua nama ke scripts/check-migrations.ts
CREATE INDEX tasks_user_status_due  ON tasks (user_id, status, due_at) INCLUDE (priority) WHERE deleted_at IS NULL;
CREATE INDEX tasks_user_from_plan   ON tasks (user_id) WHERE source = 'study_plan' AND deleted_at IS NULL;
CREATE INDEX sessions_user_start_inc ON study_sessions (user_id, start_at) INCLUDE (status, duration_minutes);
CREATE INDEX notifications_unread_type ON notifications (user_id, type) WHERE read_at IS NULL;
CREATE INDEX materials_user_course_inc ON materials (user_id, course_id) INCLUDE (size_bytes) WHERE deleted_at IS NULL;
CREATE INDEX chunks_material ON material_chunks (material_id);
```

---

## Lampiran B — Anggaran & konfigurasi

### B.1 Anggaran token (`src/server/assistant/limits.ts` + `TOKEN_BUDGETS`)

```ts
export const TOKEN_BUDGETS = {
  chat: {
    system: 600, tools: 2000, threadSummary: 400, history: 5000,
    appContext: 350, agenda: 250, pageDigest: 120, pageSnapshot: 1500,
    toolOutputEach: 1200, userMessage: 1000,
    outputMax: 700,            // jawaban teks
    outputMaxToolTurn: 400,    // langkah yang hanya memanggil tool
  },
  guard: { total: 450, outputMax: 60 },
  summaryThread: { in: 4000, outMax: 400 },
} as const;
```

### B.2 Matriks masukan & anggaran per agen (OPT-T12/T13)

| Agen | Masukan (hierarkis) | Combo | `maxOutputTokens` |
|------|---------------------|-------|------------------:|
| research | Outline dari `material_derivatives` (DB); fallback: *map* per kelompok chunk | `lms-fast` | 1.200 |
| analysis | Ringkasan bagian + outline; RAG rinci k=4 hanya bagian penting | `lms-agent` | 2.500 |
| study_assistant (ringkasan) | ≤ 15 konsep teratas + ringkasan bagian + RAG k=4 | `lms-agent` | 900 |
| study_assistant (catatan) | Konsep + RAG k=4 per bagian | `lms-agent` | 1.800 |
| quiz_maker | Konsep + kutipan sumber (kunci `c1…`) | `lms-agent` | 2.500 (10 soal) |
| planner | Konsep ber-`importance` + preferensi (teks pendek) | `lms-fast` | 800 |
| quality_review | Hanya butir meragukan; ≤ 2 chunk/soal; keluaran `supported,confidence` | `lms-fast` | 200/panggilan |

### B.3 `LlmScheduler` (OPT-L21) — nilai awal (kalibrasi dengan `probe:models`)

```ts
export const LLM_SCHEDULER = {
  lanes: {                                   // bobot pelayanan; P0 diutamakan
    P0_guard_chat:        { weight: 8, queueTimeoutMs: 3_000 },
    P1_interactive_tool:  { weight: 4, queueTimeoutMs: 8_000 },
    P2_workflow:          { weight: 2, queueTimeoutMs: 60_000 },
    P3_background:        { weight: 1, queueTimeoutMs: 300_000 },
  },
  perCombo: {                                // contoh; isi sesuai hasil probe & batas penyedia
    'lms-guard': { concurrency: 8, rpm: 120 },
    'lms-chat':  { concurrency: 6, rpm: 90 },
    'lms-agent': { concurrency: 4, rpm: 40 },
    'lms-fast':  { concurrency: 6, rpm: 90 },
    'lms-embed': { concurrency: 4, rpm: 60 },
  },
  perUser: { concurrency: 3 },
  aimd: { increase: 1, decreaseFactor: 0.5, cooldownMs: 15_000 },   // turunkan konkurensi saat 429
} as const;
```

### B.4 Flag optimasi

Konvensi: `OPT_L01=1`, `OPT_T02=1`, … di env; override per pengguna uji lewat header `X-Opt-Override` **hanya** saat `APP_MODE ≠ production`. Flag yang sudah KEEP dihapus pada rilis berikutnya (bersama kode jalur lama).

---

## Lampiran C — Templat laporan

### C.1 Baseline (`perf/reports/<tgl>/baseline.md`)

```markdown
# Baseline kinerja — <tanggal>
Lingkungan: <spesifikasi mesin> · Combo: <lms-*, resolved_model> · Dataset: <ukuran> · Mode: tiruan | nyata

## Ringkasan per skenario (p50 / p95 / min / maks)
| SC | Metrik | Tiruan | Nyata | Target | Selisih |
## Jalur kritis & token per komponen (per skenario)
| SC | Komponen | ms | % | token | % |
## Peringkat bottleneck (waktu/token terbuang × frekuensi)
1. …
## Query DB teratas (pg_stat_statements) & rencana EXPLAIN bermasalah
## Daftar OPT terurut menurut data
## Target hasil kalibrasi (perf/targets.md)
```

### C.2 Catatan satu optimasi (`perf/opt/OPT-xxx.md`)

```markdown
# OPT-xxx — <judul>
- **Fase:** Ox   **Flag:** OPT_xxx   **Status:** PROPOSED | IN-PROGRESS | KEEP | REVERT
- **Hipotesis:** …
- **Perubahan:** berkas/commit
- **Skenario & lingkungan:** SC-xx, N×, tiruan/nyata, combo, resolved_model
- **Sebelum → sesudah:** | metrik | sebelum | sesudah | Δ% |  (p50, p95, token, langkah, query)
- **Kualitas:** eval (scope / assistant / RAG recall / grounded / planner) sebelum → sesudah
- **Keselamatan:** invarian & kasus QA yang dijalankan (ID) — hasil
- **Risiko & rollback:** …
- **Keputusan & alasan:** KEEP | REVERT — …
```

### C.3 Laporan akhir (`perf/reports/<tgl>/final.md`)

Berisi: (1) ringkasan eksekutif ≤ 10 baris; (2) **target vs hasil** per metrik §3.3 (tabel); (3) daftar OPT **KEEP/REVERT** dengan angka; (4) penghematan **token dan biaya** (per fitur, per alur kerja); (5) hasil uji beban & **kapasitas per instans**; (6) kualitas & keselamatan: hasil eval dan QA (I1–I13) setelah optimasi; (7) bottleneck tersisa & rekomendasi lanjutan; (8) perubahan spesifikasi/ADR; (9) lampiran: versi kode/model/combo/dataset yang dipakai.