'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/src/ui/auth/AuthShell';
import { Button } from '@/src/ui/primitives/Button';
import { Input } from '@/src/ui/primitives/Input';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function LupaSandiPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Panggil endpoint pemulihan sandi
      await fetch('/api/auth/forget-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, redirectTo: '/atur-ulang-sandi' }),
      }).catch(() => {
        // Tetap lanjutkan ke pesan sukses netral untuk mencegah user enumeration
      });
    } finally {
      setLoading(false);
      setSubmitted(true);
    }
  };

  return (
    <AuthShell
      title="Atur Ulang Kata Sandi"
      subtitle="Masukkan alamat email akun Anda untuk menerima tautan pemulihan kata sandi."
      quote="Keamanan akun menjaga catatan dan seluruh proses belajar Anda tetap terlindungi."
      highlightText="Instruksi pemulihan dikirimkan secara aman ke kontak Anda."
    >
      {submitted ? (
        <div className="space-y-5 text-center py-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--stabilo-hijau)]/30 text-[var(--tosca)]">
            <CheckCircle2 size={24} aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--tinta)]">
              Periksa Kotak Masuk Email Anda
            </h3>
            <p className="text-xs text-[var(--tinta-redup)] leading-relaxed max-w-sm mx-auto">
              Jika alamat email <strong>{email}</strong> terdaftar di sistem AI Study Partner, instruksi pemulihan kata sandi telah dikirimkan ke kotak masuk Anda.
            </p>
          </div>
          <div className="pt-2">
            <Link href="/masuk">
              <Button variant="secondary" className="w-full" size="sm">
                <ArrowLeft size={14} aria-hidden="true" />
                <span>Kembali ke Halaman Masuk</span>
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reset-email" className="block text-xs font-semibold text-[var(--tinta)]">
              Email Akun Belajar
            </label>
            <Input
              id="reset-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@kampus.ac.id"
              data-ai-field="user.email"
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full mt-2" size="md">
            {loading ? 'Mengirim Instruksi...' : 'Kirim Tautan Atur Ulang'}
          </Button>

          <div className="pt-4 text-center">
            <Link
              href="/masuk"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--biru-tinta)] hover:underline"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              <span>Kembali ke halaman masuk</span>
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
