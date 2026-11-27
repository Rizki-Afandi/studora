'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut, useSession } from '@/lib/auth-client'

export default function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session } = useSession()

  const navItems = [
    { label: 'Dasbor', href: '/dashboard' },
    { label: 'Pustaka Materi', href: '/materials' },
    { label: 'Ruang Kerja AI', href: '/workflows' },
    { label: 'Hasil & Ringkasan', href: '/artifacts' },
    { label: 'Kuis & Latihan', href: '/quizzes' },
    { label: 'Tugas & Tenggat', href: '/tasks' },
    { label: 'Perencana Belajar', href: '/study-plans' },
    { label: 'Profil & Pengaturan', href: '/profile' },
  ]

  const handleLogout = async () => {
    await signOut()
    router.push('/login')
  }

  const isAuthOrOnboarding =
    pathname.startsWith('/onboarding') ||
    pathname.startsWith('/masuk') ||
    pathname.startsWith('/daftar') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/lupa-sandi') ||
    pathname.startsWith('/atur-ulang-sandi') ||
    pathname.startsWith('/sso')

  if (!session?.user || isAuthOrOnboarding) {
    return null
  }

  const userInitial = session.user.name ? session.user.name.charAt(0).toUpperCase() : 'U'

  return (
    <nav
      data-ai-entity="header"
      className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors mb-6"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo & Brand */}
          <div className="flex items-center gap-6 shrink-0">
            <Link href="/dashboard" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-[var(--biru-tinta)] text-white flex items-center justify-center font-bold text-base shadow-xs group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-slate-900 dark:text-white text-base leading-tight tracking-tight">
                  AI Study Partner
                </span>
                <span className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold tracking-wider uppercase">
                  LMS Cerdas Mahasiswa
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <div className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => {
                const active = pathname === item.href
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      active
                        ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </div>
          </div>

          {/* User Profile & Actions */}
          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="flex items-center gap-2 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition text-slate-700 dark:text-slate-200"
              title="Buka Pengaturan Profil"
            >
              <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-xs ring-2 ring-indigo-500/20">
                {userInitial}
              </div>
              <span className="text-xs font-semibold hidden md:inline-block max-w-[120px] truncate">
                {session.user.name}
              </span>
            </Link>

            <button
              onClick={handleLogout}
              type="button"
              aria-label="Keluar dari akun"
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200/60 dark:border-rose-900/40 transition cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>

        {/* Mobile Navigation Scroll Bar */}
        <div className="lg:hidden flex items-center gap-1 overflow-x-auto py-2 border-t border-slate-100 dark:border-slate-800 no-scrollbar">
          {navItems.map((item) => {
            const active = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap px-2.5 py-1 rounded-md text-xs font-medium shrink-0 transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
