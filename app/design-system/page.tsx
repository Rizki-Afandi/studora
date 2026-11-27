import React from 'react';
import { DraftFrame } from '@/src/ui/domain/DraftFrame';
import { Highlight } from '@/src/ui/domain/Highlight';
import { MarginNote } from '@/src/ui/domain/MarginNote';
import { Button } from '@/src/ui/primitives/Button';
import { Input } from '@/src/ui/primitives/Input';
import { Textarea } from '@/src/ui/primitives/Textarea';
import { Badge } from '@/src/ui/primitives/Badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/src/ui/primitives/Card';
import { COPY } from '@/src/ui/copy/id';
import { BookOpen, Calendar, CheckSquare, Sparkles, AlertCircle } from 'lucide-react';

export default function DesignSystemShowcase() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      {/* Header Halaman Showcase */}
      <div className="border-b border-[var(--garis)] pb-6">
        <div className="flex items-center gap-2 mb-2">
          <Highlight tone="kuning">Fase F0: Fondasi Desain</Highlight>
          <Badge tone="tosca">Kertas & Stabilo</Badge>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--tinta)]">
          Showcase Sistem Desain AI Study Partner
        </h1>
        <p className="mt-2 text-sm text-[var(--tinta-redup)] max-w-2xl leading-relaxed">
          Halaman demonstrasi kepatuhan token desain Kertas & Stabilo, komponen domain (DraftFrame, Highlight, MarginNote), tipografi (Plus Jakarta Sans, Literata, JetBrains Mono), dan primitif tombol serta formulir.
        </p>
      </div>

      {/* Grid Token Warna & Tipografi */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[var(--tinta)] flex items-center gap-2">
          <BookOpen size={20} className="text-[var(--biru-tinta)]" />
          Tipografi & Skala Tinta
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Plus Jakarta Sans (UI)</CardTitle>
              <CardDescription>Digunakan untuk tombol, judul, dan navigasi.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm font-semibold">Teks Utama: {COPY.app.name}</p>
              <p className="text-xs text-[var(--tinta-redup)]">Navigasi: {COPY.navigation.dashboard}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Literata (Serif Bacaan)</CardTitle>
              <CardDescription>Digunakan untuk membaca dokumen & ringkasan panjang.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="font-serif text-sm leading-relaxed text-[var(--tinta)]">
                &ldquo;Arsitektur jaringan lapisan OSI memisahkan fungsi komunikasi menjadi tujuh lapisan logis dengan abstraksi bertingkat.&rdquo;
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>JetBrains Mono (Kode/Tabular)</CardTitle>
              <CardDescription>Digunakan untuk jam, skor, dan angka tabular.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 font-mono text-xs">
              <div className="flex justify-between border-b border-[var(--garis)] pb-1">
                <span>Durasi:</span>
                <span className="font-semibold text-[var(--tinta)]">01:45:00</span>
              </div>
              <div className="flex justify-between border-b border-[var(--garis)] pb-1">
                <span>Skor Kuis:</span>
                <span className="font-semibold text-[var(--tinta)]">94.5%</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Komponen Domain: DraftFrame, Highlight, MarginNote */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[var(--tinta)] flex items-center gap-2">
          <Sparkles size={20} className="text-[var(--tosca)]" />
          Komponen Domain Inti
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* DraftFrame Example */}
          <DraftFrame label="Usulan — Menunggu Persetujuan Anda">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--tinta)]">Sesi Belajar AI: Pemrograman Web Lanjut</span>
                <Highlight tone="kuning">Tenggat 2 Hari</Highlight>
              </div>
              <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
                Asisten mengusulkan 3 sesi kuis latihan dan 1 jadwal review materi sebelum kuis pertemuan 04 berlangsung.
              </p>
              <div className="flex items-center gap-2 pt-2">
                <Button size="sm" variant="primary">{COPY.actions.approveAndRun}</Button>
                <Button size="sm" variant="secondary">{COPY.actions.cancel}</Button>
              </div>
            </div>
          </DraftFrame>

          {/* MarginNote Example */}
          <div className="space-y-4">
            <MarginNote title="Wawasan Asisten Belajar">
              Berdasarkan hasil kuis sebelumnya, pemahaman Anda pada modul routing jaringan sudah mencapai 85%, namun konsep subnetting masih memerlukan 1 sesi latihan tambahan.
            </MarginNote>

            {/* Berbagai variasi Highlight */}
            <div className="flex flex-wrap gap-2 items-center pt-2">
              <Highlight tone="kuning">Segera (≤ 48 jam)</Highlight>
              <Highlight tone="jambu">Terlambat / Kritis</Highlight>
              <Highlight tone="hijau">Selesai / Terverifikasi</Highlight>
            </div>
          </div>
        </div>
      </section>

      {/* Primitif Komponen Form & Aksi */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[var(--tinta)] flex items-center gap-2">
          <CheckSquare size={20} className="text-[var(--biru-tinta)]" />
          Primitif Tombol, Badge, dan Formulir
        </h2>
        <Card>
          <CardContent className="space-y-6 pt-6">
            <div className="flex flex-wrap gap-3">
              <Button variant="primary">{COPY.actions.startWorkflow}</Button>
              <Button variant="secondary">{COPY.actions.saveDraft}</Button>
              <Button variant="ghost">{COPY.actions.viewDetails}</Button>
              <Button variant="danger">{COPY.actions.delete}</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--tinta)]">Nama Tugas Kuliah</label>
                <Input placeholder="Contoh: Makalah Arsitektur Perangkat Lunak" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--tinta)]">Catatan Tambahan</label>
                <Textarea placeholder="Tuliskan catatan penting atau instruksi dosen..." />
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
