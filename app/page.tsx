import Link from 'next/link'
import { GraduationCap, BookOpen, Sparkles, CalendarDays, ArrowRight } from 'lucide-react'

export default function Home() {
  return (
    <div className="max-w-3xl mx-auto my-16 px-5 font-sans text-center">
      <div className="inline-flex items-center gap-1.5 bg-[var(--kertas)] text-[var(--biru-tinta)] border border-[var(--garis)] px-3 py-1 rounded-[var(--r-pil)] text-xs font-semibold mb-4">
        <GraduationCap className="w-3.5 h-3.5" />
        <span>Buku Belajar Cerdas & LMS Mahasiswa</span>
      </div>

      <h1 className="text-3xl sm:text-4xl font-bold text-[var(--tinta)] tracking-tight mb-4">
        Belajar Lebih Efektif dengan Partner Cerdas AI
      </h1>

      <p className="text-sm sm:text-base text-[var(--tinta-redup)] leading-relaxed mb-8 max-w-xl mx-auto">
        Unggah berkas kuliah atau silabus Anda, jalankan agen AI untuk menyusun ringkasan dan konsep kunci, uji pemahaman melalui kuis latihan, serta atur jadwal belajar tanpa rasa terbebani.
      </p>

      <div className="flex justify-center gap-3 flex-wrap">
        <Link
          href="/dasbor"
          className="px-5 py-2.5 bg-[var(--biru-tinta)] hover:opacity-90 text-white rounded-[var(--r-kontrol)] font-semibold text-sm transition inline-flex items-center gap-1.5"
        >
          <span>Buka Dasbor Belajar</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          href="/masuk"
          className="px-5 py-2.5 bg-[var(--halaman)] text-[var(--biru-tinta)] border border-[var(--garis)] hover:bg-[var(--kertas)] rounded-[var(--r-kontrol)] font-semibold text-sm transition"
        >
          Masuk ke Akun
        </Link>
        <Link
          href="/daftar"
          className="px-5 py-2.5 bg-[var(--kertas)] text-[var(--tinta)] border border-[var(--garis)] hover:bg-[var(--garis)]/50 rounded-[var(--r-kontrol)] text-sm transition"
        >
          Daftar Baru
        </Link>
      </div>

      <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
        <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)]">
          <div className="w-8 h-8 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-[var(--biru-tinta)] flex items-center justify-center mb-3">
            <BookOpen className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-[var(--tinta)] mb-1">Pustaka & Materi</h3>
          <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
            Unggah dokumen PDF, DOCX, atau Markdown kuliah untuk dianalisis oleh agen riset berbasis materi Anda.
          </p>
        </div>

        <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)]">
          <div className="w-8 h-8 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-[var(--tosca)] flex items-center justify-center mb-3">
            <Sparkles className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-[var(--tinta)] mb-1">Ruang Kerja AI</h3>
          <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
            Eksekusi alur kerja 6 agen: ringkasan dokumen, ekstraksi konsep inti, dan penyusunan kuis latihan mandiri.
          </p>
        </div>

        <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)]">
          <div className="w-8 h-8 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-[var(--tinta)] flex items-center justify-center mb-3">
            <CalendarDays className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-[var(--tinta)] mb-1">Perencana & Kalender</h3>
          <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
            Alokasikan sesi belajar harian secara proporsional dan sinkronkan dengan kalender eksternal via feed iCal.
          </p>
        </div>
      </div>
    </div>
  )
}
