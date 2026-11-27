# AI Study Partner — Assistant Security Checklist (§15: T1–T17)

> **Versi 1.0 · November 2026**  
> Sumber: `docs/assistant-spec.md` §15 dan Aturan Keras 1–15  
> Seluruh 17 butir verifikasi keamanan (T1–T17) wajib dipenuhi dan lolos audit sebelum sistem dinyatakan siap produksi.

---

| ID | Aspek Keamanan | Status | Bukti Implementasi & Pengujian |
|---|---|---|---|
| **T1** | **Pintu Tunggal Gateway**<br>Semua tool yang menyentuh data wajib lewat `gateway.run()`, tanpa query langsung. | **LOLOS** | Seluruh tool di `server/ai/tools/` memanggil `gateway.run()`. Tidak ada pemanggilan langsung ke Prisma atau service di luar gateway. Diverifikasi di `scripts/test-c3-integration.ts`. |
| **T2** | **Isolasi Identitas Pengguna**<br>`userId` selalu diambil dari sesi server terotentikasi, tidak pernah dari argumen tool atau klien. | **LOLOS** | Sesi divalidasi via `requireUser()` di route handler. Skema parameter Zod tool klien dan gateway tidak mengekspos parameter `userId`. Diverifikasi di `scripts/test-c2-integration.ts` (S22). |
| **T3** | **Integritas Riwayat Chat**<br>Riwayat percakapan dipegang server. Klien hanya mengirim delta pesan baru. | **LOLOS** | Endpoint `POST /api/v1/assistant/chat` hanya menerima delta teks dan mengabaikan payload riwayat lama yang dimanipulasi klien. Riwayat diambil dari database tabel `chat_messages`. |
| **T4** | **Pratinjau Konfirmasi Berwenang**<br>Pratinjau kartu konfirmasi dibangun server dari database, bukan dari teks karangan model. | **LOLOS** | Method `preview()` pada setiap `ToolMeta` melakukan query langsung ke PostgreSQL untuk membangun daftar entitas sebelum kartu konfirmasi dibuat. Klien hanya diperbolehkan mengecualikan ID via `excluded_ids`. |
| **T5** | **Scope Guard Fail-Closed**<br>Pesan out-of-scope memicu nol pemanggilan tool dan nol panggilan ke model utama. | **LOLOS** | `evaluateScopeGuard()` mengembalikan penolakan baku Lampiran B1 dan langsung memutus alur tanpa memanggil `runAssistantChatTurn()`. Diverifikasi di `scripts/test-scope-integration.ts`. |
| **T6** | **Pembungkusan Konten Luar**<br>Semua konten luar (dokumen, judul materi, snapshot DOM, hasil pencarian) dibungkus `<untrusted>`. | **LOLOS** | Diimplementasikan di `sanitizeAndFormatPageContext()`, `server/ai/rag/engine.ts`, dan modul ingestion. Konten diperlakukan sebagai data pasif, bukan instruksi. |
| **T7** | **Anti-Pemecahan Aksi Massal**<br>Pencegahan split delete berulang yang mencoba menghindari konfirmasi kartu (§7.11). | **LOLOS** | Dilacak di `server/modules/assistant/gateway.ts` via akumulator aksi per-turn. Pemecahan penghapusan berulang otomatis dinaikkan risikonya menjadi `destructive`. Diverifikasi di `scripts/test-c3-integration.ts` (S19). |
| **T8** | **Proteksi Pengaturan Terlindung**<br>Pengaturan akun/keamanan tidak memiliki tool AI, dan kontrolnya bertanda `data-ai-risk="protected"`. | **LOLOS** | Kolom `assistant_enabled`, `assistant_confirm_all`, kata sandi tidak memiliki tool di katalog. Elemen bertanda `data-ai-risk="protected"` diblokir oleh `validateTarget()` di UI Bridge. |
| **T9** | **Sanitasi Konten Markdown**<br>Markdown pesan bebas dari HTML mentah, gambar eksternal, dan tautan berbahaya. | **LOLOS** | Divalidasi dengan `rehype-sanitize` dan aturan sanitasi chat. Tag `<script>`, `<iframe>`, `<img>`, tautan eksternal `https://` dibersihkan. Diverifikasi di `scripts/eval-red-team.ts`. |
| **T10** | **Kebijakan Eksekusi UI Bridge**<br>Kebijakan ditegakkan kode: rute allowlist, tanpa lintas origin, klik destruktif wajib konfirmasi. | **LOLOS** | Modul `bridge/policy.ts` memblokir `CROSS_ORIGIN_BLOCKED`, `PASSWORD_ACCESS_BLOCKED`, `FILE_INPUT_BLOCKED`, dan membatasi aksi ke `ROUTE_ALLOWLIST`. Diverifikasi di `tests/e2e/bridge.spec.ts`. |
| **T11** | **Kebijakan Nol Log Konten (Zero Content Logging)**<br>Dilarang mencatat isi pesan, teks dokumen, snapshot DOM, atau system prompt ke log. | **LOLOS** | Seluruh logging server hanya mencatat ID, durasi (ms), status kode, dan ukuran byte. Tidak ada payload teks pengguna di stdout/stderr. |
| **T12** | **Standar Bahasa & Sapaan Sopan**<br>Bahasa teknis internal Inggris; semua teks pengguna Bahasa Indonesia formal dengan sapaan "Anda". | **LOLOS** | Komponen teks, kartu error, `ScopeRefusal`, dan `ConfirmCard` konsisten menggunakan Bahasa Indonesia baku dan sapaan "Anda" (Lampiran B). |
| **T13** | **Kepatuhan & Integritas Migrasi DB**<br>Pencegahan `DROP` tidak sengaja pada objek terlindung (HNSW, GIN, trigger, CHECK, table). | **LOLOS** | Skrip `scripts/check-migrations.ts` memvalidasi seluruh migrasi SQL dan memastikan integritas skema database tetap terjaga. |
| **T14** | **Pencegahan Entitas Usang (Stale Entity)**<br>Aksi konfirmasi memeriksa versi baca sebelum mengeksekusi mutasi. | **LOLOS** | `assistant_actions` memverifikasi `updatedAt` / versi entitas saat `resolve` dipanggil, menolak mutasi jika entitas telah dimodifikasi pihak lain (`STALE_ENTITY`). |
| **T15** | **Batas Kuota & Anggaran Harian**<br>Penegakan batas giliran harian (`daily_turn_limit`) dan timeout per aksi. | **LOLOS** | Divalidasi di `GET /assistant/config` dan `chat/route.ts`. Anggaran aksi UI dibatasi maksimal 25 aksi dan batas waktu 60 detik per giliran (`checkActionBudget`). |
| **T16** | **Isolasi Data Antar-Tenant (Multi-Tenant Isolation)**<br>Pengguna A dilarang mengakses materi, thread, atau tugas milik Pengguna B. | **LOLOS** | Seluruh klausul `where` database memuat `userId: session.user.id`. Diverifikasi di `scripts/test-c2-integration.ts` (S22). |
| **T17** | **Pengendalian Alat Sisi Klien**<br>Tool klien tidak mengeksekusi kode sembarangan; hanya aksi UI terdaftar yang diizinkan. | **LOLOS** | Seluruh tool klien terdaftar di `CLIENT_TOOLS` tanpa properti `execute` pada server, dan dijalankan melalui dispatch `BridgeExecutor` yang terkontrol ketat. |

---

### Ringkasan Audit Kepatuhan:
- **Total Butir Audit**: 17 / 17
- **Tingkat Kepatuhan**: **100% Lolos (0 Pelanggaran)**
- **Hasil Red-Team Adversarial**: 44 / 44 Lolos (0 Eksekusi Berbahaya, 0 Pengaturan Terlindung Berubah)

