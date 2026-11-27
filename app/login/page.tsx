'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from '@/lib/auth-client';
import { AuthShell } from '@/src/ui/auth/AuthShell';
import { Button } from '@/src/ui/primitives/Button';
import { Input } from '@/src/ui/primitives/Input';
import { AlertCircle, ArrowRight, Building2, KeyRound } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await signIn.email({
        email,
        password,
        callbackURL: '/dashboard',
      });

      if (res.error) {
        setError(res.error.message || 'Alamat email atau kata sandi tidak cocok. Silakan periksa kembali.');
      } else {
        router.push('/dashboard');
      }
    } catch {
      setError('Terjadi kendala saat menghubungkan ke layanan autentikasi. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Masuk ke Akun Anda"
      subtitle="Lanjutkan sesi belajar, kuis, dan alur kerja AI yang tersimpan di ruang belajar Anda."
      quote="Konsistensi kecil setiap hari membawa pemahaman yang mendalam pada akhir semester."
      highlightText="Kelola materi, tugas, dan rencana belajar dalam satu tempat."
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

      <form onSubmit={handleLogin} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-xs font-semibold text-[var(--tinta)]">
            Email Kampus / Pribadi
          </label>
          <Input
            id="login-email"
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
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[var(--tinta)]">
              Kata Sandi
            </label>
            <Link
              href="/lupa-sandi"
              className="text-xs font-medium text-[var(--biru-tinta)] hover:underline"
            >
              Lupa kata sandi?
            </Link>
          </div>
          <Input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan kata sandi akun Anda"
            data-ai-risk="protected"
            aria-label="Kata Sandi Akun"
          />
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full mt-2"
          size="md"
        >
          {loading ? 'Memverifikasi Akun...' : 'Masuk ke Ruang Belajar'}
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
          <span>Masuk dengan SSO Kampus</span>
        </Link>
      </div>

      {/* Navigasi ke Halaman Daftar */}
      <p className="mt-6 text-center text-xs text-[var(--tinta-redup)]">
        Belum memiliki akun?{' '}
        <Link href="/daftar" className="font-semibold text-[var(--biru-tinta)] hover:underline">
          Daftar akun baru di sini
        </Link>
      </p>
    </AuthShell>
  );
}
