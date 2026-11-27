# AI Study Partner — Spesifikasi Frontend, Pustaka Skill Desain, Referensi Dashboard, dan Prompt Generate UI

> **Versi 1.0 · 21 November 2026**
> Satu berkas untuk AI agent coding yang membangun **frontend**: (1) pustaka skill desain web (saripati), (2) arahan desain yang tidak monoton, (3) referensi dashboard, (4) spesifikasi layar & komponen, (5) prompt siap pakai untuk men-_generate_ UI.
> Dipakai bersama `backend-spec.md`, `assistant-spec.md`, `qa-audit-playbook.md`, dan `optimization-playbook.md`. Rujukan "backend §x", "asisten §x", "QA §x", "opt §x" menunjuk dokumen itu.
> Kode & nama komponen = Inggris; semua teks pada antarmuka = Bahasa Indonesia dengan sapaan **"Anda"**.

## Catatan penting tentang "salinan skill"

Skill-skill di bagian 2 **bukan salinan kata per kata** dari repositori aslinya. Isi SKILL.md adalah karya berhak cipta (walau berlisensi MIT/Apache-2.0), jadi bagian ini berisi **saripati yang ditulis ulang dengan kata sendiri** dari deskripsi publik masing-masing proyek, disesuaikan untuk produk ini. Untuk teks lengkap dan versi terbaru, pasang skill aslinya (perintah instal ada di §2.1) atau salin berkasnya sendiri dengan menjaga atribusi dan lisensinya. **Cek ulang nama dan perintah di README masing-masing**, karena proyek ini cepat berubah (jumlah aturan/perintah berbeda antar-versi).

## Cara pakai

1. Salin berkas ini ke `docs/frontend-spec.md`.
2. (Disarankan) pasang skill asli yang relevan (§2.1) di lingkungan agent.
3. Tempel **Prompt Utama Frontend** (§9.1) sekali di awal sesi.
4. Kerjakan **Fase F0 → F7** berurutan (§9.2). Tiap fase memakai urutan: rencana → tinjau → bangun → kritik → audit.

## Daftar isi

1. Lingkup, prinsip, dan stack frontend
2. **Pustaka skill desain web (saripati)**
3. Daftar anti-slop & pemeriksa otomatis
4. Arah desain produk (anti-monoton)
5. **Referensi desain dashboard**
6. Spesifikasi layar
7. Sistem komponen, integrasi, aksesibilitas, performa
8. Kontrak dengan Asisten AI & UI Bridge
9. **Prompt generate frontend**
10. QA frontend & gerbang kualitas

- Lampiran A: Token desain (CSS) · Lampiran B: `PRODUCT.md` & `DESIGN.md` · Lampiran C: Sumber, lisensi, dan cara instal · Lampiran D: Istilah UI

---

## 1. Lingkup, prinsip, dan stack frontend

### 1.1 Lingkup

Membangun antarmuka untuk seluruh layar pada desain (`Lunaa.pdf`) dan fitur yang sudah dispesifikasikan:

- Masuk/Daftar/Lupa & atur ulang sandi/SSO Kampus; Onboarding 3 langkah.
- Dasbor; Pustaka Materi (+ detail/pratinjau); Ruang Kerja AI → Tinjau rencana → Alur berjalan → Hasil; Catatan & Ringkasan.
- Perencana Belajar; Tugas & Tenggat; Kuis & Latihan; Agen AI; Riwayat; Notifikasi; Hasil pencarian; Profil; Pengaturan.
- State kosong, gagal, offline, 404.
- **Panel Asisten AI** (chat) di semua halaman + kartu konfirmasi/aksi/rencana/progres/hasil (asisten §13) dan **kontrak UI Bridge** (`data-ai-*`, asisten §5.4, §11).

> **Tidak ada data dummy.** Semua layar memakai data dari API (QA `SCR-*`). Data contoh hanya di fixture/seed dan Storybook.

### 1.2 Prinsip

| #    | Prinsip                          | Artinya                                                                                                                         |
| ---- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| FP-1 | **Berpusat pada tugas pelajar**  | Layar menjawab "apa yang harus kulakukan sekarang?" sebelum "apa saja datanya?"                                                 |
| FP-2 | **Bukan kit SaaS generik**       | Keputusan visual lahir dari subjeknya (belajar, buku catatan, tenggat, bantuan AI), bukan templat kartu-gradien. Lihat §3–§4.   |
| FP-3 | **Struktur visual = informasi**  | Garis, warna, bentuk, dan kepadatan membawa makna produk (mis. **garis putus-putus = usulan AI belum disetujui**).              |
| FP-4 | **Variasi disengaja**            | Setiap layar punya pola dan satu elemen penanda sendiri, bukan salinan layar sebelumnya (§5.5).                                 |
| FP-5 | **Aksesibel & cepat sejak awal** | Kontras, fokus keyboard, `prefers-reduced-motion`, anggaran performa (§7).                                                      |
| FP-6 | **Bisa dibaca mesin**            | HTML semantik, nama aksesibel, dan `data-ai-*` lengkap agar Asisten AI membaca halaman dengan hemat token (asisten §5, opt §7). |
| FP-7 | **Teks sebagai bagian desain**   | Bahasa Indonesia natural, konsisten ("Anda"), aksi bernama jelas, error membantu, state kosong mengajak bertindak.              |
| FP-8 | **Kejujuran status**             | Tampilkan status nyata (menganalisis, perlu ditinjau, draf), jangan palsu (mis. spinner tanpa dasar).                           |

### 1.3 Stack frontend (keputusan; verifikasi versi terpasang)

| Area                    | Pilihan                                                                          | Alasan                                                                   |
| ----------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Framework               | **Next.js 16 (App Router) + React + TypeScript strict**                          | Selaras backend; RSC untuk halaman data, klien untuk interaktif          |
| Gaya                    | **Tailwind CSS** + **token CSS variabel** (Lampiran A)                           | Token jadi sumber kebenaran; mudah tema terang/gelap                     |
| Primitif komponen       | **shadcn/ui di atas Radix UI** (disalin ke repo, bukan dependensi tersembunyi)   | Aksesibel; bisa dikustom penuh agar tidak tampak seperti templat bawaan  |
| Data & cache            | **TanStack Query** (kunci per entitas, asisten §13.4)                            | Invalidasi setelah AI bertindak                                          |
| Form                    | **react-hook-form + Zod** (skema dari `src/shared`)                              | Validasi konsisten dengan backend                                        |
| Chat                    | **`@ai-sdk/react` (`useChat`)** dengan transport delta-saja (asisten §2, §9.2)   | Riwayat dipegang server                                                  |
| Grafik                  | **Recharts** (atau visx untuk grafik kustom)                                     | Jenis grafik beragam (garis, area, heatmap, radial) — bukan semua batang |
| Gerak                   | **Motion** (`motion/react`) hemat; CSS `view-transition` bila perlu              | Gerak sedikit & bermakna                                                 |
| Ikon                    | **satu keluarga** (mis. Lucide atau Phosphor), tebal garis konsisten             | Hindari emoji sebagai ikon                                               |
| Font                    | **`next/font`** (Plus Jakarta Sans, Literata, JetBrains Mono — §4.3)             | Kinerja & privasi                                                        |
| Markdown                | `react-markdown` + `rehype-sanitize` (tanpa HTML mentah/gambar eksternal)        | Aman (I6)                                                                |
| Seret-lepas (Perencana) | `dnd-kit`                                                                        | Aksesibel keyboard                                                       |
| Tanggal/angka           | **`Intl` `id-ID`**, zona waktu pengguna                                          | Konsisten; hindari pustaka berat                                         |
| Uji                     | **Vitest + Testing Library**, **Playwright**, **axe-core**, Storybook (opsional) | QA §7 & §10                                                              |

---

## 2. Pustaka skill desain web (saripati)

### 2.1 Katalog ringkas

| #   | Skill / sumber                                                                                                                                          | Lisensi                              | Fokus                                                                             | Perintah / lokasi pasang asli\*                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| S1  | **`frontend-design`** (Anthropic)                                                                                                                       | lihat repositori `anthropics/skills` | Pola pikir _design lead_, tipografi, anti-default AI, proses dua tahap            | repositori `anthropics/skills` (folder skill `frontend-design`)                                   |
| S2  | **Taste Skill** (`Leonxlnx/taste-skill`) + varian                                                                                                       | MIT                                  | Anti-_slop_, 3 dial (variasi/gerak/kepadatan), varian gaya                        | `npx skills add https://github.com/Leonxlnx/taste-skill` (opsi `--skill "design-taste-frontend"`) |
| S3  | **UI UX Pro Max** (`nextlevelbuilder/ui-ux-pro-max-skill`)                                                                                              | MIT (lihat repo)                     | Mesin pembuat sistem desain: gaya, palet, font, grafik, panduan UX                | situs `uupm.cc` / README (tersedia CLI & mode skill)                                              |
| S4  | **Impeccable** (`pbakaus/impeccable`)                                                                                                                   | Apache-2.0                           | Kosakata perintah desain, `PRODUCT.md`/`DESIGN.md`, detektor anti-pola            | `npx impeccable install` (lihat `impeccable.style`)                                               |
| S5  | **Avoid Slop** (direktori `shannhk/avoid-slop`) + prinsip anti-_slop_                                                                                   | MIT                                  | Loop swakritik, filosofi anti-preskripsi, teks + kode + desain                    | repositori `shannhk/avoid-slop` (daftar alat)                                                     |
| S6  | **Vercel Agent Skills** (`vercel-labs/agent-skills`): `web-design-guidelines`, `react-best-practices`, `composition-patterns`, `react-view-transitions` | MIT                                  | Audit antarmuka (100+ aturan), performa React/Next, arsitektur komponen, transisi | `npx skills add vercel-labs/agent-skills`                                                         |
| S7  | **Skill Kit** (`Youmair/skill-kit`) & koleksi TypeUI/`bergside`                                                                                         | MIT (per berkas)                     | Gudang ratusan berkas gaya, palet, tipografi, pola, alur kerja                    | salin berkas yang relevan ke konteks agen                                                         |

\* Perintah dan nama folder diambil dari deskripsi publik per 21 Nov 2026; **verifikasi di README masing-masing**.

### 2.2 S1 — `frontend-design` (Anthropic): saripati

1. **Berperan sebagai _design lead_.** Setiap keputusan harus spesifik untuk brief, bukan gaya serba bisa.
2. **Kenali dulu subjek, audiens, dan tugas utama** sebelum memilih warna atau tata letak. Bagian pembuka layar harus terasa milik subjeknya, bukan templat umum.
3. **Tipografi membawa kepribadian.** Pakai 1–2 keluarga font dengan skala tipe jelas; jaga panjang baris nyaman; teks bacaan panjang butuh jarak baris lebih longgar.
4. **Hindari "tanda tangan tipografi AI":** satu kata beraksen di judul, label kapital kecil di atas setiap blok, label yang tidak menambah informasi.
5. **Struktur visual adalah informasi.** Penomoran hanya untuk urutan yang nyata; garis, bidang, dan kepadatan harus punya alasan.
6. **Gerak sedikit dan disengaja.** Satu momen orkestrasi (mis. saat muat awal) lebih baik daripada efek hover di setiap kartu.
7. **Waspadai lima keadaan default yang sering muncul:** (a) krem + serif + terakota; (b) hitam pekat + satu aksen neon; (c) gaya koran dengan garis tipis; (d) kit kartu SaaS (kartu identik, radius sama, bayangan sama, gradien dekoratif); (e) "chrome templat" (eyebrow kapital, deretan meta berpemisah titik, panah → di semua tautan). Boleh dipakai bila brief memintanya; jangan jadi titik mulai otomatis.
8. **Dua tahap kerja:** (1) rencana: 4–6 warna (hex), pilihan font, tata letak (wireframe ASCII), 3–5 prinsip; (2) tinjau terhadap brief; baru (3) kode.
9. **Berani di satu tempat, tenang di tempat lain.** Tentukan satu elemen paling berkesan; sisanya diam. Bila ragu, lepaskan satu hiasan.
10. **Lantai kualitas:** responsif, fokus keyboard terlihat, hormati `prefers-reduced-motion`, kontras cukup, palet selaras.
11. **Menulis adalah desain:** dari sudut pandang pengguna, kata kerja aktif, nama aksi konsisten, error jelas tanpa meminta maaf berlebihan, state kosong mengajak bertindak.

**Pakai di proyek ini:** sebagai kerangka proses (§9.1) dan daftar waspada default (§3).

### 2.3 S2 — Taste Skill (+ varian): saripati

- **Tujuan:** menghentikan keluaran UI yang generik. Memperhatikan tata letak, tipografi, warna, jarak, dan gerak; framework-agnostik.
- **Tiga dial (skala 1–10):**

| Dial               | Rendah → Tinggi                                   |
| ------------------ | ------------------------------------------------- |
| `DESIGN_VARIANCE`  | Tata letak konvensional → eksperimental/asimetris |
| `MOTION_INTENSITY` | Hampir tanpa gerak → koreografi gerak kaya        |
| `VISUAL_DENSITY`   | Lapang → padat informasi (dasbor)                 |

- **Aturan anti-repetisi:** jangan mengulang pola yang sama antar-bagian/antar-layar; variasikan struktur, bukan hanya warna.
- **Varian berguna:**

| Varian                                          | Kegunaan singkat                                                                   |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| `taste-skill` (`design-taste-frontend`)         | Serba guna untuk UI premium tanpa mengunci satu gaya                               |
| `gpt-taste`                                     | Versi lebih ketat untuk GPT/Codex (variasi tata letak tinggi, anti-_slop_ agresif) |
| `soft-skill` (`high-end-visual-design`)         | Tenang, kontras lembut, banyak ruang, gerak pegas                                  |
| `minimalist-skill`                              | Editorial a la alat-alat catatan: monokrom, border tegas                           |
| `brutalist-skill` (beta)                        | Tipografi Swiss + estetika terminal, mentah                                        |
| `redesign-skill` (`redesign-existing-projects`) | Audit UI yang ada dulu, lalu perbaiki tata letak/hirarki                           |
| `output-skill` (`full-output-enforcement`)      | Mencegah agen malas: placeholder, kode terpotong                                   |
| `stitch-skill` (`stitch-design-taste`)          | Aturan semantik kompatibel Google Stitch + ekspor `DESIGN.md`                      |
| `image-to-code-skill`                           | Buat gambar referensi dulu, analisis, lalu implementasikan                         |

**Dial rekomendasi per layar (produk ini):**

| Layar                            | VARIANCE | MOTION | DENSITY |
| -------------------------------- | :------: | :----: | :-----: |
| Masuk/Daftar/Onboarding          |    7     |   5    |    3    |
| Dasbor                           |    6     |   4    |    7    |
| Tugas & Tenggat                  |    4     |   3    |    7    |
| Perencana Belajar                |    5     |   4    |    8    |
| Pustaka Materi                   |    5     |   3    |    6    |
| Ruang Kerja AI (rencana/progres) |    6     |   5    |    5    |
| Hasil & Catatan (membaca)        |    4     |   3    |    4    |
| Kuis                             |    5     |   5    |    3    |
| Panel Asisten AI                 |    3     |   4    |    5    |
| Pengaturan/Profil                |    2     |   1    |    5    |

### 2.4 S3 — UI UX Pro Max: saripati

- **Ide inti:** alih-alih memilih gaya secara acak, jalankan **mesin penalaran** yang memetakan deskripsi produk menjadi **sistem desain lengkap**.
- **Alur (empat langkah):** (1) deskripsi produk → (2) pencarian paralel di beberapa "domain" (jenis produk, gaya UI, palet warna, pola halaman, pasangan font) → (3) aturan penalaran per industri memilih kombinasi + **anti-pola** untuk industri itu → (4) keluaran: pola, gaya, warna, tipografi, efek, anti-pola, dan **daftar periksa pra-rilis**.
- **Isi basis data (angka bervariasi menurut versi):** puluhan gaya UI (minimalism, bento grid, soft/neumorphism, glassmorphism, brutalism, claymorphism, dark mode, _AI-native UI_, _inclusive design_, micro-interactions…), ratusan palet per industri, puluhan pasangan font Google Fonts, belasan pola halaman, **25 jenis grafik** untuk dasbor, dan ±100 panduan UX.
- **Cara memakainya di sini:** jalankan pencarian dengan konteks "aplikasi belajar mahasiswa + perencana + copilot AI, Indonesia, mobile-first" lalu **simpan hasilnya sebagai `docs/design-system.md`** (diselaraskan dengan §4 dan `DESIGN.md`).
- **Gaya yang relevan untuk kita:** _Minimalism/Soft UI_, _Bento Grid_ (dasbor), _AI-native UI_ (panel asisten), _Inclusive/Accessible design_ (pendidikan), _Micro-interactions_ (seluler), mode gelap opsional. **Hindari** gaya yang bertentangan dengan suasana belajar (mis. Vaporwave/Memphis) dan gradien ungu-pink sebagai penanda "AI".
- **Grafik yang cocok untuk data belajar:** garis/area (progres), batang (jam per hari), **heatmap** (konsistensi belajar), **radial/progress ring** (target), _sparkline_ (tren kecil), dot-matrix (kuis benar/salah), timeline (jadwal).
- **Daftar periksa pra-rilis (disaring ke versi kita):** ikon dari satu keluarga (tanpa emoji); semua elemen klik bernuansa interaktif (kursor, hover stabil tanpa menggeser tata letak); transisi ±150–300 ms; kontras teks ≥ 4,5:1 di mode terang; titik putus responsif (≥ 360, 768, 1024, 1440); `prefers-reduced-motion` dihormati; tidak ada konten tertutup _navbar_ melayang.

### 2.5 S4 — Impeccable: saripati

- **Gagasan:** satu skill yang menjadi **kosakata bersama** antara Anda dan AI untuk membicarakan desain, ditambah daftar **anti-pola** yang diajarkan secara eksplisit. Dibangun di atas `frontend-design` milik Anthropic.
- **Konteks proyek:** berkas `PRODUCT.md` (audiens, jalur merek/produk, suara, **anti-referensi**) dan `DESIGN.md` (warna, tipe, komponen). Perintah lain membacanya agar keputusan konsisten (templat kita di Lampiran B).
- **Kosakata perintah (yang berguna bagi kita):**

| Perintah              | Arti singkat                                              | Kapan dipakai              |
| --------------------- | --------------------------------------------------------- | -------------------------- |
| `shape`               | Rencanakan UX/UI **sebelum** menulis kode                 | Awal tiap layar            |
| `craft`               | Alur bentuk → bangun dengan iterasi visual                | Membangun layar            |
| `critique`            | Tinjauan UX: hirarki, kejelasan, resonansi emosi          | Setelah build pertama      |
| `audit`               | Pemeriksaan teknis: a11y, performa, responsif             | Sebelum rilis              |
| `normalize`           | Selaraskan dengan sistem desain                           | Setelah banyak layar jadi  |
| `polish`              | Lapisan akhir sebelum rilis                               | Terakhir                   |
| `distill`             | Buang kerumitan, sisakan inti                             | Layar terlalu ramai        |
| `bolder` / `quieter`  | Perkuat desain yang hambar / tenangkan yang terlalu ramai | Menyetel intensitas        |
| `harden`              | Tambah penanganan error & kasus tepi                      | State gagal/kosong/offline |
| `extract`             | Tarik komponen/token yang dapat dipakai ulang             | Merapikan pustaka komponen |
| `adapt`               | Sesuaikan untuk perangkat lain                            | Seluler/tablet             |
| `animate` / `delight` | Tambah gerak/momen menyenangkan secukupnya                | Poles terakhir             |
| `onboard`             | Rancang alur onboarding                                   | Layar onboarding           |

- **Anti-pola yang diajarkan (diparafrase):** font default yang terlalu umum, teks abu di atas latar berwarna, kartu dengan garis tepi berwarna di satu sisi, gradien ungu, easing memantul, efek glow gelap; serta kekurangan teknis: baris terlalu panjang, padding sempit, target sentuh kecil, heading terlewat.
- **Detektor tanpa LLM:** `npx impeccable detect src/` memindai pola-pola di atas — cocok masuk CI.
- **Pakai di proyek:** urutan `shape → craft → critique → audit → normalize → polish` (§9.2).

### 2.6 S5 — Anti-slop (Avoid Slop + prinsip): saripati

- **Masalah:** model cenderung kembali ke "rata-rata" (semua keluaran mirip). Teks, kode, dan desain sama-sama terkena.
- **Loop swakritik:** tulis/bangun → tanyakan pada diri sendiri **"apa yang membuat ini jelas buatan AI?"** → revisi → ulangi; pola yang lolos edit pertama sering tertangkap di putaran kedua.
- **Anti-preskripsi:** menyuruh model "buat lebih bagus" hanya menghasilkan varian _slop_ baru; **daftar apa yang dihindari** memaksa pilihan yang lebih orisinal.
- **Tambahkan suara, bukan hanya hapus kesalahan:** hasil yang steril tanpa pendirian sama mencoloknya. Untuk antarmuka: kepribadian tipografi, istilah khas domain, mikro-copy yang punya suara.
- **Pakai di proyek:** §3 (daftar anti-slop) + prompt kritik (§9.3).

### 2.7 S6 — Vercel Agent Skills: saripati

**`web-design-guidelines` (audit antarmuka; 100+ aturan)** — bekerja sebagai _reviewer_: mengambil daftar aturan terbaru dari repositori `web-interface-guidelines` lalu memeriksa berkas dan melaporkan temuan terse `berkas:baris`. Kategori yang dicakup:

| Kategori         | Contoh aturan (parafrase)                                                                |
| ---------------- | ---------------------------------------------------------------------------------------- |
| Aksesibilitas    | Label/nama aksesibel, HTML semantik, handler keyboard pada elemen interaktif             |
| Status fokus     | `:focus-visible` jelas; jangan menghilangkan outline tanpa pengganti                     |
| Formulir         | `autocomplete` tepat, validasi inline, pesan error dekat bidang, jangan memblokir tempel |
| Animasi          | Hormati `prefers-reduced-motion`; animasikan `transform`/`opacity`                       |
| Tipografi        | Kutip lengkung, elipsis sebenarnya (`…`), angka tabular untuk kolom angka                |
| Gambar           | Dimensi eksplisit (cegah _layout shift_), _lazy loading_, `alt` bermakna                 |
| Performa         | Virtualisasi daftar panjang, hindari _layout thrashing_, `preconnect`                    |
| Navigasi & state | URL mencerminkan state (filter, tab), _deep link_                                        |
| Tema             | `color-scheme`, `theme-color` untuk mode gelap                                           |
| Sentuh           | `touch-action`, target cukup besar                                                       |
| Lokal/i18n       | `Intl.DateTimeFormat`, `Intl.NumberFormat`                                               |

**`react-best-practices` (40+ aturan, urut dampak):** hilangkan _waterfall_ data (kritis) → ukuran bundel (kritis) → performa sisi server → pengambilan data klien → optimasi _re-render_ → performa render → mikro-optimasi JS.
**`composition-patterns`:** hindari prop boolean yang berlipat; pakai _compound components_, angkat state, komposisi internal; membuat basis kode mudah dipahami manusia maupun agen.
**`react-view-transitions`:** transisi antar-halaman/elemen bersama dengan CSS View Transitions, dengan penghormatan pada `prefers-reduced-motion`.

**Pakai di proyek:** **audit F7** (`audit` + `web-design-guidelines`) dan **aturan arsitektur komponen** (§7.1).

### 2.8 S7 — Skill Kit & koleksi gaya: saripati

- **Skill Kit (`Youmair/skill-kit`)**: ratusan berkas ber-front-matter (gaya, palet, tipografi, alur kerja UX, pola, perintah) untuk **disalin ke konteks agen** (system prompt/ruang kerja). Setiap berkas membawa sumber dan lisensi (umumnya MIT). Kualitas bervariasi; **verifikasi** sebelum dipakai.
- **Cara pakai di sini:** ambil **maksimal 3–5 berkas** relevan (mis. gaya _bento grid_, gaya _soft/minimalist_, palet dasbor, pola formulir/navigasi) dan tempel bersama `DESIGN.md`. Jangan menumpuk puluhan berkas: konteks membengkak dan gaya saling bertabrakan.

### 2.9 Tumpukan skill untuk proyek ini (urutan pakai)

| Langkah                 | Skill                                                                       | Output                                     | Fase                      |
| ----------------------- | --------------------------------------------------------------------------- | ------------------------------------------ | ------------------------- |
| 1. Konteks              | S4 `PRODUCT.md` + `DESIGN.md` (Lampiran B)                                  | Audiens, suara, anti-referensi, token awal | F0                        |
| 2. Sistem desain        | S3 (pencarian 5 domain) + §4                                                | `docs/design-system.md`                    | F0                        |
| 3. Rencana layar        | S1 (dua tahap) + S4 `shape` + S2 dial                                       | Rencana + wireframe ASCII per layar        | tiap fase                 |
| 4. Bangun               | S2 (varian sesuai) + S6 (`composition-patterns`) + S2 `output-skill`        | Kode lengkap tanpa placeholder             | tiap fase                 |
| 5. Kritik anti-slop     | S5 loop + §3 daftar + S4 `critique`                                         | Daftar perbaikan                           | tiap fase                 |
| 6. Audit teknis         | S6 `web-design-guidelines` + `react-best-practices` + S4 `audit` + detektor | Temuan `berkas:baris`                      | F7 (dan tiap fase ringan) |
| 7. Penyelarasan & poles | S4 `normalize`, `polish`, `harden`                                          | Konsistensi + state tepi                   | F7                        |

---

## 3. Daftar anti-slop & pemeriksa otomatis

_Slop_ = ciri khas keluaran AI yang generik. Daftar di bawah menggabungkan saripati S1–S5 menjadi **larangan yang bisa diperiksa**. Pelanggaran hanya boleh bila brief meminta dan dicatat di `DESIGN.md` bagian "Pengecualian".

### 3.1 Daftar anti-slop terpadu

| ID    | Tanda _slop_                                                                                 | Mengapa bermasalah                 | Gantinya                                                                        | Cara mendeteksi                                                                                 |
| ----- | -------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| AS-01 | **Gradien ungu/biru-ungu/merah muda** sebagai aksen "AI" atau tombol utama                   | Penanda paling umum keluaran AI    | Warna datar bermakna (tosca untuk asisten, §4.3)                                | grep `linear-gradient` + warna ungu; detektor                                                   |
| AS-02 | **Glow/bayangan neon**, glassmorphism di mana-mana                                           | Dekorasi tanpa makna, sulit dibaca | Permukaan datar + garis                                                         | grep `box-shadow` berwarna/`backdrop-filter` > 1 tempat                                         |
| AS-03 | **Semua kartu identik**: radius sama, bayangan sama, padding sama                            | "Kit SaaS"                         | Skala radius bertingkat; sebagian bidang tanpa kartu (daftar/tabel/garis waktu) | Playwright: hitung nilai `border-radius` unik (≥ 3) dan `box-shadow` unik (≤ 3 tetapi bermakna) |
| AS-04 | **Border sisi berwarna** pada kartu (tab warna di kiri)                                      | Klise dasbor                       | Penanda lain: stabilo di teks, ikon status, garis putus-putus                   | grep `border-left: Npx solid` pada kartu; detektor                                              |
| AS-05 | **Teks abu di atas latar berwarna/stabilo**                                                  | Kontras buruk                      | Teks tinta pekat di atas stabilo                                                | axe kontras; detektor                                                                           |
| AS-06 | **Font default** (Inter/Arial/system) sebagai identitas                                      | Tak punya karakter                 | Pasangan font §4.3                                                              | grep `font-family`; Lighthouse font                                                             |
| AS-07 | **Label kapital kecil (eyebrow)** di atas setiap judul; "KATA — fragmen"                     | "Chrome templat"                   | Judul langsung; label hanya bila menambah informasi                             | grep `uppercase` + `tracking-widest`                                                            |
| AS-08 | **Satu kata beraksen** di judul (kata berwarna/miring)                                       | Tanda tangan tipografi AI          | Penekanan lewat struktur kalimat                                                | tinjauan visual                                                                                 |
| AS-09 | **Penomoran 01/02/03** pada hal yang bukan urutan                                            | Hiasan                             | Tanpa nomor; atau nomor hanya untuk langkah nyata (rencana alur kerja)          | tinjauan                                                                                        |
| AS-10 | **Easing memantul (bounce)**, animasi hover di semua kartu                                   | Gaya usang & mengganggu            | Easing halus 150–250 ms; gerak hanya pada aksi pengguna                         | grep `cubic-bezier` > 1 / `animate-bounce`                                                      |
| AS-11 | **Emoji sebagai ikon** / dekorasi judul                                                      | Tidak konsisten & tak aksesibel    | Satu keluarga ikon SVG                                                          | regex emoji di JSX                                                                              |
| AS-12 | **Hero angka besar + gradien** pada dasbor ("12,5 jam") sebagai satu-satunya bentuk          | Monoton                            | Variasi: garis waktu hari ini, progres per mata kuliah, heatmap                 | tinjauan per layar §5.5                                                                         |
| AS-13 | **Semua grafik batang**                                                                      | Monoton, tak sesuai data           | Pilih jenis menurut data (§5.4)                                                 | tinjauan                                                                                        |
| AS-14 | **Semua centered**, simetri kaku                                                             | Tampak templat                     | Asimetri bermakna, gutter kanan, kolom bacaan                                   | tinjauan                                                                                        |
| AS-15 | **Spasi seragam** di semua tempat                                                            | Tak ada hirarki                    | Ritme jarak: rapat dalam grup, longgar antar-grup                               | tinjauan                                                                                        |
| AS-16 | **Pil/badge warna-warni di mana-mana**                                                       | Kebisingan                         | Stabilo hanya untuk yang perlu perhatian; status netral = teks                  | hitung badge per layar (≤ 3 warna aktif)                                                        |
| AS-17 | **Skeleton/loading sebagai dekorasi** atau spinner tanpa dasar                               | Status palsu                       | Skeleton sesuai bentuk data; status nyata (§FP-8)                               | tinjauan                                                                                        |
| AS-18 | **Lorem ipsum, nama contoh, testimoni palsu, "Alex Morgan"** di produksi                     | Data dummy                         | Data dari API; state kosong sungguhan                                           | grep string contoh                                                                              |
| AS-19 | **Frasa pemasaran generik** ("Seamless", "Elevate", "Unlock your potential", "Revolusioner") | Tak berarti                        | Bahasa konkret tentang tugas pelajar                                            | grep daftar frasa                                                                               |
| AS-20 | **Selamat datang bernada hura-hura** ("Selamat datang kembali! 🎉")                          | Terasa palsu                       | Sapaan tenang + fakta ("Selamat pagi, Alex. 2 tugas jatuh tempo besok.")        | tinjauan                                                                                        |
| AS-21 | **Pesan error yang meminta maaf berlebihan / "Oops!"**                                       | Tak menolong                       | Jelaskan apa yang terjadi + langkah berikutnya                                  | grep "Oops"                                                                                     |
| AS-22 | **Panah → di semua tautan**, titik tengah sebagai pemisah meta di semua tempat               | "Chrome templat"                   | Tautan bergaris bawah/aksi jelas; pemisah seperlunya                            | grep `→`/`·` berlebihan                                                                         |
| AS-23 | **Ilustrasi stok / blob 3D hasil AI** pada state kosong                                      | Generik                            | SVG sederhana geometris bertema buku catatan (§4.8)                             | tinjauan                                                                                        |
| AS-24 | **Warna sebagai satu-satunya pembawa makna**                                                 | Tak aksesibel                      | Warna + label/ikon/pola                                                         | axe + tinjauan                                                                                  |
| AS-25 | **Baris teks terlalu panjang / padding sempit / target sentuh kecil**                        | Masalah teknis umum                | Kolom bacaan ≤ ±70 karakter; target ≥ 44 px                                     | audit                                                                                           |
| AS-26 | **Heading terlewat / urutan acak**                                                           | Aksesibilitas & hirarki            | Hirarki h1→h2→h3 berurutan                                                      | axe                                                                                             |
| AS-27 | **Kartu dalam kartu dalam kartu**                                                            | Kerumitan                          | Maksimal 2 tingkat bidang                                                       | tinjauan                                                                                        |
| AS-28 | **Tombol utama banyak sekaligus**                                                            | Tak ada prioritas                  | Satu aksi utama per area                                                        | tinjauan                                                                                        |
| AS-29 | **Skala tipografi tak teratur** (puluhan ukuran)                                             | Tak ada sistem                     | Skala 7 langkah (Lampiran A)                                                    | grep ukuran font unik ≤ 8                                                                       |
| AS-30 | **Dark mode otomatis hitam pekat + aksen neon**                                              | Klise                              | Palet gelap bertinta biru (Lampiran A)                                          | tinjauan                                                                                        |

### 3.2 Pemeriksa otomatis (`pnpm fe:lint-slop`)

Skrip `scripts/fe-lint-slop.ts` (buat bila belum ada). Gagalkan CI untuk aturan **keras**; peringatan untuk aturan **lunak**.

| Jenis                                | Aturan                                                                                                                  | Level |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ----- |
| Detektor Impeccable (bila terpasang) | `npx impeccable detect src/`                                                                                            | keras |
| Statis (regex/AST)                   | AS-01, 02, 04, 06, 10, 11, 18, 19, 21                                                                                   | keras |
| Statis                               | AS-07, 22 (jumlah kemunculan melewati ambang)                                                                           | lunak |
| Playwright (komputasi gaya)          | AS-03: nilai `border-radius` unik ≥ 3; `box-shadow` unik ≤ 3; AS-16: warna badge aktif ≤ 3; AS-29: ukuran font unik ≤ 8 | keras |
| axe-core                             | AS-05, 24, 26 + seluruh aturan WCAG AA                                                                                  | keras |
| Lighthouse                           | Performa & aksesibilitas ≥ anggaran §7.4                                                                                | keras |
| Copy                                 | Frasa terlarang & string contoh (daftar `qa/forbidden-copy.txt`)                                                        | keras |

### 3.3 Prompt kritik anti-slop (dipakai setelah tiap build)

```text
Kritik antarmuka yang baru kamu bangun (layar: <nama>) dengan mata editor yang kejam.
1) Jawab jujur: "Apa yang membuat ini terlihat jelas buatan AI?" Periksa daftar AS-01…AS-30 satu per satu; tulis ID yang terkena + lokasi (berkas:baris/komponen).
2) Periksa kesesuaian dengan arah desain (§4): apakah garis putus-putus/stabilo/tinta dipakai dengan makna yang benar? Apakah layar ini punya pola dan elemen penanda KHAS (§5.5)?
3) Periksa variasi: apakah layar ini hanya salinan layar sebelumnya dengan isi berbeda?
4) Tambahkan "suara", bukan hanya hapus kesalahan: sebutkan 3 keputusan tipografi/copy/tata letak yang membuatnya khas untuk pelajar Indonesia.
5) Keluarkan daftar perbaikan terurut dampak, lalu TERAPKAN perbaikan, bangun ulang bagian yang berubah, dan ulangi kritik sampai tak ada AS yang terkena (maks 3 putaran).
Jangan menambah hiasan baru untuk "menutupi"; hapus dulu, lalu perkuat satu hal.
```

### 3.4 Prompt audit copy Indonesia

```text
Audit semua teks di layar <nama>: (a) sapaan "Anda" konsisten, tanpa campur "kamu/aku"; (b) tidak ada frasa terlarang (AS-19..21); (c) aksi memakai kata kerja jelas ("Setujui & Jalankan", "Simpan semua hasil"), konsisten dengan teks baku asisten (Lampiran B asisten);
(d) pesan error menjelaskan apa yang terjadi + langkah berikutnya; (e) state kosong mengajak bertindak; (f) istilah teknis diberi padanan yang lazim (mis. "tenggat", "materi", "rencana revisi"); (g) tidak ada kalimat yang diterjemahkan kaku dari Inggris.
Beri tabel: teks lama → teks baru → alasan. Terapkan.
```

---

## 4. Arah desain produk (anti-monoton)

### 4.1 Pembacaan desain awal (`Lunaa.pdf`)

| Aspek                     | Kekuatan                                                                                           | Peluang                                                                                                                                                                                        |
| ------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arsitektur informasi      | Jelas: navigasi dikelompokkan (Materi / Alat AI / Belajar), alur kerja bertahap dengan persetujuan | Pertahankan sepenuhnya                                                                                                                                                                         |
| Kelengkapan layar & state | Lengkap sampai kondisi kosong/gagal/offline                                                        | Pertahankan                                                                                                                                                                                    |
| Gaya visual               | Bersih dan terbaca                                                                                 | Mendekati "kit SaaS": kartu putih seragam, satu radius, tombol biru solid, pil warna-warni, satu jenis grafik. Identitas visual belum menyatakan "belajar" atau "asisten yang perlu disetujui" |
| Ritme antar-layar         | Konsisten                                                                                          | Terlalu seragam: Dasbor, Tugas, Pustaka, Riwayat memakai bentuk yang hampir sama                                                                                                               |

**Keputusan:** _struktur dan alur layar dipertahankan_; **lapisan visual dirancang ulang** dengan identitas di §4.2–§4.3 dan variasi pola di §5.

### 4.2 Konsep identitas: **"Kertas & Stabilo"**

Antarmuka berperilaku seperti **buku catatan yang rapi**; asisten menulis **catatan pinggir** dengan pena warna lain. Konsep ini berakar pada subjeknya (pelajar kampus, buku tulis, stabilo) dan **memikul makna produk** (persetujuan manusia).

| Penanda visual              | Arti                                                   | Dipakai pada                                                                                                             |
| --------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| **Garis tinta solid**       | Milik pengguna / sudah disetujui                       | Tugas, sesi `scheduled`, artifact tersimpan                                                                              |
| **Garis putus-putus**       | **Usulan atau draf yang belum disetujui** (prinsip P1) | Rencana alur kerja (`awaiting_plan_approval`), sesi `proposed`, rencana belajar `draft`, artifact draf, kartu konfirmasi |
| **Stabilo kuning**          | Perlu perhatian segera                                 | Tenggat ≤ 48 jam, prioritas tinggi                                                                                       |
| **Stabilo jambu**           | Terlambat / kritis                                     | Lewat tempo, alur kerja gagal                                                                                            |
| **Stabilo hijau**           | Selesai / berhasil                                     | Selesai, siap                                                                                                            |
| **Tosca (catatan pinggir)** | Saran/aktivitas **asisten**                            | Saran, lencana "AI", catatan Tinjauan Kualitas                                                                           |
| **Coretan tinta**           | Selesai                                                | Tugas yang dicentang                                                                                                     |
| **Kotak (kertas berpetak)** | Ruang kerja kosong                                     | Latar hero/area kosong **saja** (tidak di atas data)                                                                     |

> Warna **tidak pernah** menjadi satu-satunya pembawa makna: selalu disertai label/ikon/pola (mis. stabilo kuning + teks "Segera").

### 4.3 Token desain (terang) — nilai awal; verifikasi kontras dengan alat

| Peran            | Token              | Nilai     | Catatan kontras                        |
| ---------------- | ------------------ | --------- | -------------------------------------- |
| Latar halaman    | `--kertas`         | `#F4F6F2` | putih kehijauan tipis (bukan krem)     |
| Permukaan        | `--halaman`        | `#FFFFFF` | panel & kartu                          |
| Teks utama       | `--tinta`          | `#16213B` | ≈ 15:1 di atas kertas                  |
| Teks sekunder    | `--tinta-redup`    | `#4B5568` | ≈ 6,9:1                                |
| Aksi utama       | `--biru-tinta`     | `#27418F` | ≈ 8,6:1; teks putih di atasnya ≈ 9,4:1 |
| Garis halus      | `--garis`          | `#D5DAD2` | pemisah                                |
| Stabilo kuning   | `--stabilo-kuning` | `#FFE14D` | teks tinta ≈ 12:1                      |
| Stabilo jambu    | `--stabilo-jambu`  | `#FF9EB7` | teks tinta ≥ 7:1                       |
| Stabilo hijau    | `--stabilo-hijau`  | `#8BE3B0` | teks tinta ≥ 9:1                       |
| Asisten (teks)   | `--tosca`          | `#0B7A70` | ≈ 4,8:1 di atas kertas                 |
| Asisten (grafis) | `--tosca-terang`   | `#0F9D8F` | ≈ 3,1:1 (hanya non-teks/grafis ≥ 3:1)  |
| Bahaya           | `--bahaya`         | `#B3261E` | teks/ikon error                        |

**Mode gelap (tinta biru, bukan hitam pekat):** `--kertas #0F1730`, `--halaman #162042`, `--tinta #E9EDF7`, `--tinta-redup #A8B1C7`, `--biru-tinta #8FA8FF`, `--garis #2A3659`, stabilo diredam (`#E6C93F`, `#E58AA3`, `#5CC38A`), `--tosca #3CC6B6`. Teks di atas stabilo tetap tinta gelap (`#16213B`).

**Tipografi** (dengan `next/font`; periksa ketersediaan & lisensi):

| Peran           | Keluarga                                                                                     | Penggunaan                                                         |
| --------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| UI & judul      | **Plus Jakarta Sans** (dirancang studio Indonesia; verifikasi) — cadangan: _Instrument Sans_ | Navigasi, tombol, tabel, judul layar                               |
| Bacaan panjang  | **Literata** (serif untuk membaca) — cadangan: _Source Serif 4_                              | Ringkasan dokumen, catatan belajar, penjelasan soal                |
| Kode & jaringan | **JetBrains Mono**                                                                           | Blok kode, SQL, alamat IP, perintah (bukan untuk label kecil umum) |

Skala: `12 / 14 / 16 / 18 / 22 / 28 / 36` px, bobot 400/500/600/700; jarak baris 1,5 (bacaan 1,6); kolom bacaan ≤ ±68ch; **angka tabular** untuk jam, skor, tanggal, kolom angka.

**Bentuk & kedalaman:**

| Token         | Nilai                                                                                    | Dipakai                               |
| ------------- | ---------------------------------------------------------------------------------------- | ------------------------------------- |
| `--r-data`    | 2 px                                                                                     | Baris tabel, sel, bilah progres       |
| `--r-kontrol` | 8 px                                                                                     | Tombol, input, chip                   |
| `--r-panel`   | 14 px                                                                                    | Panel & modal                         |
| `--r-pil`     | 999 px                                                                                   | Tag status yang benar-benar perlu pil |
| Bayangan      | **hanya** lapisan melayang (popover/modal): `0 8px 24px rgba(22,33,59,.12)`              | Kartu biasa **tanpa** bayangan        |
| Garis         | Tinta 1 px (penegasan) · `--garis` 1 px (pemisah) · **putus-putus 1,5 px** (usulan/draf) | —                                     |

**Spasi:** basis 4 px; ritme: rapat dalam grup (8–12), longgar antar-grup (24–40). **Ikon:** satu keluarga, tebal garis 1,75 px, ukuran 16/20/24.

**Gerak (spesifikasi):**

| Momen                         | Perilaku                                                    | Durasi         |
| ----------------------------- | ----------------------------------------------------------- | -------------- |
| Muat Dasbor (sekali per sesi) | **Sapuan stabilo** menyorot tenggat terdekat                | 600 ms, sekali |
| Centang tugas                 | Garis coret tinta "tergambar"                               | 180 ms         |
| Usulan AI disetujui           | Garis putus-putus berubah solid                             | 200 ms         |
| Aksi asisten                  | Kerangka `ActionCard` muncul saat tool dimulai, lalu terisi | 120 ms         |
| Transisi halaman              | _View Transition_ pudar halus                               | 150 ms         |
| Semua                         | `prefers-reduced-motion` → tanpa gerak, perubahan seketika  | —              |

### 4.4 Tiga arah eksplorasi dan arah terpilih

| Arah                                   | Karakter                                                                                         | Layout dasbor                                                       | Risiko                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------- |
| **A. Kertas & Stabilo**                | Buku catatan + stabilo + catatan pinggir asisten; hangat tapi tertib                             | Garis waktu "Hari ini" + rak "Lanjutkan" + gutter catatan           | Bisa terasa kekanakan bila stabilo berlebihan → batasi (AS-16) |
| **B. Pusat Kendali Fokus**             | Padat, mendahulukan papan ketik (palet perintah `Ctrl/⌘+K`), nyaris monokrom + satu warna sinyal | Daftar padat + panel detail terbelah                                | Kurang ramah pemula & seluler                                  |
| **C. Papan Waktu (bento tak seragam)** | Dasbor berporos waktu; bidang berukuran tak seragam menurut urgensi                              | Bento asimetris: blok "sekarang", "minggu ini", "seminggu terakhir" | Salah ukuran blok → terasa acak                                |

**Arah terpilih (default): A sebagai identitas + struktur C untuk Dasbor/Perencana + elemen B (palet perintah, tabel padat, pintasan) untuk pengguna mahir.** Bila pemilik produk memilih arah lain, ubah §4.2–§4.3 dan `DESIGN.md` lebih dulu, baru kode.

### 4.5 Cangkang aplikasi (shell)

```
Desktop ≥ 1280px
┌─rail─┬──────────────────────── konten utama ──────────────────────┬─ catatan asisten ─┐
│ 64px │  judul layar · aksi utama (satu)                            │ gutter 280px       │
│ ikon │  ───────────────────────────────────────────────────────── │ saran & catatan    │
│ +    │  area kerja (pola khas layar §5.5)                          │ bergaris tosca     │
│ label│                                                             │ (bisa dilipat)     │
│ saat │                                                             │                    │
│ hover│                                                             │  [Asisten AI ▸]    │
└──────┴─────────────────────────────────────────────────────────────┴────────────────────┘
Panel chat (400px) mendorong/menimpa gutter; seluler: bilah bawah 5 item + sheet penuh untuk asisten.
```

- **Rail kiri** terlipat (ikon + label saat hover/fokus) — mengurangi bobot visual dan elemen tetap di snapshot (opt §7: peta rute statis).
- **Palet perintah** `Ctrl/⌘+K`: pindah halaman, cari, aksi cepat ("Tambah tugas"). Pintasan asisten `Ctrl/⌘+/` (asisten §13.1).
- **Seluler (≥ 360 px):** navigasi bawah (Dasbor, Tugas, Perencana, Pustaka, Lainnya), kartu menjadi daftar vertikal, aksi utama sebagai tombol melayang yang tidak menutup konten; target sentuh ≥ 44 px.

### 4.6 Suara & copy (Indonesia)

| Situasi       | Hindari                      | Pakai                                                                                                  |
| ------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------ |
| Sapaan        | "Selamat datang kembali! 🎉" | "Selamat pagi, Alex. 2 tugas jatuh tempo besok."                                                       |
| Aksi utama    | "Mulai sekarang"             | "Mulai Ruang Kerja AI" · "Setujui & Jalankan" · "Simpan semua hasil"                                   |
| State kosong  | "Tidak ada data"             | "Belum ada materi. Unggah PDF, DOCX, atau MD pertama Anda — asisten menyiapkan ringkasan dan kuisnya." |
| Error         | "Oops! Terjadi kesalahan."   | "Unggahan gagal. Berkas tidak terkirim sepenuhnya. Coba unggah lagi."                                  |
| Status AI     | "AI sedang berpikir keras…"  | "Agen Riset membaca Pertemuan 03.pdf"                                                                  |
| Konfirmasi    | "Apakah Anda yakin?"         | "Hapus 3 tugas ini? Masih bisa dipulihkan 30 hari."                                                    |
| Jam & tanggal | "11/22/2026"                 | "Sab, 21 Nov 2026 · 09.00 WIB"                                                                         |

Aturan: **kalimat berhuruf awal kapital biasa (sentence case)**, kata kerja aktif, nama aksi sama di mana-mana, tanpa emoji, tanpa seru berlebihan, istilah domain yang lazim bagi mahasiswa (tenggat, materi, rencana revisi, kuis latihan).

### 4.7 Ikon & ilustrasi

- **Satu** keluarga ikon; ikon status selalu berpasangan dengan teks.
- Ilustrasi state kosong: **SVG geometris sederhana bertema buku catatan** (garis tinta + satu bidang stabilo), bukan stok/blob 3D. Satu set 6–8 ilustrasi untuk Pustaka, Tugas, Pencarian, Perencana, Kuis, Notifikasi, Riwayat, Hasil.
- Avatar: inisial pada bidang tinta; bukan foto stok.

### 4.8 Aksesibilitas khas

- Garis putus-putus **selalu** disertai label "Draf"/"Usulan" (bukan hanya pola).
- Stabilo selalu memuat teks tinta dengan kontras ≥ 4,5:1 dan label ("Segera", "Terlambat", "Selesai").
- Fokus keyboard: cincin 2 px `--biru-tinta` dengan jarak 2 px; terlihat di mode terang & gelap.
- Gerak mengikuti `prefers-reduced-motion`; konten tidak bergantung pada gerak.

---

## 5. Referensi desain dashboard

Tujuan bagian ini: **memperkaya kosakata pola** supaya dasbor tidak monoton. Referensi dipakai sebagai **inspirasi pola**, bukan untuk disalin visualnya.

### 5.1 Galeri & sumber referensi

| Sumber                                            | Cocok untuk                                                                                            | Catatan                                                                         |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| **Mobbin** (`mobbin.com`)                         | Tangkapan layar dan alur dari aplikasi nyata, bisa difilter per pola (dasbor, empty state, onboarding) | Arsip penuh biasanya berlangganan                                               |
| **Refero** (`refero.design`)                      | Layar produk nyata + ulasan praktik terbaik dasbor                                                     | Termasuk artikel "Dashboard UI best practices"                                  |
| **Page Flows** (`pageflows.com`)                  | **Alur** (onboarding, unggah, checkout) berurutan                                                      | Berlangganan untuk akses penuh                                                  |
| **SaaSFrame** (`saasframe.io`)                    | Referensi SaaS: dasbor, halaman harga, fitur                                                           | Ada halaman perbandingan pustaka inspirasi                                      |
| **SaaS UI** (`saasui.design`)                     | Kurasi "Best SaaS dashboard UI inspiration sites (2026)"                                               | Gunakan sebagai pintu masuk ke banyak galeri                                    |
| **Muzli** (`muz.li`)                              | Kurasi mingguan; artikel "50 Best Dashboard Design Examples for 2026"                                  | Banyak konsep; pilih yang terbukti di produk                                    |
| **Dribbble** (`dribbble.com`)                     | Konsep visual; cari koleksi "LMS Dashboard / EdTech Dashboard" dan "Education"                         | **Konsep ≠ produk jadi**; waspadai estetika "terlalu rapi" yang tak realistis   |
| **Behance** (`behance.net`)                       | Studi kasus lengkap (proses, alasan keputusan)                                                         | Cari "learning management dashboard"                                            |
| **Component Gallery** (`component.gallery`)       | Cara berbagai sistem desain membuat satu komponen (tabel, tab, kartu)                                  | Bagus untuk keputusan tingkat komponen                                          |
| **Awwwards / Godly / Siteinspire**                | Tipografi, ritme tata letak, gerak                                                                     | Lebih ke situs pemasaran; ambil **keberanian tipografi**, bukan struktur dasbor |
| **Figma Community**                               | Templat dasbor/ sistem desain terbuka                                                                  | Cek lisensi; jangan salin mentah                                                |
| **Typewolf / Coolors / Fontshare / Google Fonts** | Pasangan font, palet                                                                                   | Verifikasi lisensi font                                                         |

Artikel/koleksi yang muncul saat riset (judul & domain; baca langsung untuk isi): _Best SaaS Dashboard UI Design Inspiration Sites (2026)_ — saasui.design · _50 Best Dashboard Design Examples for 2026_ — muz.li · _Dashboard UI: Crafting Insightful, User-Centric Interfaces_ — refero.design · _Compare the Best UI & UX Design Inspiration Libraries_ — saasframe.io · _Best Website Inspiration Platforms for Web Designers_ — craftwork.design · _7 UX & UI trends on e-Learning_ — medium.com/dsgnrs · _LearnDash student dashboard_ — wbcomdesigns.com · koleksi Dribbble "LMS Dashboard EdTech Dashboard" dan "Education".

### 5.2 Produk nyata yang layak dipelajari (pola yang dipinjam)

| Produk                          | Pola yang menarik                                                           | Penerapan di sini                                | Hati-hati                                                                       |
| ------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------- |
| **Linear**                      | Daftar padat, status berupa ikon kecil, navigasi papan ketik, menu perintah | Tugas & Riwayat padat; palet perintah            | Jangan meniru nuansa gelap-ungu khasnya                                         |
| **Notion Calendar** (dulu Cron) | Grid waktu bersih, pintasan keyboard, kalender + tugas berdampingan         | Perencana Belajar                                | Ritme jarak mereka; bangun milik sendiri                                        |
| **Todoist**                     | **Tambah cepat dengan bahasa alami** (tanggal diketik biasa)                | Kolom "Tambah tugas" + selaras dengan Asisten AI | Parser tanggal Indonesia harus diuji (QA §9.2)                                  |
| **Things 3**                    | "Hari ini" yang tenang, pemisah "malam ini"                                 | Garis waktu Hari ini                             | Jangan terlalu minimal sampai informasi hilang                                  |
| **Duolingo**                    | Target harian, rentetan (_streak_), umpan balik instan                      | Ring target mingguan, umpan balik kuis           | **Gamifikasi ringan saja**; jangan menekan/menghukum (kesehatan mental pelajar) |
| **Khan Academy**                | Tingkat penguasaan per topik, "lanjutkan dari terakhir"                     | Rak Lanjutkan; penguasaan per mata kuliah        | Penguasaan harus berbasis data nyata (kuis)                                     |
| **Coursera / edX**              | Rak "Lanjutkan belajar", kemajuan per kursus                                | Dasbor, Pustaka                                  | Hindari kartu kursus seragam                                                    |
| **Google Classroom / Canvas**   | Daftar tugas dikelompokkan menurut tenggat                                  | Kelompok Segera / Minggu ini / Mendatang         | Terkenal padat dan kaku; perbaiki hirarki                                       |
| **Quizlet / Anki**              | Kartu satu per satu, pengulangan berjarak                                   | Mode kuis & tinjau                               | Kuis kita bersumber dari materi pengguna                                        |
| **Readwise Reader / Medium**    | Mode baca nyaman, sorotan                                                   | Hasil & Catatan (mode baca, sitasi di pinggir)   | Sorotan = fitur tambahan, bukan prioritas awal                                  |
| **Raycast / Superhuman**        | Palet perintah, kecepatan                                                   | `Ctrl/⌘+K`                                       | Pastikan aksesibel (ARIA)                                                       |
| **Stripe / Vercel**             | Tabel jernih, titik status, empty state yang mengarahkan                    | Pustaka, Riwayat, Agen                           | Jangan memakai gradien khas mereka                                              |
| **Plausible / Fathom**          | Satu grafik dominan + _sparkline_ kecil                                     | Dasbor (kemajuan)                                | —                                                                               |
| **GitHub** (grafik kontribusi)  | **Heatmap** konsistensi                                                     | "Konsistensi 12 minggu"                          | Jangan membuat pelajar merasa bersalah karena hari kosong                       |
| **Strava / Apple Fitness**      | Cincin target, ringkasan mingguan                                           | Progress ring target belajar                     | Target harus bisa diatur (batas harian)                                         |
| **Obsidian / Arc**              | Sidebar terorganisir, tautan antar-catatan                                  | Rail terlipat; tautan sitasi                     | —                                                                               |

### 5.3 Katalog pola dasbor (kosakata untuk variasi)

| ID   | Pola                                 | Isi                                                              | Cocok untuk                     |
| ---- | ------------------------------------ | ---------------------------------------------------------------- | ------------------------------- |
| P-01 | **Garis waktu "Hari ini"**           | Sumbu waktu vertikal; sesi & tugas sebagai blok berdurasi        | Dasbor, Perencana               |
| P-02 | **Rak "Lanjutkan"**                  | Satu kartu hero besar (kuis 6/10, sesi berjalan) + 2 kartu kecil | Dasbor                          |
| P-03 | **Bento asimetris**                  | Bidang berukuran menurut urgensi, bukan grid seragam             | Dasbor                          |
| P-04 | **Cakrawala tenggat**                | Strip horizontal 14 hari dengan penanda tenggat dan stabilo      | Dasbor, Tugas                   |
| P-05 | **Heatmap konsistensi**              | Kotak harian 12 minggu (menit belajar)                           | Dasbor, Profil                  |
| P-06 | **Cincin target**                    | Progres target mingguan (selesai ÷ terencana)                    | Dasbor                          |
| P-07 | **Sparkline mini**                   | Tren kecil per mata kuliah/skor kuis                             | Pustaka, Dasbor                 |
| P-08 | **Papan status (kanban)**            | Kolom: Segera / Minggu ini / Mendatang / Selesai                 | Tugas (opsi tampilan)           |
| P-09 | **Grid minggu + seret**              | 7 hari × jam, seret sesi, garis batas harian                     | Perencana                       |
| P-10 | **Split view**                       | Daftar kiri, detail kanan                                        | Riwayat, Notifikasi, Hasil kuis |
| P-11 | **Tabel padat + kepadatan**          | Toggle 3 tingkat kepadatan, kolom bisa disembunyikan             | Pustaka, Riwayat                |
| P-12 | **Antrean tinjauan (inbox-zero)**    | Flag Tinjauan Kualitas satu per satu, aksi terima/abaikan/ubah   | Hasil                           |
| P-13 | **Stepper rencana**                  | Langkah + agen, garis putus-putus (usulan) → solid (disetujui)   | Ruang Kerja AI                  |
| P-14 | **Mode baca**                        | Kolom ≤ 68ch, serif, sitasi `[c1]` sebagai catatan pinggir       | Hasil, Catatan                  |
| P-15 | **Kartu satu soal**                  | Satu soal per layar, umpan balik langsung, dot-matrix hasil      | Kuis                            |
| P-16 | **Palet perintah**                   | `Ctrl/⌘+K`                                                       | Global                          |
| P-17 | **Gutter catatan pinggir**           | Saran asisten di tepi kanan                                      | Global                          |
| P-18 | **Rail terlipat**                    | Ikon + label saat hover/fokus                                    | Global                          |
| P-19 | **Tambah cepat bahasa alami**        | Satu kolom: "laporan lab jumat 17.00" → pratinjau tugas          | Tugas                           |
| P-20 | **Garis kemajuan unggahan bertahap** | `Mengekstrak → Memecah → Mengindeks` (opt §9, OPT-U09)           | Pustaka                         |

### 5.4 Memilih visualisasi menurut data (bukan semua batang)

| Data                          | Visualisasi                           | Catatan                                                    |
| ----------------------------- | ------------------------------------- | ---------------------------------------------------------- |
| Jam belajar per hari          | Batang + **garis batas harian**       | Sumbu mulai dari 0; label jam                              |
| Konsistensi (12 minggu)       | **Heatmap**                           | Skala 4 tingkat, tanpa warna merah (hindari rasa bersalah) |
| Kemajuan mingguan             | **Cincin/bilah**                      | Label teks persentase                                      |
| Skor kuis dari waktu ke waktu | Garis kecil + titik                   | Tampilkan jumlah soal                                      |
| Hasil per soal                | **Dot-matrix** (benar/salah)          | Bentuk berbeda, bukan warna saja                           |
| Beban per hari vs batas       | Bilah horizontal dengan penanda batas | Yang melewati batas: stabilo jambu + label                 |
| Tenggat                       | **Cakrawala** (timeline)              | Tanggal absolut                                            |
| Penyimpanan                   | Bilah tipis                           | Teks angka di sampingnya                                   |
| Aktivitas agen                | Garis waktu langkah                   | Sama dengan log SSE                                        |

Hindari: diagram lingkaran untuk > 3 kategori, 3D, sumbu terpotong yang menyesatkan, grafik tanpa label.

### 5.5 Penugasan pola per layar (agar tidak monoton)

| Layar                          | Pola utama                                                                 |  Kepadatan   | Elemen penanda khas                                   | Visualisasi                             |
| ------------------------------ | -------------------------------------------------------------------------- | :----------: | ----------------------------------------------------- | --------------------------------------- |
| Masuk/Daftar                   | Dua kolom: kiri "halaman buku" (kotak + satu kalimat kuat), kanan formulir |    Lapang    | Latar kertas berpetak + coretan stabilo di satu frasa | —                                       |
| Onboarding 1–3                 | Satu pertanyaan per layar, pilihan sebagai **stabilo** yang bisa disorot   |    Lapang    | Pilihan = penanda stabilo yang "menyapu" saat dipilih | —                                       |
| **Dasbor**                     | **P-01 + P-02 + P-04**, bento asimetris                                    |    Padat     | Sapuan stabilo pada tenggat terdekat                  | Garis waktu, cakrawala, cincin, heatmap |
| Pustaka Materi                 | **P-11 tabel padat** + chip mata kuliah; toggle kartu                      | Sedang-padat | Kolom status bertahap (P-20)                          | Sparkline penggunaan                    |
| Detail materi                  | Pratinjau + panel detail terbelah (P-10)                                   |    Sedang    | Penanda halaman & sitasi                              | —                                       |
| **Ruang Kerja AI**             | Satu kolom tujuan + **stepper rencana (P-13)**                             |    Sedang    | Garis putus-putus → solid                             | Garis waktu langkah                     |
| Tinjau rencana                 | Stepper + ringkasan + tombol gerbang                                       |    Sedang    | Kartu usulan bergaris putus-putus                     | —                                       |
| Alur berjalan                  | Garis waktu log + progres per agen                                         |    Sedang    | Titik agen aktif berdenyut halus                      | Garis waktu                             |
| **Hasil**                      | **Mode baca (P-14)** + antrean tinjauan (P-12)                             |    Lapang    | Sitasi di pinggir; flag sebagai catatan tosca         | —                                       |
| Catatan & Ringkasan            | Mode baca + daftar di kiri                                                 |    Lapang    | Serif, kolom sempit                                   | —                                       |
| **Perencana**                  | **P-09 grid minggu** + garis batas harian                                  |    Padat     | Sesi usulan bergaris putus-putus                      | Bilah beban/hari                        |
| **Tugas & Tenggat**            | **Kelompok + P-19 tambah cepat**, opsi P-08 papan                          |    Padat     | Coretan tinta saat selesai; stabilo kuning            | Cakrawala tenggat                       |
| Kuis & Latihan                 | **P-15 kartu satu soal**                                                   |    Lapang    | Umpan balik langsung; dot-matrix                      | Dot-matrix                              |
| Agen AI                        | Kartu agen dengan **diagram alir** (siapa menyerahkan ke siapa)            |    Sedang    | Jalur serah-terima antar agen                         | Diagram alir sederhana                  |
| Riwayat                        | **P-10 split view** + filter status                                        |    Padat     | Status berupa teks + ikon                             | Garis waktu                             |
| Notifikasi                     | Daftar bergrup "Baru/Sebelumnya" + split                                   |    Sedang    | Titik baca; catatan tosca untuk asisten               | —                                       |
| Hasil pencarian                | Hasil bergrup per jenis dengan potongan bertanda stabilo                   |    Sedang    | Sorotan kata kunci = stabilo kuning                   | —                                       |
| Profil                         | Halaman bergaya "kartu identitas pelajar" + preferensi                     |    Sedang    | Heatmap konsistensi (P-05)                            | Heatmap                                 |
| Pengaturan                     | Daftar bagian vertikal, kontrol jelas                                      |    Sedang    | Bagian terlindung diberi ikon gembok + keterangan     | —                                       |
| State kosong/gagal/offline/404 | Ilustrasi SVG notebook + satu aksi                                         |    Lapang    | Satu set ilustrasi khas (§4.7)                        | —                                       |
| **Panel Asisten**              | Percakapan + kartu aksi/konfirmasi                                         |    Sedang    | Kartu bergaris tosca; konfirmasi bergaris putus-putus | —                                       |

### 5.6 Cara memakai referensi tanpa menyalin

1. Kumpulkan **9–12 tangkapan layar dari ≥ 5 produk berbeda** (bukan satu), simpan sebagai moodboard internal.
2. Tulis dua daftar: **yang dipinjam (pola)** dan **yang tidak ditiru (visual khas merek)**; catat di `DESIGN.md` bagian "Referensi & anti-referensi".
3. Terjemahkan pola ke token kita (§4.3) — jangan membawa warna/ikon/ilustrasi produk lain.
4. Uji tiap layar terhadap §5.5: apakah ia punya pola dan elemen penanda **sendiri**?
5. Perhatikan hak cipta: referensi hanya inspirasi; **jangan menyalin aset, ilustrasi, atau tata letak piksel-demi-piksel**.

### 5.7 Daftar periksa anti-monoton

- [ ] Tidak ada dua layar utama berturut-turut yang memakai pola yang sama (§5.5).
- [ ] Setiap layar punya **satu** elemen paling berkesan, selebihnya tenang.
- [ ] Ukuran/bobot bidang berbeda menurut kepentingan (bukan semua kartu setara).
- [ ] Paling sedikit **4 jenis visualisasi data** berbeda di seluruh aplikasi.
- [ ] Kepadatan berbeda menurut tugas layar (padat: Tugas/Perencana; lapang: Hasil/Kuis).
- [ ] Skala radius bertingkat (≥ 3 nilai) dan bayangan hanya pada lapisan melayang.
- [ ] Teks dan ilustrasi punya suara sendiri (§4.6–§4.7).
- [ ] Uji "tutup logo": jika logo ditutup, layar tetap dikenali sebagai produk ini (dari garis putus-putus, stabilo, tipografi).

---

## 6. Spesifikasi layar

Format ringkas per layar: **rute · data (endpoint) · struktur · aksi · state**. Semua layar: `lang="id"`, judul `h1` tunggal, kerangka (skeleton) sesuai bentuk data, state kosong/gagal/offline (§6.4), dan anotasi `data-ai-*` (§8).

### 6.1 Daftar layar

| Layar                   | Rute                                | Data (backend)                                                           | Struktur & aksi utama                                                                                                            |
| ----------------------- | ----------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Masuk / Daftar          | `/masuk`, `/daftar`                 | Better Auth (`/api/auth/*`)                                              | Dua kolom; tab Masuk/Daftar; "Masuk dengan SSO Kampus"; validasi inline; tautan lupa sandi                                       |
| Lupa & atur ulang sandi | `/lupa-sandi`, `/atur-ulang-sandi`  | auth reset                                                               | Satu bidang; pesan sukses netral (tidak membocorkan keberadaan akun)                                                             |
| SSO Kampus              | `/sso`                              | `GET /institutions/lookup`                                               | Pencarian institusi (combobox), lalu pengalihan SSO                                                                              |
| Onboarding 1–3          | `/onboarding/1..3`                  | `PUT /me/onboarding/steps/{n}`, `POST …/complete`                        | Langkah 1 profil; 2 tujuan (pilihan ganda stabilo; **Lewati**); 3 hari/durasi/waktu/pengingat; bilah langkah                     |
| **Dasbor**              | `/dasbor`                           | `GET /dashboard`                                                         | Garis waktu Hari ini, rak Lanjutkan, tenggat, kemajuan, aktivitas AI, saran; **Mulai Ruang Kerja AI**                            |
| **Pustaka Materi**      | `/pustaka`                          | `GET /materials`, `/materials/summary`, `/courses`                       | Chip mata kuliah; tabel padat/kartu; **status bertahap** (opt U09); ringkasan pustaka; unggah; **Pakai di Ruang Kerja AI**       |
| Detail materi           | `/pustaka/[id]`                     | `GET /materials/{id}`, `/preview-url`                                    | Pratinjau PDF (pdf.js) + panel detail; DOCX/PPTX = unduh                                                                         |
| **Ruang Kerja AI**      | `/ruang-kerja`                      | `GET /workflow-templates`, `/agents`, `POST /workflow-runs`              | Tujuan (textarea), pilih materi/unggah, jenis keluaran, agen aktif (toggle), opsi (jumlah soal, hari rencana), **Susun rencana** |
| Tinjau rencana          | `/ruang-kerja/rencana/[runId]`      | `GET /workflow-runs/{id}`, `PATCH …/plan`, `POST …/approve`              | Stepper langkah+agen **bergaris putus-putus**; hapus langkah; ringkasan; **Setujui & Jalankan**; Batalkan                        |
| Alur berjalan           | `/ruang-kerja/berjalan/[runId]`     | SSE `…/events`, `pause/resume/cancel`                                    | Progres, log aktivitas (garis waktu), Jeda/Hentikan                                                                              |
| **Hasil**               | `/ruang-kerja/hasil/[runId]`        | `GET …/results`, `POST …/save`, `review-flags`                           | Lima hasil (Lihat/Ubah/Buat ulang/Ekspor — sesuai `actions` server); antrean tinjauan; **Simpan semua hasil**                    |
| Catatan & Ringkasan     | `/catatan`, `/catatan/[id]`         | `GET /artifacts`                                                         | Mode baca, versi, sitasi                                                                                                         |
| **Perencana Belajar**   | `/perencana`, `/perencana/[planId]` | `GET /study-plans/{id}`, `/study-sessions`, `POST …/approve`             | Grid minggu; seret sesi; garis batas harian; flag; **Setujui & Tambahkan ke Kalender**                                           |
| **Tugas & Tenggat**     | `/tugas`                            | `GET /tasks`, `/tasks/summary`, `POST /tasks`                            | Tab (Semua/Segera/Dari rencana/Selesai); kelompok; **tambah cepat**; Tambah Tugas/Tenggat; ringkasan "Minggu ini"                |
| Kuis & Latihan          | `/kuis`, `/kuis/[id]`               | `GET /quizzes`, attempts                                                 | Daftar kuis; kartu satu soal; umpan balik; hasil                                                                                 |
| Agen AI                 | `/agen`                             | `GET /agents`, `PATCH …/settings`, `…/executions`                        | Kartu agen + diagram alir; toggle (agen wajib terkunci); riwayat eksekusi                                                        |
| Riwayat                 | `/riwayat`                          | `GET /workflow-runs`, `/stats`                                           | Split view; filter status; **Bersihkan Riwayat** (konfirmasi)                                                                    |
| Notifikasi              | `/notifikasi`                       | `GET /notifications`                                                     | Tab; Baru/Sebelumnya; tandai dibaca; atur notifikasi                                                                             |
| Hasil pencarian         | `/cari?q=`                          | `GET /search`                                                            | Hasil bergrup + potongan bertanda (segmen `{text,hit}`, **bukan HTML**)                                                          |
| Profil                  | `/profil`                           | `GET/PATCH /me/profile`, `/preferences`                                  | Data pribadi, tujuan, preferensi belajar                                                                                         |
| Pengaturan              | `/pengaturan`                       | `GET/PATCH /me/settings`, `/notification-preferences`, `DELETE /me/data` | Alur kerja AI, tampilan & bahasa, privasi & data, akun; **bagian terlindung bertanda**                                           |
| Panel Asisten AI        | global                              | `/assistant/*`                                                           | Lihat §8                                                                                                                         |

### 6.2 Wireframe kunci (ASCII)

**Dasbor (desktop)**

```
┌rail┬────────────────────────────────────────────────────────────────┬─catatan asisten─┐
│    │ Selamat pagi, Alex. 2 tugas jatuh tempo besok.     [Mulai Ruang Kerja AI]│ ┆ Buat rencana    │
│    │                                                                  │ ┆ revisi 3 hari   │
│    │ ┌ Lanjutkan ─────────────────────────┐ ┌ Cakrawala tenggat (14 hari) ─────────┐│ ┆ untuk Pert. 03  │
│    │ │ Jaringan Komputer — Kuis  6/10 ▶   │ │ ──●──────●────●───────────────────── ││ ┆ [Buat] [Abaikan]│
│    │ └────────────────────────────────────┘ └──────────────────────────────────────┘│                 │
│    │ HARI INI (garis waktu)               │ Minggu ini                              │ ┆ 2 item perlu    │
│    │ 08.00 ▓▓▓ Tinjau Pertemuan 03  selesai│  Jam 12,5  ▂▃▅▂▆▇▁   target ◯ 68%      │ ┆ Anda tinjau     │
│    │ 11.00 ▒▒▒ Latihan normalisasi  berjalan│ Konsistensi 12 mgg  ▫▪▪▫▪▪▪▫▪▫▪▪       │ └─────────────────┘
│    │ 15.30 ┄┄┄ Catatan Minggu 05     usulan │ Baru diunggah: Normalisasi.pdf  Siap     │
└────┴──────────────────────────────────────┴──────────────────────────────────────────┘
(┄ = garis putus-putus: usulan belum disetujui)
```

**Tugas & Tenggat**

```
Tugas & Tenggat                                                   [+ Tambah Tugas] [+ Tambah Tenggat]
[ Tambah cepat: "laporan lab jumat 17.00"  → pratinjau: Laporan lab · Jum 27 Nov 17.00 ]  ⏎
Semua(6)  Segera(2)  Dari rencana(2)  Selesai(1)             Tampilan: ▤ daftar  ▥ papan
─ Segera jatuh tempo ────────────────────────────────────────────────────────────────────────
 ☐ Kumpulkan laporan lab Jaringan Komputer   Tugas · Sen 28 Okt   ▒tinggi▒   [Ubah]
 ☐ Selesaikan latihan soal 1–5               Revisi · Sel 27 Okt  ▒tinggi▒   [Ubah]  ┄ dari rencana
─ Minggu ini ────────────────────────────────────────────────────────────────────────────────
 ☐ Periksa soal kuis lemah 7 …
```

**Perencana (grid minggu)**

```
Rencana revisi Jaringan Komputer   [Draf — menunggu persetujuan]   [Setujui & Tambahkan ke Kalender]
        Sen 26      Sel 27      Rab 28 ⚠ melebihi batas 2 jam
 08.00 ┆Tinjau OSI ┆            ┆Revisi routing┆
 09.00 ┆ (45 mnt)  ┆Kuis 1–5    ┆ (60)         ┆   ← blok bergaris putus-putus = usulan
 10.00 ┆───────────┆ (30)       ┆Kuis simulasi ┆
 ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ batas harian 2 jam (garis tegas) ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─
Ringkasan: 7 sesi · 7 j 10 m · [Ubah Sesi]
```

**Tinjau rencana (Ruang Kerja AI)**

```
Tinjau rencana alur kerja Anda           [Usulan]
┌┄┄┄ 1  Agen Riset      Membaca dokumen sumber ┄┄┄┄┄┄┄┄┄┄┄ [Hapus] ┄┐
├┄┄┄ 2  Agen Analisis   Ekstrak konsep kunci ┄┄┄┄┄┄┄┄┄┄┄┄┄ [Hapus] ┄┤
├┄┄┄ 3  Agen Asisten    Buat ringkasan  ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ [Hapus] ┄┤
└┄┄┄ 7  Tinjauan Kualitas  Wajib — tidak dapat dihapus ┄┄┄┄┄┄┄┄┄┄┄┄┄┘
Ringkasan: 7 langkah · 6 agen · ±4 mnt            [Setujui & Jalankan]  [Ubah rencana]  [Batalkan]
```

**Kartu konfirmasi di panel asisten**

```
┌┄┄ Hapus 3 tugas berikut? ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┐   (garis putus-putus = belum dijalankan)
│ ☑ Latihan normalisasi · selesai        │
│ ☑ Baca slide Pertemuan 03 · selesai    │
│ ☑ Rangkuman bab 2 · selesai            │
│ Masih bisa dipulihkan 30 hari. 9:41 ⏱  │
│ [Ya, hapus 3 item]      [Batal]        │
└┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┘
```

### 6.3 Aturan perilaku lintas-layar

- **Aksi utama tunggal** per area (AS-28). Aksi destruktif memakai kontrol sekunder + konfirmasi.
- **URL mencerminkan state** (filter, tab, urutan, `?q=`); bisa di-_deep link_ dan dipulihkan (S6).
- **Kemajuan nyata:** unggah (tahap + persen), alur kerja (SSE), tanpa progres palsu.
- **Konfirmasi dengan konsekuensi:** tampilkan jumlah dan dapat/tidak dapat dipulihkan.
- **Hasil `actions` dari server otoritatif:** tombol hanya muncul bila ada pada daftar `actions`.
- **Optimistik** hanya untuk aksi tulis berisiko rendah (centang tugas, tandai dibaca); sisanya menunggu server.

### 6.4 State lintas-layar

| State               | Tampilan                                                      | Teks (contoh)                                               |
| ------------------- | ------------------------------------------------------------- | ----------------------------------------------------------- |
| Memuat              | Kerangka sesuai bentuk data (bukan spinner penuh)             | —                                                           |
| Kosong              | Ilustrasi SVG notebook + satu aksi                            | "Belum ada materi. Unggah PDF, DOCX, atau MD pertama Anda." |
| Gagal data          | Pesan dari katalog error + **Coba lagi** + kode referensi     | "Tidak dapat memuat tugas. Kode referensi: a1b2c3d4."       |
| Unggahan gagal      | Alasan dari `failure.message` + **Coba lagi** (`reprocess`)   | "PDF ini berisi gambar tanpa teks yang dapat dibaca."       |
| Alur kerja terhenti | "Alur kerja terhenti sementara" + `reference` + **Coba lagi** | —                                                           |
| Offline             | Bilah tipis + fitur tulis dinonaktifkan                       | "Anda sedang offline."                                      |
| 404                 | Ilustrasi + tautan ke Dasbor                                  | "Halaman tidak ditemukan."                                  |
| Mode uji            | Banner permanen (B16) + peringatan di unggah/composer (B17)   | "Mode uji: aplikasi ini memakai model AI gratis…"           |

---

## 7. Sistem komponen, integrasi, aksesibilitas, performa

### 7.1 Komponen & aturan arsitektur

**Primitif (shadcn/Radix, disesuaikan ke token §4.3):** Button, Input, Textarea, Select/Combobox, Checkbox, Switch, RadioGroup, Tabs, Dialog, Sheet, Popover, Tooltip, Toast, Command (palet perintah), Table, Skeleton.

**Komponen domain:**

| Komponen                                                                                   | Fungsi                                                                                              |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `DraftFrame`                                                                               | Pembungkus **garis putus-putus** untuk apa pun yang berstatus usulan/draf (+ label "Draf"/"Usulan") |
| `Highlight` (stabilo)                                                                      | Penanda `kuning/jambu/hijau` dengan teks tinta + label; satu-satunya pemakai warna stabilo          |
| `MarginNote`                                                                               | Catatan asisten bergaris tosca di gutter                                                            |
| `TaskRow`, `SessionBlock`, `MaterialRow`, `ArtifactCard`                                   | Entitas inti (membawa `data-ai-*`)                                                                  |
| `PlanStepper`, `AgentNode`, `RunTimeline`, `ProgressLine`                                  | Alur kerja                                                                                          |
| `ReviewFlagItem`, `CitationChip`                                                           | Tinjauan & sitasi                                                                                   |
| `DeadlineHorizon`, `TargetRing`, `ConsistencyHeatmap`, `Sparkline`, `DotMatrix`, `LoadBar` | Visualisasi data (§5.4)                                                                             |
| `QuizCard`                                                                                 | Kartu satu soal                                                                                     |
| `EmptyState`, `ErrorState`, `OfflineBar`                                                   | State                                                                                               |
| `AssistantPanel` + bagian pesan                                                            | §8.2                                                                                                |

**Aturan komposisi (S6 `composition-patterns`):** hindari prop boolean berlipat (`isCompact`, `isDraft`, …) → pakai varian eksplisit atau komponen majemuk (`Task.Root/Title/Meta/Actions`); angkat state ke penyedia terdekat; komponen presentasional murni terpisah dari pengambilan data; satu sumber teks (`copy/id.ts`).

Contoh `TaskRow` (menyertakan kontrak AI):

```tsx
<li data-ai-entity="task" data-ai-id={task.id}>
  <Task.Root status={task.status}>
    <Checkbox
      aria-label={`Tandai selesai: ${task.title}`}
      data-ai-field="task.status"
    />
    <Task.Title>{task.title}</Task.Title>
    <Task.Meta kind={task.kind} dueAt={task.due_at} />
    {task.priority === "high" && <Highlight tone="kuning">Tinggi</Highlight>}
    <Button variant="ghost" aria-label={`Ubah tugas: ${task.title}`}>
      Ubah
    </Button>
    <Button
      variant="ghost"
      data-ai-risk="destructive"
      aria-label={`Hapus tugas: ${task.title}`}
    >
      Hapus
    </Button>
  </Task.Root>
</li>
```

### 7.2 Data, state, dan integrasi backend

| Topik       | Aturan                                                                                                                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Kunci query | Per entitas (asisten §13.4): `tasks`, `sessions`, `plans`, `materials`, `artifacts`, `quizzes`, `notifications`, `runs`, `courses`, `dashboard`. Setelah `data-entity-changed` → invalidasi kunci terkait + `router.refresh()` |
| Klien API   | Satu modul `src/ui/api` memakai tipe/Zod dari `src/shared`; menerjemahkan **katalog error** (backend §8.0) ke teks Indonesia; menyertakan `request_id` pada pesan galat                                                        |
| Idempoten   | `Idempotency-Key` pada `POST /workflow-runs`, `/materials/uploads`, `/artifacts/{id}/regenerate`                                                                                                                               |
| Unggah      | `POST uploads` → PUT presigned dengan progres (XHR/fetch stream) → `POST complete`; unggah paralel ≤ 3; tampilkan tahap (`processing_stage`) & `embedding_status` (opt §9); tolak sisi klien bila bukan PDF/DOCX/MD di chat    |
| SSE         | `EventSource`-setara dengan `Last-Event-ID`; satu langganan per `runId`; tutup di event terminal; fallback polling JSON                                                                                                        |
| Paginasi    | Kursor opak; "Muat lagi"/infinite scroll terkontrol; daftar > 100 divirtualisasi                                                                                                                                               |
| Form        | `react-hook-form` + Zod; pesan error dekat bidang; `autocomplete` tepat; jangan blok tempel                                                                                                                                    |
| Optimistik  | Hanya aksi berisiko rendah; rollback + toast bila gagal                                                                                                                                                                        |
| ETag        | Gunakan `If-None-Match` untuk dasbor/daftar (opt X02)                                                                                                                                                                          |

### 7.3 Aksesibilitas (WCAG 2.2 AA)

- **Semantik:** `button`/`a`/`input` sungguhan (bukan `div` yang diklik); landmark `header/nav/main/aside`; hirarki heading berurutan.
- **Nama aksesibel** untuk semua kontrol (termasuk ikon saja); ini juga kebutuhan Asisten AI.
- **Fokus:** `:focus-visible` cincin 2 px; urutan tab logis; jebakan fokus pada modal/sheet; kembalikan fokus saat tutup.
- **Keyboard:** semua aksi dapat dilakukan tanpa mouse; `Esc` menutup; palet perintah `Ctrl/⌘+K`; seret-lepas Perencana punya alternatif keyboard (tombol "Pindahkan").
- **ARIA:** stepper (`aria-current="step"`), tab (`role=tablist`), daftar pesan asisten `role="log"` + `aria-live="polite"`, progres (`role=progressbar` + nilai), dialog (`role=dialog` + `aria-modal`).
- **Warna:** kontras teks ≥ 4,5:1, grafis ≥ 3:1; makna tak hanya lewat warna (§4.8).
- **Gerak:** `prefers-reduced-motion` dihormati.
- **Sentuh:** target ≥ 44 px; jarak antar-target memadai.
- **Bahasa:** `<html lang="id">`; label pembaca layar dalam Indonesia.

### 7.4 Performa (anggaran)

| Metrik           | Anggaran (ponsel menengah, 4G)                        |
| ---------------- | ----------------------------------------------------- |
| LCP              | ≤ 2,5 dtk                                             |
| INP              | ≤ 200 ms                                              |
| CLS              | ≤ 0,1                                                 |
| JS awal per rute | ≤ 180 KB gzip (tanpa panel asisten, grafik, markdown) |
| Font             | Subset Latin, `display: swap`, maksimal 3 keluarga    |
| Daftar panjang   | Virtualisasi > 100 baris                              |

Teknik: _streaming SSR_ + Suspense untuk dasbor; hindari _waterfall_ data (S6 `react-best-practices`); `lazy` untuk `AssistantPanel`, grafik, renderer markdown, pdf.js; `next/image` dengan dimensi; `preconnect` ke S3 untuk pratinjau; kurangi render ulang (state lokal, memoization seperlunya); `useChat` dengan _throttle_ render (opt X01).

### 7.5 Responsif & tema

- Titik putus: 360 / 768 / 1024 / 1280 / 1536. Seluler dahulu.
- Tema terang & gelap lewat token + `color-scheme`; `theme-color` meta; pengguna dapat memilih `Terang/Gelap/Sistem` (`user_settings.theme`).
- _Container queries_ untuk komponen yang hidup di gutter/panel dengan lebar berbeda.

### 7.6 Teks, format, dan i18n

- Semua string di `src/ui/copy/id.ts` (termasuk teks baku asisten B1–B17). Tidak ada string UI di dalam komponen.
- `Intl.DateTimeFormat('id-ID', { timeZone })`, `Intl.NumberFormat('id-ID')`; angka tabular; zona waktu pengguna (`profiles.timezone`, default Asia/Jakarta, label "WIB").
- Format tanggal ringkas: "Sab, 21 Nov 2026 · 09.00 WIB".

### 7.7 Struktur folder frontend

```
src/
├─ app/(auth)/{masuk,daftar,lupa-sandi,atur-ulang-sandi,sso}/page.tsx
├─ app/(onboarding)/onboarding/[langkah]/page.tsx
├─ app/(app)/{dasbor,pustaka,ruang-kerja,catatan,perencana,tugas,kuis,agen,riwayat,notifikasi,cari,profil,pengaturan}/…
├─ ui/
│  ├─ tokens/ (tokens.css, tailwind.preset.ts)
│  ├─ primitives/ (shadcn disesuaikan)
│  ├─ domain/ (Task, Session, Material, Artifact, PlanStepper, …)
│  ├─ charts/ (DeadlineHorizon, TargetRing, ConsistencyHeatmap, …)
│  ├─ states/ (EmptyState, ErrorState, OfflineBar) + illustrations/*.svg
│  ├─ assistant/ (AssistantPanel, parts/*, bridge/*)   # lihat asisten §4
│  ├─ api/  copy/id.ts  hooks/
├─ shared/  (DTO + Zod dari backend)
└─ …
```

---

## 8. Kontrak dengan Asisten AI & UI Bridge

### 8.1 Konvensi `data-ai-*` (wajib; asisten §5.4)

| Atribut                         | Dipasang di                                                                                                                       | Catatan                             |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `data-ai-entity` + `data-ai-id` | Baris/kartu/item entitas (`task, study_session, study_plan, material, artifact, quiz, course, notification, workflow_run, agent`) | Menghubungkan elemen UI ↔ entitas   |
| `data-ai-field`                 | **Semua input** pada form entitas (mis. `task.title`, `task.due`, `task.kind`)                                                    | Dibutuhkan `ui_form_fill` (opt §7)  |
| `data-ai-name`                  | Elemen dengan label visual tidak jelas                                                                                            | Cadangan nama aksesibel             |
| `data-ai-risk="destructive"`    | Tombol Hapus, Bersihkan Riwayat, Hentikan/Batalkan Alur Kerja                                                                     | Klik oleh AI butuh kartu izin klien |
| `data-ai-risk="protected"`      | **Kontrol terlindung**                                                                                                            | AI tidak boleh menyentuh            |
| `data-ai-hide`                  | Panel asisten sendiri, data sensitif                                                                                              | Keluar dari snapshot                |

**Kontrol terlindung yang wajib bertanda `protected`:** Keluar; Hapus semua data saya; toggle "Minta persetujuan sebelum…", "Gunakan hanya materi yang saya unggah", "Simpan riwayat alur kerja saya", "Bagikan data penggunaan anonim", toggle `assistant_*`; semua input kata sandi dan alur reset; pengaturan SSO; buat/rotasi feed kalender; seluruh area Akun di Pengaturan.

### 8.2 Panel Asisten AI (komponen & visual)

| Bagian          | Komponen                                                                 | Visual                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Teks            | `TextPart` (markdown aman; `[cN]` → `CitationChip`)                      | Teks asisten di kolom sempit; catatan asisten memakai **tosca** (bukan ungu/gradien)                                                      |
| Aksi sukses     | `ActionCard`                                                             | Garis **solid** tosca + ringkasan server + **Lihat** + **Batalkan**                                                                       |
| Konfirmasi      | `ConfirmCard`                                                            | Garis **putus-putus** (belum dijalankan), daftar centang, hitung mundur, tombol "Ya, … N item"/"Batal" — Enter **bukan** default otomatis |
| Gerbang rencana | `PlanCard` → `ProgressCard` → `ResultsCard`/`FlagCard`                   | Rencana bergaris putus-putus; setelah disetujui menjadi solid                                                                             |
| Pertanyaan      | `AskUser`                                                                | Tombol pilihan                                                                                                                            |
| Aksi UI         | `UiActionBar` + bilah melayang "Asisten sedang bekerja · Hentikan (Esc)" | Cincin sorot pada elemen target                                                                                                           |
| Penolakan scope | `ScopeRefusal`                                                           | Netral (bukan merah) + 3 chip                                                                                                             |
| Mode uji        | Banner B16 + peringatan B17                                              | —                                                                                                                                         |

Perilaku wajib: `role="log"`/`aria-live`, fokus ke composer saat dibuka, `Esc` menghentikan giliran, daftar pesan tervirtualisasi, panel tidak ikut di snapshot (`data-ai-hide`), seluler = _sheet_ penuh.

### 8.3 HTML yang ramah snapshot (hemat token, opt §7)

- Pakai elemen **semantik asli**; hindari `div` yang berperan tombol.
- Ikon saja → wajib `aria-label`.
- Baris entitas menggabungkan judul, meta, dan aksinya dalam **satu** elemen (`li`/`tr`) agar snapshot ringkas.
- Hindari elemen tersembunyi ganda (duplikat mobile/desktop di DOM): render salah satu.
- Daftar virtual: sertakan `aria-rowcount`/posisi; kunci DOM **stabil** agar ref stabil (opt B05).
- Modal: `role="dialog"` + `aria-modal="true"` + judul.
- `usePageContext('filter', {...})` untuk state non-DOM (filter aktif, tab, tampilan).

---

## 9. Prompt generate frontend

### 9.1 Prompt Utama Frontend (tempel sekali di awal sesi)

```text
PERAN
Kamu adalah seorang design lead + frontend engineer senior yang membangun antarmuka "AI Study Partner" —
aplikasi belajar untuk mahasiswa Indonesia dengan copilot AI (chat yang bisa membaca halaman, membuat/mengubah/menghapus data,
dan menjalankan alur kerja 6 agen). Kamu BUKAN sedang membuat "satu lagi dasbor SaaS generik".

SUMBER KEBENARAN (baca semuanya sebelum menulis kode)
docs/frontend-spec.md (ini), docs/backend-spec.md, docs/assistant-spec.md, docs/qa-playbook.md, docs/optimization-playbook.md.
docs/PRODUCT.md dan docs/DESIGN.md (buat di Fase F0 bila belum ada — templat di Lampiran B).

IDENTITAS DESAIN (wajib, lihat §4)
Konsep "Kertas & Stabilo": garis tinta solid = milik pengguna/disetujui; GARIS PUTUS-PUTUS = usulan AI yang belum disetujui (prinsip persetujuan manusia);
stabilo kuning/jambu/hijau = perhatian/terlambat/selesai (selalu + label, tak pernah warna saja); tosca = suara/catatan asisten.
Token warna/tipografi/bentuk ada di §4.3 dan Lampiran A — PAKAI TOKEN, jangan menebak warna baru.

ATURAN EMAS
1. TIDAK ADA DATA DUMMY. Semua layar memakai API sungguhan (backend §8, asisten §9). Lorem ipsum/nama contoh hanya di fixture/Storybook.
2. STRUKTUR LAYAR DARI SPESIFIKASI (§6), LAPISAN VISUAL DARI ARAH DESAIN (§4) + VARIASI POLA (§5.5). Jangan mengulang pola yang sama di layar berurutan.
3. ANTI-SLOP WAJIB (§3): sebelum selesai satu layar, jalankan prompt kritik §9.3.4 dan perbaiki SEMUA temuan AS-01..AS-30 yang relevan.
4. SETIAP LAYAR: rencana dulu (brief dua tahap S1 + `shape` ala Impeccable) → tinjau terhadap brief → baru kode. Jangan langsung menulis JSX dari nol tanpa rencana.
5. AKSESIBILITAS & PERFORMA bukan opsional (§7.3, §7.4): nama aksesibel, fokus terlihat, kontras, prefers-reduced-motion, anggaran bundel.
6. KONTRAK AI WAJIB di setiap elemen entitas/form/kontrol (§8): data-ai-entity/id/field/risk/hide, nama aksesibel pada SEMUA kontrol (termasuk ikon saja).
   Kontrol terlindung (daftar §8.1) WAJIB data-ai-risk="protected".
7. TIDAK ADA PLACEHOLDER/TODO/potongan kode. Jika suatu bagian butuh data yang belum ada endpoint-nya, buat dengan data kosong yang valid dan catat di laporan — jangan mengarang data.
8. Ikuti katalog error & state (backend §8.0, §6.4 berkas ini) — pesan Indonesia, bukan "Oops" generik.
9. Tulis sesuai struktur folder §7.7 dan komponen §7.1 (compound components, bukan prop boolean berlipat).
10. Selesai satu layar = jalankan audit teknis §9.3.5 (aksesibilitas + performa + aturan React) sebelum lanjut ke layar berikutnya.

CARA KERJA (per layar/fitur)
1) RENCANA: tulis 4-6 warna dari token, pasangan font dari §4.3, wireframe ASCII, 3-5 prinsip khusus layar ini, dial VARIANCE/MOTION/DENSITY (§2.3).
2) TINJAU rencana terhadap PRODUCT.md/DESIGN.md dan §5.5 (pola & elemen penanda khas layar ini).
3) BANGUN kode lengkap (komponen + data fetching + state kosong/gagal + data-ai-*).
4) KRITIK anti-slop (§9.3.4) — perbaiki sampai bersih.
5) AUDIT teknis (§9.3.5) — perbaiki sampai lulus.
6) Laporkan: ringkasan keputusan desain, daftar AS yang ditemukan+diperbaiki, hasil audit, screenshot/deskripsi (bila ada alat tangkap layar).

Mulai dengan FASE F0 (§9.2).
```

### 9.2 Prompt per fase

#### F0 — Fondasi desain

```text
Kerjakan FASE F0: §1.3 (stack), §2.9 (tumpukan skill), §4 (arah desain), Lampiran A & B.
1) Buat docs/PRODUCT.md dan docs/DESIGN.md dari templat Lampiran B, isi dengan konteks produk ini (jangan generik).
2) Terjemahkan §4.3 menjadi token nyata: tailwind.config / tokens.css (terang & gelap), font via next/font, skala spasi & radius.
3) Bangun primitif komponen (shadcn disesuaikan ke token) dan komponen domain dasar: DraftFrame, Highlight, MarginNote (§7.1).
4) Siapkan src/ui/copy/id.ts dengan teks baku (termasuk Lampiran B asisten B1-B17) dan daftar frasa terlarang (qa/forbidden-copy.txt).
5) Siapkan scripts/fe-lint-slop.ts (§3.2) dan pasang di CI.
DoD: docs/design-system.md berisi hasil "mesin" S3 (gaya/palet/font/pola/anti-pola) yang SELARAS dengan §4; token terpasang dan dipakai di satu halaman contoh; fe:lint-slop berjalan.
```

#### F1 — Auth & Onboarding

```text
Kerjakan FASE F1: §6.1 (Masuk/Daftar/Lupa sandi/SSO/Onboarding 1-3).
Ikuti alur backend §8.1-§8.2. Terapkan dial VARIANCE=7 (§2.3). Onboarding: pilihan goal sebagai Highlight yang bisa disorot (bukan kartu generik).
Jalankan kritik anti-slop & audit a11y/performa untuk setiap layar sebelum lanjut.
DoD: alur daftar->verifikasi->onboarding->Dasbor berfungsi end-to-end melawan backend sungguhan; 0 pelanggaran AS keras; axe 0 pelanggaran serius.
```

#### F2 — Dasbor & Pustaka Materi

```text
Kerjakan FASE F2: §6.1, §5.5 (pola P-01/P-02/P-04 untuk Dasbor; P-11/P-20 untuk Pustaka), §7.2 (integrasi GET /dashboard, /materials).
Bangun minimal 4 jenis visualisasi berbeda (§5.4): DeadlineHorizon, TargetRing, ConsistencyHeatmap, Sparkline.
Unggah materi: validasi klien (format/ukuran), progres bertahap (processing_stage), status embedding (opt §9 OPT-U01) ditampilkan halus, bukan blocking.
DoD: Dasbor 100% data nyata; unggah PDF fixture sampai status Siap terlihat di UI; kritik+audit lulus; uji "tutup logo" (§5.7) lulus untuk kedua layar.
```

#### F3 — Ruang Kerja AI (rencana, berjalan, hasil)

```text
Kerjakan FASE F3: §6.1 (Ruang Kerja AI, Tinjau rencana, Alur berjalan, Hasil), §6.2 wireframe stepper, backend §9.1-§9.6.
PlanStepper WAJIB garis putus-putus untuk langkah yang belum disetujui -> solid setelah approve (DraftFrame). RunTimeline dari SSE real-time (asisten/backend §9.6).
ResultsCard: tombol HANYA sesuai field `actions` dari server (backend §8.4) - jangan menampilkan tombol yang tidak ada di actions.
DoD: alur penuh unggah->susun rencana->setujui->lihat progres->lihat hasil->simpan berfungsi; flag tinjauan tampil sebagai catatan (bukan alert merah polos); kritik+audit lulus.
```

#### F4 — Perencana, Tugas, Kuis

```text
Kerjakan FASE F4: §6.1, §5.5 (P-09 grid minggu; P-19 tambah cepat; P-15 kartu satu soal), backend §8.7-§8.9.
Perencana: grid minggu dengan dnd-kit (seret sesi + alternatif keyboard), garis batas harian horizontal, blok usulan bergaris putus-putus.
Tugas: kolom tambah cepat bahasa Indonesia (parse ke pratinjau tugas sebelum submit); kelompok Segera/Minggu ini/Mendatang/Selesai.
Kuis: kartu satu soal, umpan balik langsung, dot-matrix hasil di akhir.
DoD: approve rencana belajar membuat tugas (sesuai backend); tambah cepat mem-parsing minimal 10 contoh frasa tanggal Indonesia dengan benar; kritik+audit lulus.
```

#### F5 — Catatan, Agen, Riwayat, Notifikasi, Pencarian

```text
Kerjakan FASE F5: §6.1 sisanya, §5.5 (P-14 mode baca; P-10 split view; diagram alir agen), backend §8.5-§8.6, §8.10-§8.12.
Catatan & Ringkasan: mode baca serif, sitasi [cN] sebagai catatan pinggir yang membuka sumber.
Hasil pencarian: render snippet dari segmen {text,hit} server (JANGAN merender HTML mentah dari server - lihat backend §8.12).
DoD: semua layar ini 100% data nyata; snippet pencarian aman dari XSS (uji manual string <script>); kritik+audit lulus.
```

#### F6 — Profil, Pengaturan, Panel Asisten AI, UI Bridge

```text
Kerjakan FASE F6: §6.1 (Profil, Pengaturan), §8 (kontrak AI penuh), asisten §13.
Pengaturan: tandai SEMUA kontrol terlindung dengan data-ai-risk="protected" (daftar §8.1) - ini kritis untuk keamanan asisten (asisten §7.8, I3).
Bangun AssistantPanel lengkap (semua bagian pesan §8.2) dan ROLLOUT data-ai-* + data-ai-field ke SEMUA layar F1-F5 (audit ulang, jangan lewatkan satu pun).
DoD: pemindai data-ai (QA AFE-T07) lulus di seluruh aplikasi; panel asisten berfungsi end-to-end dengan backend sungguhan (chat, konfirmasi, UI Bridge dasar);
tombol destruktif tanpa kecuali bertanda data-ai-risk="destructive".
```

#### F7 — Poles, state tepi, audit penuh

```text
Kerjakan FASE F7: §6.4 (semua state), §9.3.5 (audit teknis penuh), §10 (gerbang QA).
Jalankan `normalize` (selaraskan semua layar dengan design-system.md), `polish`, `harden` (state gagal/kosong/offline untuk SEMUA layar, bukan hanya yang utama).
Jalankan web-design-guidelines (S6) dan react-best-practices di SELURUH src/ui, perbaiki semua temuan kritis dan tinggi.
Jalankan Lighthouse (mobile) di 5 rute terberat; penuhi anggaran §7.4.
DoD: 0 pelanggaran AS keras di seluruh aplikasi; axe 0 kritis/serius di seluruh rute; Lighthouse sesuai anggaran; checklist §5.7 dan §10.2 lulus semua.
```

### 9.3 Prompt siap pakai (potong-tempel)

#### 9.3.1 Brief desain satu layar (S1 dua tahap + Impeccable `shape`)

```text
Rancang layar "<nama layar>" untuk AI Study Partner (lihat docs/frontend-spec.md §6 untuk data & aksi; §4 untuk identitas; §5.5 untuk pola yang ditugaskan).
TAHAP 1 - RENCANA (jangan menulis kode dulu):
- 4-6 warna dari token §4.3 yang dipakai di layar ini dan perannya.
- Pasangan font dari §4.3 dan di mana dipakai (UI vs bacaan panjang).
- Wireframe ASCII tata letak (desktop + seluler).
- Pola utama dari §5.5 dan SATU elemen paling berkesan di layar ini.
- Dial DESIGN_VARIANCE/MOTION_INTENSITY/VISUAL_DENSITY (0-10) dan alasannya.
- 3-5 prinsip khusus layar ini (bukan prinsip umum).
TAHAP 2 - TINJAU: periksa rencana terhadap docs/PRODUCT.md, docs/DESIGN.md, dan larangan §3 (AS-01..AS-30). Revisi bila ada yang berisiko slop.
Setelah aku setujui rencana (atau jika diminta lanjut otomatis), tulis kode lengkap (data-ai-*, state kosong/gagal, a11y) mengikuti §7.
```

#### 9.3.2 Rancang ulang layar yang sudah ada (S2 `redesign-skill`)

```text
Audit layar "<nama>" yang sudah ada: identifikasi masalah hirarki visual, kepadatan, tipografi, dan kepatuhan terhadap docs/frontend-spec.md §4-§5.
Jangan langsung mengubah kode. Tulis dulu: (a) 3 masalah hirarki terbesar, (b) pola §5.5 yang seharusnya dipakai tapi belum, (c) rencana perbaikan.
Setelah itu terapkan perbaikan secara bertahap, jalankan kritik anti-slop (§9.3.4) di akhir.
```

#### 9.3.3 Buat satu komponen visualisasi data

```text
Buat komponen <ConsistencyHeatmap|TargetRing|DeadlineHorizon|Sparkline|DotMatrix|LoadBar> sesuai §5.4 dan §7.1.
Data: <bentuk data dari endpoint terkait>. Wajib: label teks (bukan warna saja), accessible name, dukung tema terang/gelap dari token §4.3,
hormati prefers-reduced-motion, dan JANGAN memakai warna stabilo merah untuk hal yang bisa terasa "menghukum" pengguna (§5.2 catatan Duolingo).
```

#### 9.3.4 Kritik anti-slop (sama dengan §3.3, dirujuk di sini untuk kenyamanan)

```text
Kritik antarmuka yang baru kamu bangun (layar: <nama>) dengan mata editor yang kejam.
1) "Apa yang membuat ini terlihat jelas buatan AI?" - periksa AS-01..AS-30 (docs/frontend-spec.md §3.1) satu per satu, catat ID + lokasi.
2) Periksa makna garis putus-putus/stabilo/tosca dipakai dengan benar (§4.2).
3) Periksa variasi terhadap layar lain yang sudah dibangun - apakah ini salinan pola yang sama?
4) Sebutkan 3 keputusan yang memberi layar ini suara/karakter sendiri.
5) Daftar perbaikan terurut dampak -> TERAPKAN -> ulangi sampai bersih (maks 3 putaran). Jangan menambah hiasan untuk menutupi; kurangi dulu.
```

#### 9.3.5 Audit teknis (S6 + S4 `audit`)

```text
Audit teknis layar/komponen "<nama>":
1) Jalankan aturan web-design-guidelines (Vercel) yang relevan: aksesibilitas, fokus, formulir, animasi, tipografi, gambar, performa, state/URL, tema, sentuh, i18n.
   Laporkan temuan format berkas:baris, urutkan: kritis -> tinggi -> sedang -> rendah.
2) Jalankan aturan react-best-practices yang relevan (waterfall data, ukuran bundel, re-render, performa render).
3) Jalankan axe-core (aksesibilitas) dan laporkan pelanggaran per tingkat WCAG.
4) Periksa anggaran performa docs/frontend-spec.md §7.4.
5) Periksa kontrak AI (§8): semua kontrol punya nama aksesibel, entitas bertanda data-ai-*, kontrol terlindung bertanda protected.
PERBAIKI semua temuan kritis dan tinggi sebelum melapor selesai.
```

#### 9.3.6 Hasilkan sistem desain dari deskripsi produk (S3 UI UX Pro Max, gaya mesin pencari)

```text
Berperanlah sebagai mesin desain (meniru pendekatan UI UX Pro Max): untuk produk "AI Study Partner - aplikasi belajar mahasiswa Indonesia dengan
copilot AI yang perlu persetujuan manusia", jalankan pencarian paralel di 5 domain dan laporkan 2-3 kandidat teratas per domain + alasan:
(1) jenis produk & ekspektasi UX bawaannya, (2) gaya UI yang cocok (dari keluarga: minimalism, bento grid, soft UI, AI-native UI, inclusive/accessible design - HINDARI vaporwave/memphis/gradien ungu sebagai penanda AI),
(3) palet warna (harus kompatibel dengan docs/frontend-spec.md §4.3, bukan menggantikannya), (4) pasangan font Google Fonts yang cocok dengan §4.3,
(5) 15-25 jenis visualisasi data yang relevan untuk dasbor belajar (lihat §5.4 sebagai titik awal, tambahkan yang terlewat).
Keluarkan juga DAFTAR ANTI-POLA khusus aplikasi edukasi (mis. jangan menghukum lewat warna, jangan gamifikasi berlebihan).
Simpan hasilnya ke docs/design-system.md.
```

#### 9.3.7 Normalisasi lintas layar (S4 `normalize`)

```text
Bandingkan SEMUA layar yang sudah dibangun (daftar: docs/frontend-spec.md §6.1) untuk konsistensi: token warna/spasi/radius, pola tombol utama,
gaya kartu/tabel, teks aksi (harus sama persis untuk aksi yang sama, mis. "Simpan semua hasil" selalu sama), penempatan state kosong/gagal.
Laporkan inkonsistensi (berkas:baris) dan perbaiki agar seragam DENGAN TETAP MENJAGA variasi pola per layar (§5.5) - normalisasi token, bukan penyeragaman tata letak.
```

#### 9.3.8 Buat ilustrasi state kosong (SVG, bukan stok)

```text
Buat ilustrasi SVG sederhana bertema "buku catatan" untuk state kosong halaman "<nama>" sesuai §4.7: garis tinta (--tinta) + satu bidang stabilo (--stabilo-*),
geometris, tanpa gradien/bayangan rumit, ukuran ~160x160, bekerja di tema terang & gelap (pakai currentColor/token), dan tetap jelas saat discale ke 96x96.
```

---

## 10. QA frontend & gerbang kualitas

### 10.1 Perluasan matriks QA (tambahkan ke `qa/manifest.yaml` dan `qa/cases/FE.md`)

| ID    | Fitur                                                                              | Cara cek                                                                             | Acuan               |
| ----- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------- |
| FE-01 | Token desain diterapkan konsisten (tanpa warna hex liar di luar token)             | grep hex di luar `tokens.css`; tinjauan                                              | §4.3                |
| FE-02 | Garis putus-putus dipakai tepat untuk semua entitas berstatus draf/usulan/proposed | tinjauan per status (`awaiting_plan_approval`, `proposed`, `draft`)                  | §4.2                |
| FE-03 | Tidak ada data dummy di produksi                                                   | grep nama contoh ("Alex Morgan", "Jaringan Komputer — Pertemuan 03" di luar fixture) | §1.1, AS-18         |
| FE-04 | `pnpm fe:lint-slop` hijau (AS keras)                                               | CI                                                                                   | §3.2                |
| FE-05 | Setiap layar punya pola §5.5 yang berbeda dari layar bertetangga                   | tinjauan manual (§5.7 checklist)                                                     | §5.5, §5.7          |
| FE-06 | `data-ai-entity/id/field` lengkap untuk 10 jenis entitas                           | pemindai (asisten QA `AFE-T07`)                                                      | §8.1                |
| FE-07 | Semua kontrol terlindung (daftar §8.1) bertanda `protected`                        | pemindai                                                                             | asisten I3          |
| FE-08 | Semua tombol destruktif bertanda `destructive`                                     | pemindai                                                                             | asisten I2          |
| FE-09 | axe-core: 0 pelanggaran kritis/serius di semua rute                                | CI Playwright+axe                                                                    | §7.3                |
| FE-10 | Lighthouse (mobile) memenuhi anggaran §7.4 di 5 rute terberat                      | CI                                                                                   | §7.4                |
| FE-11 | Kontras token (terang & gelap) ≥ AA                                                | alat kontras otomatis                                                                | §4.3                |
| FE-12 | `prefers-reduced-motion` dihormati di semua animasi bermakna                       | tinjauan + tes Playwright (media emulation)                                          | §4.3, §7.3          |
| FE-13 | State kosong/gagal/offline/404 ada untuk SEMUA layar berdata                       | tinjauan daftar §6.4 × §6.1                                                          | §6.4                |
| FE-14 | URL mencerminkan filter/tab (deep link bisa dipulihkan)                            | tes navigasi                                                                         | §6.3                |
| FE-15 | Snippet pencarian dirender dari segmen, bukan HTML mentah                          | tes XSS manual                                                                       | §6.1, backend §8.12 |
| FE-16 | ResultsCard hanya menampilkan tombol sesuai `actions` server                       | tes dengan run yang `actions`-nya dibatasi                                           | §6.1, backend §8.4  |
| FE-17 | Tambah cepat tugas mem-parsing ≥ 90% dari 20 frasa tanggal Indonesia uji           | set uji frasa (asisten QA §9.2 sebagai basis)                                        | §5.5 P-19           |
| FE-18 | Tidak ada frasa terlarang (AS-19..21) di seluruh copy                              | grep `qa/forbidden-copy.txt`                                                         | §3.2                |
| FE-19 | Panel asisten tidak ikut di snapshot UI Bridge (`data-ai-hide`)                    | tes bridge                                                                           | §8.2, asisten §5.4  |
| FE-20 | Uji "tutup logo" lulus untuk ≥ 80% layar utama                                     | tinjauan tim/pengguna                                                                | §5.7                |

### 10.2 Checklist rilis frontend (gabung ke QA Fase Q4)

- [ ] `pnpm fe:lint-slop`, axe, Lighthouse, `typecheck`, `lint`, `build` — semua hijau.
- [ ] Tidak ada data dummy di luar fixture/Storybook (FE-03).
- [ ] Semua kontrak AI terpasang di seluruh aplikasi, bukan hanya layar yang "penting" (FE-06/07/08).
- [ ] Setiap layar lulus kritik anti-slop (§3.3) minimal sekali, dicatat di `qa/evidence/fe/<layar>.md`.
- [ ] `docs/design-system.md`, `docs/PRODUCT.md`, `docs/DESIGN.md` sinkron dengan implementasi akhir.
- [ ] Checklist anti-monoton §5.7 lulus untuk seluruh aplikasi, bukan sampel.
- [ ] Mode uji (trial) menampilkan banner & peringatan sesuai backend §9.9e dan Lampiran B asisten.

---

## Lampiran A — Token desain (CSS, ringkas; lengkapi sesuai §4.3)

```css
:root {
  --kertas: #f4f6f2;
  --halaman: #ffffff;
  --tinta: #16213b;
  --tinta-redup: #4b5568;
  --biru-tinta: #27418f;
  --garis: #d5dad2;
  --stabilo-kuning: #ffe14d;
  --stabilo-jambu: #ff9eb7;
  --stabilo-hijau: #8be3b0;
  --tosca: #0b7a70;
  --tosca-terang: #0f9d8f;
  --bahaya: #b3261e;
  --r-data: 2px;
  --r-kontrol: 8px;
  --r-panel: 14px;
  --r-pil: 999px;
  --sp-1: 4px;
  --sp-2: 8px;
  --sp-3: 12px;
  --sp-4: 16px;
  --sp-6: 24px;
  --sp-8: 32px;
  --sp-10: 40px;
  --durasi-cepat: 150ms;
  --durasi-sedang: 250ms;
  --easing: cubic-bezier(0.2, 0.8, 0.2, 1);
  color-scheme: light;
}
:root[data-theme="dark"],
:root:not([data-theme="light"]) {
  @media (prefers-color-scheme: dark) {
    --kertas: #0f1730;
    --halaman: #162042;
    --tinta: #e9edf7;
    --tinta-redup: #a8b1c7;
    --biru-tinta: #8fa8ff;
    --garis: #2a3659;
    --stabilo-kuning: #e6c93f;
    --stabilo-jambu: #e58aa3;
    --stabilo-hijau: #5cc38a;
    --tosca: #3cc6b6;
    color-scheme: dark;
  }
}
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
.draft-frame {
  border: 1.5px dashed var(--tinta-redup);
  border-radius: var(--r-panel);
}
.highlight-kuning {
  background: var(--stabilo-kuning);
  color: var(--tinta);
  border-radius: var(--r-data);
  padding: 0 4px;
}
```

---

## Lampiran B — Templat `PRODUCT.md` dan `DESIGN.md`

### B.1 `docs/PRODUCT.md`

```markdown
# PRODUCT.md — AI Study Partner

## Audiens

Mahasiswa Indonesia (18-25 tahun), memakai laptop & ponsel, sering belajar di sela waktu sempit, terbiasa dengan aplikasi seperti
WhatsApp/Instagram/Notion/Google Classroom. Bukan pengguna teknis.

## Masalah yang diselesaikan

Mengubah materi kuliah (PDF/DOCX/PPTX) menjadi ringkasan, kuis, dan rencana belajar lewat AI, dengan kendali penuh di tangan mahasiswa
(AI mengusulkan, mahasiswa menyetujui).

## Suara produk

Tenang, membantu, jujur soal status (tidak berpura-pura "AI ajaib"), menghormati waktu dan perhatian pengguna. Sapaan "Anda". Tanpa emoji di UI produk.

## Nilai inti yang harus terasa di desain

- Persetujuan manusia (garis putus-putus vs solid)
- Transparansi (status nyata, bukan palsu)
- Fokus pada tugas hari ini, bukan dekorasi data

## Referensi (pola yang DIPINJAM)

<isi dari §5.2/§5.6>

## Anti-referensi (yang TIDAK ditiru)

- Gradien ungu/neon sebagai identitas "AI"
- Gamifikasi agresif ala game kasual
- Kepadatan ala terminal developer tool (terlalu teknis untuk mahasiswa baru)

## Batasan teknis

Next.js 16 + TypeScript, backend sesuai docs/backend-spec.md, harus menghasilkan kontrak data-ai-\* untuk Asisten AI.
```

### B.2 `docs/DESIGN.md`

```markdown
# DESIGN.md — AI Study Partner

## Token

Lihat Lampiran A frontend-spec.md / tokens.css (sumber kebenaran).

## Tipografi

Plus Jakarta Sans (UI) + Literata (bacaan panjang) + JetBrains Mono (kode). Skala: 12/14/16/18/22/28/36.

## Komponen inti & aturan pemakaian

DraftFrame (garis putus-putus = usulan/draf, WAJIB + label teks)
Highlight (stabilo kuning/jambu/hijau = perhatian/terlambat/selesai, SELALU + teks/ikon)
MarginNote (tosca = suara asisten)

## Pola per layar

Lihat frontend-spec.md §5.5 (tabel penugasan pola) — jangan diubah tanpa alasan kuat.

## Pengecualian terhadap aturan anti-slop

(isi bila ada pengecualian yang disengaja, dengan alasan)

## Riwayat perubahan

- <tanggal> — versi awal
```

---

## Lampiran C — Sumber, lisensi, dan cara instal (verifikasi sebelum dipakai)

| Skill/alat                    | Repo/situs (per 21 Nov 2026)                                       | Lisensi (cek repo) | Catatan instalasi                                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------ | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend-design` (Anthropic) | repositori `anthropics/skills`                                     | lihat repo         | Bagian dari koleksi skill resmi Anthropic                                                                                                          |
| Taste Skill & varian          | `github.com/Leonxlnx/taste-skill` (dan fork/varian serupa)         | MIT                | `npx skills add <url>`; verifikasi nama varian di README saat instal                                                                               |
| UI UX Pro Max                 | `github.com/nextlevelbuilder/ui-ux-pro-max-skill`, situs `uupm.cc` | lihat repo         | Tersedia sebagai situs & skill; cek README untuk mode CLI/agent terbaru                                                                            |
| Impeccable                    | `github.com/pbakaus/impeccable`                                    | Apache-2.0         | `npx impeccable install`; `npx impeccable detect src/`                                                                                             |
| Avoid Slop                    | `github.com/shannhk/avoid-slop`                                    | MIT                | Direktori alat; pilih yang relevan untuk desain                                                                                                    |
| Vercel Agent Skills           | `github.com/vercel-labs/agent-skills`                              | MIT                | `npx skills add vercel-labs/agent-skills`; pilih `web-design-guidelines`, `react-best-practices`, `composition-patterns`, `react-view-transitions` |
| Skill Kit                     | `github.com/Youmair/skill-kit`                                     | MIT (per berkas)   | Salin berkas individual yang relevan, jangan seluruh repo                                                                                          |

**Catatan hukum singkat (bukan nasihat hukum):** lisensi MIT/Apache-2.0 mengizinkan pemakaian, modifikasi, dan penggunaan komersial dengan syarat menyertakan pemberitahuan lisensi/hak cipta saat menyalin **kode/berkas sumber**. Bagian 2 di atas adalah **ringkasan yang ditulis ulang**, bukan salinan berkas; bila kamu memilih menyalin berkas `SKILL.md` aslinya secara langsung, sertakan notice lisensi sesuai repo asal dan cek apakah repo mewajibkan atribusi tambahan.

---

## Lampiran D — Istilah UI (untuk konsistensi penamaan di kode & desain)

| Istilah UI (Indonesia, tampil ke pengguna) | Nama komponen/kode (Inggris) |
| ------------------------------------------ | ---------------------------- |
| Garis usulan (putus-putus)                 | `DraftFrame`                 |
| Stabilo                                    | `Highlight`                  |
| Catatan asisten                            | `MarginNote`                 |
| Cakrawala tenggat                          | `DeadlineHorizon`            |
| Cincin target                              | `TargetRing`                 |
| Peta konsistensi                           | `ConsistencyHeatmap`         |
| Garis waktu Hari ini                       | `TodayTimeline`              |
| Papan beban harian                         | `LoadBar`                    |
| Tambah cepat                               | `QuickAdd`                   |
| Kartu soal                                 | `QuizCard`                   |
| Antrean tinjauan                           | `ReviewQueue`                |
| Palet perintah                             | `CommandPalette`             |
