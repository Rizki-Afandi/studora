# Audit Anti-Slop & Kualitas: Dasbor & Pustaka Materi

## 1. Dasbor (`/dasbor`, `/dashboard`)
- **Pola**: Bento waktu asimetris (P-01, P-02, P-04).
- **Komponen Visual**:
  - `DeadlineHorizon`: Garis waktu 14 hari dengan sapuan stabilo 600ms sekali per sesi.
  - `WeeklyProgressChart`: Grafik batang recharts jam belajar dengan garis referensi batas harian.
  - `TargetRing`: Cincin progres rasio target belajar selesai.
  - `ConsistencyHeatmap`: Grid 12 minggu tanpa warna merah menghukum.
- **Data Backend**: 100% data riil dari `GET /api/v1/dashboard`. 0 data dummy.
- **Kontrak AI**: `data-ai-entity="dashboard"` dan penanda entitas tugas/materi.
- **Audit Anti-Slop (AS-01 s.d. AS-30)**:
  - AS-01: Tidak ada gradien ungu/indigo AI.
  - AS-11: Tidak ada emoji pada JSX UI.
  - AS-20: Sapaan formal dengan sapaan "Anda".
  - Status: **LULUS (0 Pelanggaran)**.

## 2. Pustaka Materi (`/pustaka`, `/materials`, `/pustaka/[id]`)
- **Pola**: Split view master-detail (P-10) & Staged upload bar (P-20).
- **Validasi & Unggah**: Validasi tipe berkas klien (PDF, DOCX, MD ≤ 50MB) + penanganan status embedding non-blocking.
- **Data Backend**: `GET /api/v1/materials`, `POST /api/v1/materials/uploads`, `DELETE /api/v1/materials/[id]`.
- **Kontrak AI**:
  - `data-ai-entity="material"` + `data-ai-id={m.id}` pada setiap baris.
  - Tombol hapus materi bertanda `data-ai-risk="destructive"`.
- **Audit Anti-Slop**: **LULUS (0 Pelanggaran)**.
