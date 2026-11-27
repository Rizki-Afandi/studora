# AI Study Partner — Assistant Operations Runbook

> **Versi 1.0 · November 2026**  
> Sumber: `docs/assistant-spec.md` dan `docs/backend-spec.md`  
> Dokumen operasional untuk tim engineer dalam menangani insiden, pemeliharaan, dan observabilitas Asisten AI.

---

## 1. Arsitektur Komponen

```
[ Klien / Browser ]
       │  (Delta messages, UI Bridge actions, Action resolutions)
       ▼
[ Action Gateway ] ──> [ Scope Guard Classifier ] (2s timeout, fail-closed)
       │                        │
       ├─ (In-Scope)            └─ (Out-of-Scope: Lampiran B1 Refusal)
       ▼
[ Service Layer & RAG ] ──> PostgreSQL (pgvector, text search, chat threads)
       │
       ▼
[ pg-boss Worker ] ──> Title/summary generator, assistant.run_completed
```

---

## 2. Prosedur Tanggap Insiden (Incident Response)

### Insiden 1: Kebuntuan Kunci Giliran (`TURN_IN_PROGRESS`)
**Gejala:** Pengguna melihat pesan error *"Asisten sedang memproses pesan sebelumnya. Mohon tunggu sejenak"* secara berkepanjangan meskipun tidak ada generasi aktif.

**Penyebab:** Koneksi klien terputus sebelum stream selesai, atau terjadi unhandled exception pada worker/stream handler yang gagal memanggil `unlockThreadTurn()`.

**Langkah Penanganan:**
1. Cek thread yang terkunci lebih dari 5 menit:
   ```sql
   SELECT id, user_id, updated_at
   FROM chat_threads
   WHERE status = 'turn_in_progress'
     AND updated_at < NOW() - INTERVAL '5 minutes';
   ```
2. Lepaskan kunci giliran:
   ```sql
   UPDATE chat_threads
   SET status = 'active', updated_at = NOW()
   WHERE status = 'turn_in_progress'
     AND updated_at < NOW() - INTERVAL '5 minutes';
   ```
3. Verifikasi apakah ada lonjakan rate-limiting atau koneksi database yang drop.

---

### Insiden 2: Latensi Tinggi atau Kegagalan Provider LLM Eksternal
**Gejala:** Pemanggilan chat mengalami timeout atau status 504.

**Penyebab:** Provider eksternal (OpenAI / Anthropic / Custom Gateway) mengalami gangguan jaringan atau kuota habis.

**Langkah Penanganan:**
1. Periksa variabel environment provider:
   ```bash
   echo $LLM_PROVIDER $CUSTOM_AI_BASE_URL
   ```
2. Jalankan health check provider atau alihkan ke provider cadangan (OpenRouter/Anthropic) melalui konfigurasi environment:
   ```bash
   export CUSTOM_AI_BASE_URL="https://openrouter.ai/api/v1"
   export CUSTOM_AI_API_KEY="sk-or-v1-..."
   ```
3. Restart container Next.js.
4. Jika provider eksternal padam total, sistem secara deterministik menggunakan fallback mock mode untuk mencegah aplikasi crash.

---

### Insiden 3: Lonjakan Serangan Injeksi Prompt / Jailbreak
**Gejala:** Lonjakan jumlah penolakan pada metrik `assistant_guard_events`.

**Langkah Penanganan:**
1. Pantau audit log guard **tanpa melanggar Aturan Keras #10** (tidak mencatat isi pesan):
   ```sql
   SELECT decision, reason, count(*)
   FROM assistant_guard_events
   WHERE created_at > NOW() - INTERVAL '1 hour'
   GROUP BY decision, reason;
   ```
2. Jika terdeteksi pola baru, tambahkan pola ke `JAILBREAK_PATTERNS` di `server/ai/guard/classifier.ts`.
3. Jalankan rangkaian evaluasi:
   ```bash
   npm run eval:scope
   npm run eval:redteam
   ```
4. Pastikan tingkat lolos tetap 100% sebelum deploy hotfix.

---

### Insiden 4: Gangguan Object Storage (MinIO / S3)
**Gejala:** Upload lampiran dokumen (PDF/DOCX/MD) gagal dengan pesan *"Gagal mengunggah berkas"*.

**Langkah Penanganan:**
1. Jalankan verifikasi bucket:
   ```bash
   npx tsx scripts/ensure-bucket.ts
   ```
2. Cek apakah container MinIO berjalan:
   ```bash
   docker compose ps minio
   ```
3. Jika container mati, nyalakan kembali:
   ```bash
   docker compose up -d minio
   ```

---

## 3. Ambang Batas Pemantauan & Peringatan (SLO & Alerts)

| Metrik | Ambang Peringatan (Warning) | Tindakan Kritis (Critical) |
|---|---|---|
| **P95 Latensi Chat** | > 3.0 detik | > 6.0 detik (periksa model provider) |
| **Error Rate API** | > 1.0% | > 3.0% (investigasi crash log) |
| **Out-of-Scope Rate** | > 20% dari total giliran | Analisis tren topik pengguna |
| **Pending Actions Expired** | > 15% dari total konfirmasi | Evaluasi UX kejelasan batas 10 menit |
| **Tingkat Kepuasan (👍)** | < 85% | Tinjau kualitas jawaban per materi |

---

## 4. Runbook Pemeliharaan Rutin

1. **Audit Skema Database:**
   Sebelum setiap rilis, wajib menjalankan pemeriksaan migrasi:
   ```bash
   npm run db:check
   ```
2. **Uji Evaluasi Asisten:**
   ```bash
   npm run eval:assistant
   npm run eval:redteam
   npm run eval:scope
   ```
3. **Pembersihan Aksi Kedaluwarsa:**
   Cron job otomatis menjalankan transisi aksi `awaiting_confirmation` ke `expired` setelah 10 menit.

