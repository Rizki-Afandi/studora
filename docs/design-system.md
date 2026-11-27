# Design System — AI Study Partner

> Dihasilkan berdasarkan sintesis S3 (UI UX Pro Max) dan selaras dengan arah desain "Kertas & Stabilo" (`frontend-spec.md` §4).

## 1. Domain & Karakteristik Produk
- **Kategori**: Aplikasi Manajemen Belajar Mahasiswa Cerdas (*AI-Native Study Partner & Academic LMS*).
- **Nuansa Visual**: Meja belajar akademik modern, tertib, tenang, dan membumi.
- **Prinsip Utama**:
  1. *Human-in-the-loop*: Rekomendasi AI berstatus draf bergaris putus-putus sampai disetujui.
  2. *Anti-Slop*: Menolak template generik SaaS (tanpa gradien ungu/pink AI, tanpa glow neon).
  3. *Action-Oriented*: Menjawab tugas hari ini terlebih dahulu.

## 2. Gaya Desain & Palet Warna
- **Gaya**: *Soft Editorial & Bento Asimetris*.
- **Palet Mode Terang**:
  - Kanvas Utama: `--kertas: #F4F6F2` (putih kehijauan tipis seperti kertas tulis)
  - Permukaan Panel: `--halaman: #FFFFFF`
  - Tinta Teks: `--tinta: #16213B` (kontras 15:1)
  - Tinta Redup: `--tinta-redup: #4B5568`
  - Aksi Primer: `--biru-tinta: #27418F` (kontras 8,6:1)
  - Garis Pemisah: `--garis: #D5DAD2`
  - Stabilo Kuning (Perhatian / Tenggat Segera): `--stabilo-kuning: #FFE14D`
  - Stabilo Jambu (Kritis / Terlambat / Gagal): `--stabilo-jambu: #FF9EB7`
  - Stabilo Hijau (Selesai / Sukses): `--stabilo-hijau: #8BE3B0`
  - Suara Asisten AI: `--tosca: #0B7A70`, `--tosca-terang: #0F9D8F`
  - Bahaya: `--bahaya: #B3261E`
- **Palet Mode Gelap**:
  - Menggunakan kanvas tinta biru malam pekat (`--kertas: #0F1730`, `--halaman: #162042`), bukan hitam OLED murni, untuk menjaga nuansa membaca buku catatan.

## 3. Tipografi
- **UI, Navigasi, & Kontrol**: `Plus Jakarta Sans` (Sans-serif humanis buatan Indonesia, terstruktur dan ramah).
- **Membaca Panjang (Catatan, Rangkuman Dokumen, Pembahasan)**: `Literata` (Serif elegan untuk kenyamanan membaca berlama-lama).
- **Kode & Data Numerik Tabular**: `JetBrains Mono` (Angka jam, skor kuis, tanggal).
- **Skala Ukuran**: 12px, 14px, 16px, 18px, 22px, 28px, 36px.

## 4. Visualisasi Data Terpilih (Sesuai Karakter Belajar)
1. **`DeadlineHorizon`**: Strip horizontal 14 hari dengan penanda tenggat dan stabilo kuning.
2. **`TargetRing`**: Cincin progres target belajar mingguan (rasio selesai terhadap terencana).
3. **`ConsistencyHeatmap`**: Kotak konsistensi 12 minggu (menit belajar harian tanpa warna merah menghukum).
4. **`WeeklyBarChart`**: Jam belajar harian dengan garis batas maksimal harian yang jelas.
5. **`DotMatrix`**: Indikator jawaban benar/salah pada lembar evaluasi kuis.
6. **`Sparkline`**: Tren nilai atau aktivitas per mata kuliah.
7. **`LoadBar`**: Papan beban jam belajar harian vs batas kapasitas.

## 5. Pedoman Komponen Domain
- **`DraftFrame`**: Frame garis putus-putus 1,5px dengan label teks "Usulan" / "Draf".
- **`Highlight`**: Latar stabilo dengan teks tinta gelap pekat dan label eksplisit.
- **`MarginNote`**: Catatan asisten AI di kolom tepi bergaris tosca.

## 6. Daftar Anti-Pola Khusus Edukasi
- Dilarang memberikan warna merah agresif pada hari kosong yang menimbulkan rasa bersalah berlebihan (*academic guilt*).
- Dilarang menggunakan gamifikasi lebay (pop-up confetti berlebihan yang mengganggu konsentrasi belajar).
- Dilarang membuat AI mengambil keputusan destruktif tanpa konfirmasi pengguna.
