# PRODUCT.md — AI Study Partner

## 1. Audiens Pengguna
Mahasiswa Indonesia (rentang usia 18–25 tahun) di berbagai perguruan tinggi negeri maupun swasta:
- Memakai laptop/desktop dan ponsel secara bergantian (mobile-first untuk cek cepat, desktop untuk sesi belajar mendalam).
- Sering belajar di sela waktu sempit (antar jam kuliah, malam hari sebelum ujian).
- Terbiasa dengan aplikasi sehari-hari seperti Notion, Google Classroom, WhatsApp, dan Instagram.
- Bukan pengguna teknis (bukan programmer atau data scientist); membutuhkan antarmuka yang ramah, intuitif, dan tidak mengintimidasi.

## 2. Masalah yang Diselesaikan
- Kesulitan mengorganisir dan menyerap materi kuliah (PDF silabus, slide presentasi DOCX/PPTX, modul teks).
- Beban belajar menumpuk dan tenggat waktu tugas sering terlewat karena tidak adanya jadwal terstruktur.
- Mahasiswa membutuhkan bantuan AI yang tidak bekerja liar: AI yang mengusulkan ringkasan, kuis latihan, dan jadwal revisi, namun **kendali dan persetujuan akhir selalu berada di tangan mahasiswa** (*human-in-the-loop*).

## 3. Suara & Kepribadian Produk (Voice & Tone)
- **Tenang & Membantu**: Antarmuka tidak berisik, tidak menggunakan warna neon yang menusuk mata, dan fokus pada tugas hari ini.
- **Jujur Soal Status**: Transparan tentang apa yang sedang dikerjakan sistem (misalnya: *"Agen Riset membaca Pertemuan 03.pdf"*), tidak berpura-pura menjadi "AI ajaib", dan tidak menampilkan spinner palsu.
- **Menghormati Waktu & Perhatian**: Sapaan berbasis fakta (misalnya: *"Selamat pagi, Alex. 2 tugas jatuh tempo besok."*).
- **Konsistensi Bahasa**: Menggunakan Bahasa Indonesia formal-ramah dengan sapaan baku **"Anda"** (tanpa campur "kamu/aku").
- **Bebas Klise**: Tanpa emoji dekoratif di judul atau teks produk, tanpa frasa pemasaran generik ("Seamless", "Elevate", "Revolusioner"), dan tanpa kata maaf berlebihan ("Oops!").

## 4. Nilai Inti dalam Desain (Core Values)
1. **Persetujuan Manusia (Garis Putus-Putus vs Tinta Solid)**:
   Segala bentuk rekomendasi, jadwal baru, atau langkah alur kerja yang diusulkan AI berstatus draf dan ditampilkan dengan **garis putus-putus** (`DraftFrame`). Hanya setelah mahasiswa menekan tombol persetujuan, garis berubah menjadi **tinta solid**.
2. **Transparansi & Kejelasan Fakta**:
   Status nyata ditampilkan apa adanya (sedang memecah dokumen, mengindeks embedding, menunggu tinjauan kualitas).
3. **Fokus pada Tindakan Sekarang**:
   Dasbor menjawab *"Apa yang harus saya pelajari atau selesaikan sekarang?"* sebelum menampilkan agregasi metrik.
4. **Variasi yang Disengaja**:
   Setiap layar memiliki ritme, pola tata letak, dan elemen penanda yang unik (§5.5 `frontend-spec.md`) agar mahasiswa tidak bosan.

## 5. Referensi Pola yang Dipinjam
- **Linear**: Tampilan tugas padat, status jernih, navigasi keyboard yang responsif.
- **Notion Calendar**: Grid kalender waktu yang bersih, pembagian blok waktu realistis.
- **Todoist**: Penambahan tugas cepat berbasis bahasa alami (quick add teks Indonesia).
- **Things 3**: Garis waktu "Hari Ini" yang fokus dan menenangkan.
- **Khan Academy & Quizlet**: Kartu kuis satu per satu dengan umpan balik pemahaman langsung.
- **Duolingo**: Gamifikasi ringan (cincin target mingguan), tanpa hukuman yang membuat stres.
- **Readwise Reader**: Mode membaca panjang dengan tipografi serif dan sitasi sumber di tepi halaman.

## 6. Anti-Referensi (Yang Dilarang Ditiru)
- **Gradien ungu/pink/neon**: Klise visual generik "AI" yang tidak memiliki arti fungsional.
- **Gamifikasi agresif / menghukum**: Tidak ada indikator warna merah yang membuat mahasiswa merasa bersalah jika melewatkan satu hari belajar.
- **Kepadatan ala terminal hacker**: Menghindari tampilan yang terlalu teknis dan dingin.
- **Kit SaaS generik**: Kartu seragam serba putih dengan bayangan blur tebal di mana-mana.

## 7. Batasan Teknis & Kepatuhan
- Next.js 16 (App Router) + React 19 + TypeScript strict mode.
- Backend mematuhi `backend-spec.md` dan `assistant-spec.md`.
- Seluruh elemen interaktif dan entitas wajib menghasilkan kontrak atribut `data-ai-*` untuk UI Bridge.
