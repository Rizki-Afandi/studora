'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  BookOpen,
  Sparkles,
  FileText,
  HelpCircle,
  CheckSquare,
  CalendarDays,
  User,
  LogOut,
  ChevronRight,
  ChevronLeft,
  Bot,
  Settings,
  Search,
  X,
} from 'lucide-react'
import { useSession, signOut } from '@/lib/auth-client'
import { OfflineBar } from '../domain/OfflineBar'

interface AppShellProps {
  children: React.ReactNode
  asideContent?: React.ReactNode
}

const commandItems = [
  { label: 'Buka Dasbor', href: '/dasbor', keywords: 'beranda ringkasan' },
  { label: 'Buka Pustaka Materi', href: '/pustaka', keywords: 'materi dokumen' },
  { label: 'Buka Ruang Kerja AI', href: '/workflows', keywords: 'ai alur kerja' },
  { label: 'Buka Hasil & Catatan', href: '/artifacts', keywords: 'catatan hasil' },
  { label: 'Buka Kuis & Latihan', href: '/quizzes', keywords: 'kuis latihan' },
  { label: 'Buka Tugas & Tenggat', href: '/tasks', keywords: 'tugas deadline' },
  { label: 'Buka Perencana Belajar', href: '/study-plans', keywords: 'jadwal kalender' },
  { label: 'Buka Profil Pengguna', href: '/profile', keywords: 'akun profil' },
  { label: 'Buka Pengaturan', href: '/pengaturan', keywords: 'preferensi setelan' },
]

export function AppShell({ children, asideContent }: AppShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session } = useSession()
  const userId = session?.user?.id

  useEffect(() => {
    const root = document.documentElement
    let cancelled = false
    let preference: 'light' | 'dark' | 'system' = 'light'
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const applyPreference = (next: 'light' | 'dark' | 'system') => {
      preference = next
      root.dataset.themePreference = next
      root.dataset.theme = next === 'system' ? (media.matches ? 'dark' : 'light') : next
    }

    const onThemeChange = (event: Event) => {
      const next = (event as CustomEvent<'light' | 'dark' | 'system'>).detail
      if (next === 'light' || next === 'dark' || next === 'system') applyPreference(next)
    }

    const onSystemThemeChange = () => {
      if (preference === 'system') applyPreference('system')
    }

    window.addEventListener('app-theme-change', onThemeChange)
    media.addEventListener('change', onSystemThemeChange)

    if (!userId) {
      applyPreference('light')
    } else {
      void fetch('/api/v1/me')
        .then((response) => (response.ok ? response.json() : null))
        .then((result) => {
          if (cancelled) return
          const theme = result?.data?.settings?.theme
          applyPreference(theme === 'dark' || theme === 'system' ? theme : 'light')
        })
        .catch(() => {
          if (!cancelled) applyPreference('light')
        })
    }

    return () => {
      cancelled = true
      window.removeEventListener('app-theme-change', onThemeChange)
      media.removeEventListener('change', onSystemThemeChange)
    }
  }, [userId])

  const [railExpanded, setRailExpanded] = useState(false)
  const [gutterOpen, setGutterOpen] = useState(true)
  const [commandOpen, setCommandOpen] = useState(false)
  const [commandQuery, setCommandQuery] = useState('')
  const commandInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((open) => !open)
        setCommandQuery('')
      } else if (event.key === 'Escape') {
        setCommandOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (commandOpen) commandInputRef.current?.focus()
  }, [commandOpen])

  const filteredCommands = useMemo(() => {
    const query = commandQuery.trim().toLocaleLowerCase('id-ID')
    if (!query) return commandItems
    return commandItems.filter((item) => `${item.label} ${item.keywords}`.toLocaleLowerCase('id-ID').includes(query))
  }, [commandQuery])

  // Jangan render shell pada halaman otentikasi & onboarding
  const isAuthOrOnboarding =
    pathname.startsWith('/onboarding') ||
    pathname.startsWith('/masuk') ||
    pathname.startsWith('/daftar') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/lupa-sandi') ||
    pathname.startsWith('/atur-ulang-sandi') ||
    pathname.startsWith('/sso')

  if (isAuthOrOnboarding || !session?.user) {
    return <>{children}</>
  }

  const navItems = [
    { label: 'Dasbor', href: '/dasbor', altHref: '/dashboard', icon: LayoutDashboard },
    { label: 'Pustaka Materi', href: '/pustaka', altHref: '/materials', icon: BookOpen },
    { label: 'Ruang Kerja AI', href: '/workflows', altHref: '/ruang-kerja', icon: Sparkles },
    { label: 'Hasil & Catatan', href: '/artifacts', altHref: '/catatan', icon: FileText },
    { label: 'Kuis & Latihan', href: '/quizzes', altHref: '/kuis', icon: HelpCircle },
    { label: 'Tugas & Tenggat', href: '/tasks', altHref: '/tugas', icon: CheckSquare },
    { label: 'Perencana Belajar', href: '/study-plans', altHref: '/perencana', icon: CalendarDays },
    { label: 'Profil Pengguna', href: '/profile', altHref: '/profil', icon: User },
    { label: 'Pengaturan', href: '/pengaturan', altHref: '/settings', icon: Settings },
  ]

  const mobileNavItems = [
    { label: 'Dasbor', href: '/dasbor', altHref: '/dashboard', icon: LayoutDashboard },
    { label: 'Pustaka', href: '/pustaka', altHref: '/materials', icon: BookOpen },
    { label: 'Ruang Kerja', href: '/workflows', altHref: '/ruang-kerja', icon: Sparkles },
    { label: 'Tugas', href: '/tasks', altHref: '/tugas', icon: CheckSquare },
    { label: 'Perencana', href: '/study-plans', altHref: '/perencana', icon: CalendarDays },
  ]

  const handleLogout = async () => {
    await signOut()
    router.push('/login')
  }

  const userInitial = session.user.name ? session.user.name.charAt(0).toUpperCase() : 'U'

  return (
    <div className="min-h-screen flex flex-col bg-[var(--kertas)] text-[var(--tinta)]">
      <OfflineBar />
      {commandOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/40 px-4 pt-[15vh]" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommandOpen(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="command-title" onKeyDown={(event) => {
            if (event.key !== 'Tab') return
            const focusable = event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')
            const first = focusable[0]
            const last = focusable[focusable.length - 1]
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
          }} className="w-full max-w-xl overflow-hidden rounded-[var(--r-panel)] border border-[var(--garis)] bg-[var(--halaman)] shadow-xl">
            <h2 id="command-title" className="sr-only">Palet perintah</h2>
            <div className="flex items-center gap-3 border-b border-[var(--garis)] px-4">
              <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--tinta-redup)]" />
              <input ref={commandInputRef} value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} placeholder="Cari halaman…" aria-label="Cari halaman" className="h-14 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--tinta-redup)]" />
              <button type="button" onClick={() => setCommandOpen(false)} aria-label="Tutup palet perintah" className="flex h-11 w-11 items-center justify-center rounded-[var(--r-kontrol)] text-[var(--tinta-redup)] hover:bg-[var(--kertas)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]"><X className="h-4 w-4" /></button>
            </div>
            <ul aria-label="Halaman yang tersedia" className="max-h-[min(60vh,24rem)] overflow-y-auto p-2">
              {filteredCommands.length ? filteredCommands.map((item) => (
                <li key={item.href}><button type="button" onClick={() => { setCommandOpen(false); router.push(item.href) }} className="flex min-h-11 w-full items-center rounded-[var(--r-kontrol)] px-3 text-left text-sm hover:bg-[var(--kertas)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">{item.label}</button></li>
              )) : <li className="px-3 py-6 text-center text-sm text-[var(--tinta-redup)]">Tidak ada halaman yang cocok.</li>}
            </ul>
            <p className="border-t border-[var(--garis)] px-4 py-2 text-xs text-[var(--tinta-redup)]">Tekan Esc untuk menutup</p>
          </section>
        </div>
      )}
      {/* Tata Letak Desktop: Rail Kiri (64px / 240px) + Konten Tengah + Gutter Kanan (280px) */}
      <div className="flex-1 flex w-full">
        {/* Rail Kiri (Folded 64px -> Expand 240px saat di-hover / dibuka) */}
        <aside
          data-ai-entity="nav-rail"
          onMouseEnter={() => setRailExpanded(true)}
          onMouseLeave={() => setRailExpanded(false)}
          className={`hidden md:flex flex-col justify-between fixed top-0 bottom-0 left-0 z-40 bg-[var(--halaman)] border-r border-[var(--garis)] transition-all duration-200 ease-out select-none ${
            railExpanded ? 'w-60 shadow-lg' : 'w-16'
          }`}
        >
          {/* Bagian Atas: Logo Studora */}
          <div>
            <div className="h-16 flex items-center px-4 border-b border-[var(--garis)]">
              <Link href="/dasbor" className="flex items-center gap-3 overflow-hidden">
                <div className="w-8 h-8 rounded-[var(--r-kontrol)] bg-[var(--biru-tinta)] text-white flex items-center justify-center shrink-0 font-bold text-sm">
                  S
                </div>
                {railExpanded && (
                  <div className="flex flex-col min-w-0 transition-opacity duration-200">
                    <span className="font-bold text-sm text-[var(--tinta)] tracking-tight truncate">
                      Studora
                    </span>
                    <span className="text-xs text-[var(--tinta-redup)] tracking-wider uppercase font-medium">
                      Buku Belajar AI
                    </span>
                  </div>
                )}
              </Link>
            </div>

            {/* Menu Navigasi */}
            <nav className="p-2 space-y-1">
              {navItems.map((item) => {
                const isActive = pathname === item.href || pathname === item.altHref
                const Icon = item.icon

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2 rounded-[var(--r-kontrol)] text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[var(--kertas)] text-[var(--biru-tinta)] font-bold border-l-2 border-[var(--biru-tinta)]'
                        : 'text-[var(--tinta-redup)] hover:text-[var(--tinta)] hover:bg-[var(--kertas)]/60'
                    }`}
                    title={!railExpanded ? item.label : undefined}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    {railExpanded && <span className="truncate">{item.label}</span>}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* Bagian Bawah: Profil Pengguna & Keluar */}
          <div className="p-2 border-t border-[var(--garis)] space-y-1">
            <Link
              href="/profile"
              className="flex items-center gap-3 px-3 py-2 rounded-[var(--r-kontrol)] text-xs text-[var(--tinta-redup)] hover:text-[var(--tinta)] hover:bg-[var(--kertas)] transition"
              title={!railExpanded ? session.user.name || 'Profil' : undefined}
            >
              <div className="w-6 h-6 rounded-full bg-[var(--biru-tinta)]/10 text-[var(--biru-tinta)] flex items-center justify-center font-bold text-xs shrink-0">
                {userInitial}
              </div>
              {railExpanded && (
                <span className="truncate font-medium">{session.user.name || 'Pengguna'}</span>
              )}
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              data-ai-risk="protected"
              className="w-full flex items-center gap-3 px-3 py-2 rounded-[var(--r-kontrol)] text-xs text-[var(--tinta-redup)] hover:text-[var(--bahaya)] hover:bg-[var(--kertas)] transition cursor-pointer"
              title={!railExpanded ? 'Keluar' : undefined}
            >
              <LogOut className="w-5 h-5 shrink-0" />
              {railExpanded && <span>Keluar</span>}
            </button>
          </div>
        </aside>

        {/* Konten Utama */}
        <div
          className={`flex-1 flex transition-all duration-200 md:pl-16 ${
            gutterOpen && asideContent ? 'xl:pr-72' : ''
          }`}
        >
          <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 mb-16 md:mb-0">
            {children}
          </main>

          {/* Gutter Catatan Asisten Kanan (280px) Desktop */}
          {asideContent && (
            <aside
              data-ai-entity="assistant-gutter"
              className={`hidden xl:block fixed top-0 right-0 bottom-0 w-72 bg-[var(--halaman)] border-l border-[var(--garis)] p-4 overflow-y-auto z-30 transition-transform ${
                gutterOpen ? 'translate-x-0' : 'translate-x-full'
              }`}
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--garis)]">
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[var(--tosca)]" />
                  <span className="text-xs font-semibold text-[var(--tinta)]">Catatan Asisten</span>
                </div>
                <button
                  type="button"
                  onClick={() => setGutterOpen(false)}
                  className="text-[var(--tinta-redup)] hover:text-[var(--tinta)] p-1 rounded"
                  title="Tutup Catatan"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">{asideContent}</div>
            </aside>
          )}

          {/* Tombol pemicu buka gutter jika tertutup */}
          {asideContent && !gutterOpen && (
            <button
              type="button"
              onClick={() => setGutterOpen(true)}
              className="hidden xl:flex fixed top-6 right-0 bg-[var(--halaman)] border border-r-0 border-[var(--garis)] rounded-l-[var(--r-kontrol)] p-2 shadow-sm text-[var(--tosca)] hover:text-[var(--tinta)] z-30"
              title="Buka Catatan Asisten"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Navigasi Bawah Seluler (≥ 360px): 5 item, target sentuh ≥ 44px */}
      <nav
        data-ai-entity="mobile-nav"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--halaman)] border-t border-[var(--garis)] z-40 flex items-center justify-around h-14 px-2 safe-bottom"
      >
        {mobileNavItems.map((item) => {
          const isActive = pathname === item.href || pathname === item.altHref
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] px-2 rounded-[var(--r-kontrol)] transition-colors ${
                isActive ? 'text-[var(--biru-tinta)] font-bold' : 'text-[var(--tinta-redup)]'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="text-xs tracking-tight">{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
