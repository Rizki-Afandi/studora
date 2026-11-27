'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signUp } from '@/lib/auth-client';
import { AuthShell } from '@/src/ui/auth/AuthShell';
import { Button } from '@/src/ui/primitives/Button';
import { Input } from '@/src/ui/primitives/Input';
import { AlertCircle, ArrowRight, Building2 } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (password.length < 8) {
      setError('Kata sandi harus terdiri dari minimal 8 karakter.');
      setLoading(false);
      return;
    }

    try {
      const res = await signUp.email({
        name,
        email,
        password,
        callbackURL: '/onboarding/1',
      });

      if (res.error) {
        setError(res.error.message || 'Pendaftaran tidak dapat diselesaikan. Silakan periksa data Anda.');
      } else {
        router.push('/onboarding/1');
      }
    } catch {
      setError('Terjadi kendala saat menghubungkan ke layanan pendaftaran. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Daftar Akun Belajar"
      subtitle="Mulai susun ruang belajar pribadi Anda dengan dukungan asisten bertenaga AI."
      quote="Struktur belajar yang terencana membebaskan pikiran Anda dari kecemasan sebelum ujian."
      highlightText="Unggah silabus dan materi kuliah untuk menyusun alur belajar terarah."
    >
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-[var(--r-kontrol)] border border-[var(--bahaya)]/30 bg-[var(--bahaya)]/10 p-3 text-xs text-[var(--bahaya)]"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleRegister} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="register-name" className="block text-xs font-semibold text-[var(--tinta)]">
            Nama Lengkap Anda
          </label>
          <Input
            id="register-name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Masukkan nama lengkap Anda"
            data-ai-field="user.name"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-email" className="block text-xs font-semibold text-[var(--tinta)]">
            Email Kampus / Akademik
          </label>
          <Input
            id="register-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@kampus.ac.id"
            data-ai-field="user.email"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-password" className="block text-xs font-semibold text-[var(--tinta)]">
            Kata Sandi (Minimal 8 Karakter)
          </label>
          <Input
            id="register-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Kombinasi minimal 8 karakter"
            data-ai-risk="protected"
            aria-label="Kata Sandi Akun Baru"
          />
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full mt-2"
          size="md"
        >
          {loading ? 'Menyiapkan Ruang Belajar...' : 'Daftar & Mulai Belajar'}
          {!loading && <ArrowRight size={16} aria-hidden="true" />}
        </Button>
      </form>

      {/* Pembatas SSO */}
      <div className="my-6 flex items-center gap-3">
        <div className="h-[1px] flex-1 bg-[var(--garis)]" />
        <span className="text-xs font-medium text-[var(--tinta-redup)] uppercase tracking-wider">
          Atau
        </span>
        <div className="h-[1px] flex-1 bg-[var(--garis)]" />
      </div>

      <div className="space-y-3">
        <Link
          href="/sso"
          className="flex h-10 w-full items-center justify-center gap-2 rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] text-xs font-semibold text-[var(--tinta)] hover:bg-[var(--kertas)] transition-colors"
        >
          <Building2 size={15} aria-hidden="true" />
          <span>Daftar dengan SSO Kampus</span>
        </Link>
      </div>

      {/* Navigasi ke Halaman Masuk */}
      <p className="mt-6 text-center text-xs text-[var(--tinta-redup)]">
        Sudah memiliki akun belajar?{' '}
        <Link href="/masuk" className="font-semibold text-[var(--biru-tinta)] hover:underline">
          Masuk di sini
        </Link>
      </p>
    </AuthShell>
  );
}
