/**
 * Kebijakan Keamanan UI Bridge (§11)
 * Ditegakkan langsung oleh KODE Bridge, bukan di prompt (Hard Rule #1 & #9).
 * - Mencegah sentuhan pada input sandi (password) & input berkas (file)
 * - Mencegah sentuhan pada kontrol berisiko terlindung (data-ai-risk="protected")
 * - Memblokir navigasi lintas origin dan membatasi rute ke allowlist
 * - Mewajibkan kartu izin pengguna untuk aksi berisiko destruktif
 * - Menegakkan batas maksimal 25 aksi dan batas waktu 60 detik
 */

export const ROUTE_ALLOWLIST = [
  '/',
  '/dashboard',
  '/materials',
  '/tasks',
  '/quizzes',
  '/study-plans',
  '/workflows',
  '/profile',
  '/artifacts',
  '/login',
  '/register',
]

export const MAX_UI_ACTIONS_PER_TURN = 25
export const UI_ACTION_TIMEOUT_MS = 60_000 // 60 detik

export class BridgeSecurityError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = 'BridgeSecurityError'
    this.code = code
  }
}

export function validateNavigation(targetPath: string): string {
  if (!targetPath) {
    throw new BridgeSecurityError('INVALID_ROUTE', 'Rute tujuan navigasi tidak boleh kosong.')
  }

  // Cek lintas origin (protokol http/https atau //)
  if (/^(?:https?:)?\/\//i.test(targetPath)) {
    let targetOrigin = ''
    try {
      targetOrigin = new URL(targetPath).origin
    } catch {
      throw new BridgeSecurityError('CROSS_ORIGIN_BLOCKED', 'URL tujuan navigasi tidak valid.')
    }

    if (typeof window !== 'undefined') {
      if (targetOrigin !== window.location.origin) {
        throw new BridgeSecurityError(
          'CROSS_ORIGIN_BLOCKED',
          'Navigasi lintas origin diblokir demi keamanan akun Anda.'
        )
      }
    } else {
      throw new BridgeSecurityError(
        'CROSS_ORIGIN_BLOCKED',
        'Navigasi lintas origin diblokir demi keamanan akun Anda.'
      )
    }
  }

  // Ambil pathname murni tanpa query string/hash
  let cleanPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`
  cleanPath = cleanPath.split('?')[0].split('#')[0]

  // Cek apakah ada dalam allowlist
  const isAllowed = ROUTE_ALLOWLIST.some((allowed) => {
    if (allowed === '/') return cleanPath === '/'
    return cleanPath === allowed || cleanPath.startsWith(`${allowed}/`)
  })

  if (!isAllowed) {
    throw new BridgeSecurityError(
      'ROUTE_NOT_ALLOWED',
      `Rute "${targetPath}" tidak ada dalam daftar izin (allowlist) aplikasi.`
    )
  }

  return cleanPath
}

export function isDestructiveElement(element: Element): boolean {
  if (element.getAttribute('data-ai-risk') === 'destructive') {
    return true
  }
  if (element.closest('[data-ai-risk="destructive"]')) {
    return true
  }

  // Deteksi kata kunci destruktif pada tombol
  const text = (element.textContent || '').trim().toLowerCase()
  const ariaLabel = (element.getAttribute('aria-label') || '').toLowerCase()
  const combined = `${text} ${ariaLabel}`

  return (
    /\b(hapus|delete|buang|remove|destroy|batalkan akun|purge)\b/i.test(combined) &&
    !/\b(batal|cancel)\b/i.test(combined)
  )
}

export function validateTarget(
  element: Element,
  action: 'click' | 'type' | 'select' | 'scroll'
): { isDestructive: boolean } {
  // 1. Cek kontrol terlindung (Hard Rule #7 & §7.8)
  if (
    element.getAttribute('data-ai-risk') === 'protected' ||
    element.closest('[data-ai-risk="protected"]')
  ) {
    throw new BridgeSecurityError(
      'PROTECTED_ACTION',
      'Kontrol ini dilindungi oleh sistem keamanan dan tidak dapat disentuh oleh asisten AI.'
    )
  }

  // 2. Cek input kata sandi (password) & input berkas (file)
  if (element instanceof HTMLInputElement) {
    if (element.type === 'password') {
      throw new BridgeSecurityError(
        'PASSWORD_ACCESS_BLOCKED',
        'Asisten AI dilarang keras berinteraksi dengan kolom kata sandi.'
      )
    }
    if (element.type === 'file') {
      throw new BridgeSecurityError(
        'FILE_INPUT_BLOCKED',
        'Asisten AI dilarang memanipulasi pemilih berkas sistem (file input).'
      )
    }
  }

  // 3. Cek apakah aksi destruktif (membutuhkan izin konfirmasi)
  const isDestructive = action === 'click' && isDestructiveElement(element)

  return { isDestructive }
}

export function checkActionBudget(actionCount: number, startTime: number): void {
  if (actionCount >= MAX_UI_ACTIONS_PER_TURN) {
    throw new BridgeSecurityError(
      'MAX_ACTIONS_EXCEEDED',
      `Batas maksimal ${MAX_UI_ACTIONS_PER_TURN} aksi UI per sesi telah tercapai.`
    )
  }

  if (Date.now() - startTime >= UI_ACTION_TIMEOUT_MS) {
    throw new BridgeSecurityError(
      'ACTION_TIMEOUT',
      'Batas waktu eksekusi UI Bridge (60 detik) telah berakhir.'
    )
  }
}
