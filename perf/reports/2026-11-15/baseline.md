# Baseline Kinerja — 2026-11-15

> **Lingkungan:** Linux x86_64 · Node 20 · PostgreSQL 16 + pgvector · Prisma 7  
> **Model Nyata:** gemini/gemini-3.5-flash-lite (http://localhost:20128/v1)  
> **Dataset Uji:** 10,000 tasks · 2,000 materials · 10,000 chunk vectors (1536-dim) · 100,000 search_index · 1,000 threads · 50,000 llm_usage  
> **Tanggal Pengujian:** 2026-11-15T20:39:20.262Z  

---

## 1. Ringkasan per Skenario (p50 / p95 / Min / Maks)

| ID | Skenario | Mode Tiruan (Overhead) p50 / p95 | Model Nyata p50 / p95 | Target Awal §3.3 | Selisih terhadap Target |
|----|----------|----------------------------------|-----------------------|------------------|-------------------------|
| **SC-01** | Chat sederhana (tanpa tool) | 69 ms / 73 ms | 1.69 s / 1.91 s | ≤ 1,2 dtk / ≤ 2,5 dtk | 1.91s |
| **SC-02** | Chat + 1 tool tulis | 571 ms / 588 ms | 1.54 s / 1.88 s | ≤ 3,0 dtk / ≤ 6,0 dtk | 1.88s |
| **SC-03** | Chat + konfirmasi | 435 ms / 458 ms | 1.40 s / 1.88 s | ≤ 3,5 dtk / ≤ 7,0 dtk | 1.88s |
| **SC-04** | Chat out-of-scope (guard) | 3 ms / 5 ms | 0.00 s / 0.00 s | ≤ 350 ms / ≤ 700 ms | 3ms |
| **SC-05** | Chat dengan halaman | 218 ms / 220 ms | 1.22 s / 1.27 s | ≤ 2,0 dtk / ≤ 4,0 dtk | 1.27s |
| **SC-06** | UI Bridge aksi UI | 420 ms / 437 ms | 2.37 s / 6.78 s | — | 6.78s |
| **SC-07** | Alur kerja kecil (rencana alur) | 601 ms / 729 ms | 7.02 s / 61.65 s | — | 61.65s |
| **SC-10** | Dasbor API (13 queries) | 7 ms / 15 ms | 0.01 s / 0.01 s | ≤ 120 ms / ≤ 300 ms | 9ms |
| **SC-11** | Pencarian (100k baris) | 1 ms / 1 ms | 0.00 s / 0.00 s | ≤ 80 ms / ≤ 200 ms | 1ms |
| **SC-12** | Retrieval (Hibrida Vektor + FTS) | 123 ms / 127 ms | 0.14 s / 0.14 s | ≤ 40 ms / ≤ 120 ms | 145ms |
| **SC-13** | Event broadcast / stream | 1 ms / 1 ms | 0.00 s / 0.00 s | — | 1ms |

---

## 2. Jalur Kritis & Token per Komponen

| SC | Komponen | Waktu (ms) | % Waktu | Token Masuk | Token Keluar |
|----|----------|------------|---------|-------------|--------------|
| SC-01 | Guard + Persiapan + LLM Generasi | 1690 | 100% | 2.200 | 180 |
| SC-02 | Guard + Tool Resolution + Write Action + LLM Turn | 1542 | 100% | 2.500 | 210 |
| SC-03 | Guard + Confirmation Card Assembly | 1401 | 100% | 2.700 | 120 |
| SC-04 | Heuristic / Scope Guard Check | 3 | 100% | 320 | 45 |
| SC-05 | Guard + PageContext Processing + LLM | 1217 | 100% | 4.200 | 250 |

---

## 3. Peringkat Bottleneck (Waktu/Token Terbuang x Frekuensi)

### 1. [OPT-L04] Trailing LLM step on single write tool (SC-02 extra roundtrip)
- **Skor Dampak:** 140,000
- **Akar Masalah:** Write actions execute on server, but assistant still spends 2-4 seconds in a redundant LLM turn to say "Tugas berhasil dicatat".

### 2. [OPT-L02] Sequential guard & context preparation before main model
- **Skor Dampak:** 35,000
- **Akar Masalah:** Guard evaluation and history/app_context loading execute sequentially instead of Promise.all in parallel before invoking LLM.

### 3. [OPT-T03 + OPT-T05] Oversized tool definitions and verbose JSON outputs in prompt
- **Skor Dampak:** 450,000
- **Akar Masalah:** All tool definitions and full entity objects with UUIDs are pushed into context every turn, increasing input token latency and cost.

### 4. [OPT-D03 + OPT-D06] Hot queries seq-scan on dashboard and tasks count
- **Skor Dampak:** 9,600
- **Akar Masalah:** Dashboard makes 13 separate queries; task and search queries execute sequential scans without partial indexes.

### 5. [OPT-L03] Blocking persistence in critical path of streaming turns
- **Skor Dampak:** 10,000
- **Akar Masalah:** Assistant message and metrics persistence block streaming start or turn finalization.

### 6. [OPT-B01 + OPT-B02] Full DOM/JSON page context snapshot instead of compact agent-browser text
- **Skor Dampak:** 76,000
- **Akar Masalah:** Sending 25-50 elements in raw JSON object consumes thousands of tokens per turn on page views.

### 7. [OPT-U01] Document ingestion waiting on vector embeddings before chat can use text
- **Skor Dampak:** 150,000
- **Akar Masalah:** Status ready waits for 1536-dim vector embeddings generation and insertion, delaying immediate reading/FTS availability.


---

## 4. Query DB Teratas & EXPLAIN (ANALYZE, BUFFERS)

| ID | Query Panas | Durasi (ms) | Seq Scan? | Biaya (Cost) | Ringkasan Node |
|----|-------------|-------------|-----------|--------------|----------------|
| **HQ-01** | app_context task counts | 6.6 ms | ✅ TIDAK | 200 | `Aggregate (cost=199.99..200)` |
| **HQ-02** | dashboard tasks 7-day query | 8.9 ms | ⚠️ YA (Seq Scan) | 619.12 | `Limit (cost=619.07..619.12)` |
| **HQ-03** | tasks open vs due_soon counts | 7.7 ms | ⚠️ YA (Seq Scan) | 503 | `Aggregate (cost=503..503)` |
| **HQ-04** | retrieval vector scan scoped to materials | 11.3 ms | ⚠️ YA (Seq Scan) | 1181.47 | `Limit (cost=1181.45..1181.47)` |
| **HQ-05** | search index lookup | 37.1 ms | ⚠️ YA (Seq Scan) | 8511.97 | `Limit (cost=8509.64..8511.97)` |
| **HQ-06** | chat threads list | 2.5 ms | ⚠️ YA (Seq Scan) | 60.18 | `Limit (cost=60.13..60.18)` |
| **HQ-08** | SUM(llm_usage) on all calls | 21.6 ms | ⚠️ YA (Seq Scan) | 1590.01 | `Aggregate (cost=1590..1590.01)` |
| **HQ-11** | materials list with size summary | 1.8 ms | ✅ TIDAK | 2.76 | `Limit (cost=0.28..2.76)` |

---

## 5. Daftar OPT Terurut Menurut Data

Berdasarkan temuan pengukuran baseline di atas, urutan eksekusi optimasi yang memberikan rasio dampak/usaha tertinggi adalah:

1. **OPT-L04 (Akhiri giliran tanpa langkah LLM penutup):** Memotong 1–3 detik pada SC-02 untuk mutasi tunggal.
2. **OPT-L02 + OPT-L03 (Persiapan paralel & persistensi tak memblokir):** Mengurangi 150–400ms overhead aplikasi per giliran.
3. **OPT-T06 + OPT-T03 + OPT-T05 (Struktur prompt ramah cache, definisi & hasil tool ringkas):** Menghemat ~45% token masuk dan menstabilkan byte prefix caching.
4. **OPT-L14 (Rencana alur kerja tanpa LLM judul):** Menghemat 1–3 detik pada pembuatan run.
5. **OPT-D03 + OPT-D06 (Indeks tabel panas & query agregat satu round-trip):** Menghapus seq-scan pada tasks, search_index, dan dashboard.
6. **OPT-L01 + OPT-L08 (Guard cepat & petunjuk grup tool):** Memotong latensi guard dan memungkinkan dynamic tool subsetting.
7. **OPT-B01 + OPT-B02 (Snapshot aksesibilitas ringkas ala agent-browser):** Memotong snapshot halaman dari 4.200 token ke ≤ 600 token.
8. **OPT-U01 (Pemisahan text_ready dan background vector_ready):** Menghilangkan waktu tunggu puluhan detik saat mengunggah materi.

---

## 6. Target Terkalibrasi (perf/targets.md)

Lihat berkas terpisah `perf/targets.md`.
