'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthShell } from '@/src/ui/auth/AuthShell';
import { Button } from '@/src/ui/primitives/Button';
import { Input } from '@/src/ui/primitives/Input';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export default function AturUlangSandiPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Kata sandi baru harus terdiri dari minimal 8 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setLoading(true);

    try {
      // Panggil endpoint reset password
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: password }),
      });

      if (!res.ok) {
        setError('Tautan pemulihan kata sandi tidak valid atau telah kedaluwarsa.');
      } else {
        setSuccess(true);
        setTimeout(() => {
          router.push('/masuk');
        }, 2000);
      }
    } catch {
      setError('Terjadi kendala saat memperbarui kata sandi. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Perbarui Kata Sandi Akun"
      subtitle="Buat kata sandi baru yang kuat untuk melindungi akun ruang belajar Anda."
      quote="Keamanan yang baik memberi ketenangan dalam menyimpan berkas dan ringkasan kuliah."
      highlightText="Gunakan minimal 8 karakter dengan kombinasi huruf dan angka."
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

      {success ? (
        <div className="space-y-4 text-center py-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--stabilo-hijau)]/30 text-[var(--tosca)]">
            <CheckCircle2 size={24} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[var(--tinta)]">
              Kata Sandi Berhasil Diperbarui
            </h3>
            <p className="text-xs text-[var(--tinta-redup)]">
              Mengarahkan Anda ke halaman masuk dalam beberapa detik...
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-password" className="block text-xs font-semibold text-[var(--tinta)]">
              Kata Sandi Baru
            </label>
            <Input
              id="new-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              data-ai-risk="protected"
              aria-label="Kata Sandi Baru"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirm-password" className="block text-xs font-semibold text-[var(--tinta)]">
              Ulangi Kata Sandi Baru
            </label>
            <Input
              id="confirm-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang kata sandi baru"
              data-ai-risk="protected"
              aria-label="Konfirmasi Kata Sandi Baru"
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full mt-2" size="md">
            {loading ? 'Menyimpan Kata Sandi...' : 'Perbarui Kata Sandi'}
          </Button>

          <p className="mt-4 text-center text-xs text-[var(--tinta-redup)]">
            Ingat kata sandi Anda?{' '}
            <Link href="/masuk" className="font-semibold text-[var(--biru-tinta)] hover:underline">
              Masuk di sini
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
