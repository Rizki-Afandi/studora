'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/src/ui/auth/AuthShell';
import { Button } from '@/src/ui/primitives/Button';
import { Input } from '@/src/ui/primitives/Input';
import { Badge } from '@/src/ui/primitives/Badge';
import { ArrowLeft, Building2, Check, ExternalLink, Search } from 'lucide-react';

interface InstitutionItem {
  id: string;
  name: string;
  sso_available: boolean;
}

export default function SSOPage() {
  const [query, setQuery] = useState('');
  const [institutions, setInstitutions] = useState<InstitutionItem[]>([]);
  const [selected, setSelected] = useState<InstitutionItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      fetch(`/api/v1/institutions/lookup?q=${encodeURIComponent(query.trim())}`)
        .then((res) => res.json())
        .then((json) => {
          if (active && json.data) {
            setInstitutions(json.data);
          }
        })
        .catch(console.error)
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const handleProceedSSO = () => {
    if (!selected || !selected.sso_available) return;
    setRedirecting(true);
    // Pengalihan ke gateway SSO institusi
    window.location.href = `/api/auth/sso/${selected.id}`;
  };

  return (
    <AuthShell
      title="Masuk dengan SSO Kampus"
      subtitle="Gunakan akun Single Sign-On (SSO) resmi dari perguruan tinggi Anda untuk akses instan."
      quote="Integrasi langsung dengan kampus mempermudah sinkronisasi jadwal perkuliahan Anda."
      highlightText="Pilih perguruan tinggi Anda dari daftar institusi yang didukung."
    >
      <div className="space-y-4">
        {/* Input Pencarian Institusi */}
        <div className="space-y-1.5">
          <label htmlFor="sso-search" className="block text-xs font-semibold text-[var(--tinta)]">
            Cari Nama Kampus atau Universitas
          </label>
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--tinta-redup)] pointer-events-none"
              aria-hidden="true"
            />
            <Input
              id="sso-search"
              type="text"
              value={query}
              onChange={(e) => { setLoading(true); setQuery(e.target.value) }}
              placeholder="Ketik nama kampus (misal: Universitas Indonesia)"
              className="pl-9"
              autoFocus
            />
          </div>
        </div>

        {/* Daftar Hasil Institusi */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[var(--tinta-redup)]">
            {loading ? 'Mencari institusi...' : `Ditemukan ${institutions.length} institusi`}
          </span>

          <div className="max-h-56 overflow-y-auto rounded-[var(--r-kontrol)] border border-[var(--garis)] divide-y divide-[var(--garis)] bg-[var(--kertas)]">
            {institutions.length > 0 ? (
              institutions.map((inst) => {
                const isCurrent = selected?.id === inst.id;
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => setSelected(inst)}
                    className={`w-full flex items-center justify-between p-3 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[var(--halaman)] font-semibold text-[var(--biru-tinta)]'
                        : 'hover:bg-[var(--halaman)] text-[var(--tinta)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Building2 size={16} className="text-[var(--tinta-redup)] shrink-0" aria-hidden="true" />
                      <span className="text-xs">{inst.name}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {inst.sso_available ? (
                        <Badge tone="hijau">SSO Siap</Badge>
                      ) : (
                        <Badge tone="neutral">Belum Aktif</Badge>
                      )}
                      {isCurrent && <Check size={14} className="text-[var(--biru-tinta)]" aria-hidden="true" />}
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-4 text-center text-xs text-[var(--tinta-redup)]">
                Tidak ada institusi yang cocok dengan pencarian Anda.
              </div>
            )}
          </div>
        </div>

        {/* Aksi Lanjutkan */}
        <Button
          type="button"
          onClick={handleProceedSSO}
          disabled={!selected || !selected.sso_available || redirecting}
          className="w-full mt-2"
          size="md"
        >
          {redirecting ? (
            'Mengarahkan ke Portal Kampus...'
          ) : selected ? (
            <>
              <span>Lanjut ke Portal {selected.name}</span>
              <ExternalLink size={15} aria-hidden="true" />
            </>
          ) : (
            'Pilih Institusi Terlebih Dahulu'
          )}
        </Button>

        {/* Kembali ke Login Manual */}
        <div className="pt-2 text-center">
          <Link
            href="/masuk"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--biru-tinta)] hover:underline"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            <span>Masuk dengan Email & Kata Sandi biasa</span>
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
