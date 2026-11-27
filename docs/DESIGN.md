# DESIGN.md — AI Study Partner

## 1. Sumber Kebenaran Desain (Source of Truth)
Konsep desain berakar pada metafora **"Kertas & Stabilo"** (§4 `docs/frontend-spec.md`):
- Berperilaku seperti buku catatan kuliah yang rapi.
- Asisten AI menulis catatan pinggir (*margin note*) dengan tinta tosca.
- Rekomendasi/usulan yang belum disetujui bergaris putus-putus.
- Berkas token: `src/ui/tokens/tokens.css` dan `@import "tailwindcss";`.

## 2. Token Desain Terpadu

### 2.1 Palet Warna Mode Terang
- `--kertas: #F4F6F2` (Latar belakang kanvas utama, putih kehijauan tipis)
- `--halaman: #FFFFFF` (Permukaan kartu, panel, dan modal)
- `--tinta: #16213B` (Warna teks utama, kontras tinggi ≈ 15:1)
- `--tinta-redup: #4B5568` (Warna teks sekunder / muted ≈ 6,9:1)
- `--biru-tinta: #27418F` (Aksi utama / tombol primer)
- `--garis: #D5DAD2` (Garis pemisah halus)
- `--stabilo-kuning: #FFE14D` (Perhatian segera, tenggat ≤ 48 jam)
- `--stabilo-jambu: #FF9EB7` (Kritis / melewati batas / alur gagal)
- `--stabilo-hijau: #8BE3B0` (Selesai / siap / sukses)
- `--tosca: #0B7A70` (Suara, catatan pinggir, dan lencana Asisten AI)
- `--tosca-terang: #0F9D8F` (Elemen grafis / sorotan Asisten AI)
- `--bahaya: #B3261E` (Teks/ikon error kritis)

### 2.2 Palet Warna Mode Gelap (Tinta Biru Dalam)
- `--kertas: #0F1730` (Kanvas biru tinta pekat, bukan hitam OLED)
- `--halaman: #162042` (Permukaan panel)
- `--tinta: #E9EDF7` (Teks utama terang)
- `--tinta-redup: #A8B1C7` (Teks sekunder)
- `--biru-tinta: #8FA8FF` (Aksi utama mode gelap)
- `--garis: #2A3659` (Garis pemisah kontras lembut)
- Stabilo diredam: `--stabilo-kuning: #E6C93F`, `--stabilo-jambu: #E58AA3`, `--stabilo-hijau: #5CC38A`
- `--tosca: #3CC6B6` (Aksen asisten mode gelap)

### 2.3 Bentuk & Radius
- `--r-data: 2px` (Baris tabel, sel data, bilah progres)
- `--r-kontrol: 8px` (Tombol, input field, chip filter)
- `--r-panel: 14px` (Kartu, panel, sheet, modal dialog)
- `--r-pil: 999px` (Badge status lonjong)
- **Bayangan**: Kartu datar tanpa bayangan; bayangan `0 8px 24px rgba(22,33,59,.12)` hanya digunakan untuk lapisan melayang (popover, modal dialog, floating panel).

### 2.4 Tipografi
- **UI & Judul**: `Plus Jakarta Sans` (skala: 12 / 14 / 16 / 18 / 22 / 28 / 36 px)
- **Bacaan Panjang**: `Literata` (serif akademik nyaman untuk ringkasan dokumen dan catatan)
- **Kode & Angka Tabular**: `JetBrains Mono` (blok kode, jam belajar, skor persentase, tanggal)

## 3. Komponen Inti & Makna Fungsional
1. **`DraftFrame`**:
   - Tampilan: Garis putus-putus 1,5px berbingkai `--tinta-redup`.
   - Makna: **Rekomendasi / usulan AI yang belum disetujui mahasiswa**.
   - Aturan: Wajib memuat penanda teks "Usulan" atau "Draf". Setelah disetujui, beralih menjadi garis solid.
2. **`Highlight` (Stabilo)**:
   - Tampilan: Latar warna stabilo kuning/jambu/hijau dengan teks tinta gelap (`--tinta`).
   - Makna: Penanda perhatian.
   - Aturan: **Tidak boleh berdiri sendiri hanya berupa warna**; wajib memuat label/teks (misal: "Segera", "Terlambat", "Selesai").
3. **`MarginNote`**:
   - Tampilan: Catatan di kolom pinggir (gutter) dengan garis batas aksen tosca.
   - Makna: Komentar, wawasan, atau saran belajar dari Asisten AI.

## 4. Penugasan Pola per Layar (Anti-Monoton)
- **Masuk / Daftar**: Dua kolom (kiri halaman buku berpetak, kanan form).
- **Onboarding**: Satu pertanyaan per layar, pilihan sebagai chip stabilo yang menyapu saat dipilih.
- **Dasbor**: Pola P-01 (Garis waktu Hari Ini) + P-02 (Rak Lanjutkan) + P-04 (Cakrawala tenggat 14 hari) + Cincin Target & Heatmap 12 minggu.
- **Pustaka Materi**: Pola P-11 (Tabel padat dengan switch kepadatan) + P-20 (Progress unggah bertahap).
- **Ruang Kerja AI**: Pola P-13 (Plan stepper garis putus-putus) + SSE log run.
- **Hasil & Catatan**: Pola P-14 (Mode baca serif Literata, kolom ≤ 68ch) + P-12 (Antrean tinjauan kualitas).
- **Perencana Belajar**: Pola P-09 (Grid minggu 7 hari × jam dengan drag-and-drop dnd-kit) + garis batas harian.
- **Tugas & Tenggat**: Pola P-19 (Tambah cepat bahasa alami) + kelompok urgensi + animasi coretan tinta.
- **Kuis & Latihan**: Pola P-15 (Kartu satu soal) + Dot-matrix hasil akhir.
- **Agen AI**: Katalog peran 6 agen + diagram alir serah-terima tugas.
- **Riwayat**: Pola P-10 (Split view daftar & detail).
- **Pengaturan**: Kontrol vertikal, dengan penanda gembok khusus untuk kontrol terlindung (`protected`).

## 5. Pengecualian terhadap Aturan Anti-Slop
- Tidak ada pengecualian untuk aturan keras AS-01 (tanpa gradien ungu AI), AS-02 (tanpa glow neon), AS-04 (tanpa border samping berwarna), AS-11 (tanpa emoji di UI), dan AS-18 (tanpa dummy data di produksi).

## 6. Riwayat Perubahan
- 22 November 2026: Inisialisasi awal sistem desain Kertas & Stabilo untuk Fase F0.
