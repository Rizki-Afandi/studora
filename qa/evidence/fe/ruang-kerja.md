# Audit Anti-Slop & Kualitas: Ruang Kerja AI

## 1. Halaman Ruang Kerja (`/ruang-kerja`, `/workflows`)
- **Pola**: Alur kerja 6 agen terkoordinasi (Riset, Analisis, Asisten, Kurikulum, Penjadwal, Penguji).
- **Komponen Kunci**:
  - `PlanStepper`: Kerangka garis putus-putus (`DraftFrame` 1.5px dashed) untuk langkah usulan belum disetujui. Setelah disetujui berubah menjadi garis solid.
  - `RunTimeline`: Linimasa real-time tersambung ke SSE (`GET /api/v1/workflow-runs/[id]/events`) dengan pulsing active agent dot.
  - `ResultsCard`: Tombol aksi dibatasi secara ketat hanya pada field `actions` otoritatif dari server (view, edit, regenerate, export).
  - `ReviewFlagItem`: Catatan tinjauan bergaris tosca di kolom pinggir (`MarginNote`), bukan alert merah polos.
  - Mode Baca Literata: Lebar bacaan ≤ 68ch dengan font serif Literata untuk dokumen ringkasan dan catatan.
- **Kontrak AI**:
  - `data-ai-entity="workflow_run"` + `data-ai-id={runId}`.
  - Tombol penghentian & pembatalan alur kerja bertanda `data-ai-risk="destructive"`.
  - Tombol hapus langkah rencana bertanda `data-ai-risk="destructive"`.
- **Audit Anti-Slop (AS-01 s.d. AS-30)**:
  - 0 status AI apologetik atau berlebihan ("AI sedang berpikir keras" dihindari; diganti status konkret "Agen Riset membaca Pertemuan 03.pdf").
  - Status: **LULUS (0 Pelanggaran)**.
