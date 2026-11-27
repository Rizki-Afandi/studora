import 'dotenv/config'

// Mock 'server-only' for standalone node integration scripts
try {
  const serverOnlyPath = require.resolve('server-only')
  require.cache[serverOnlyPath] = {
    id: serverOnlyPath,
    filename: serverOnlyPath,
    loaded: true,
    exports: {},
  } as unknown as NodeJS.Module
} catch {
  // Ignored if server-only not found
}

import {
  validateNavigation,
  validateTarget,
  isDestructiveElement,
  checkActionBudget,
  BridgeSecurityError,
  ROUTE_ALLOWLIST,
  MAX_UI_ACTIONS_PER_TURN,
} from '../bridge/policy'
import { domRefs, StaleRefError } from '../bridge/refs'
import { getElementA11yMeta } from '../bridge/a11y'
import { isElementHidden } from '../bridge/snapshot'
import { CLIENT_TOOLS } from '../server/ai/tools/client-tools'

// Minimal DOM mocks for Node.js environment
class MockElement {
  tagName: string
  attributes = new Map<string, string>()
  children: MockElement[] = []
  textContent = ''
  value = ''
  type = 'text'
  disabled = false

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase()
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) || null
  }

  setAttribute(name: string, val: string): void {
    this.attributes.set(name, val)
  }

  hasAttribute(name: string): boolean {
    return this.attributes.has(name)
  }

  closest(selector: string): MockElement | null {
    if (selector.includes('data-ai-risk="protected"') && this.getAttribute('data-ai-risk') === 'protected') {
      return this
    }
    if (selector.includes('data-ai-risk="destructive"') && this.getAttribute('data-ai-risk') === 'destructive') {
      return this
    }
    if (selector.includes('data-ai-hide="true"') && this.getAttribute('data-ai-hide') === 'true') {
      return this
    }
    return null
  }
}

class MockInputElement extends MockElement {
  constructor(type = 'text', value = '') {
    super('INPUT')
    this.type = type
    this.value = value
  }
}

// Pasang ke global agar instanceof bekerja
;(global as unknown as { HTMLInputElement: unknown }).HTMLInputElement = MockInputElement
;(global as unknown as { Element: unknown }).Element = MockElement

async function runC5IntegrationTests() {
  console.log(`\n======================================================`)
  console.log(`     FASE C5 INTEGRATION TESTS (UI Bridge Security)    `)
  console.log(`======================================================\n`)

  let passed = 0
  let failed = 0

  function assert(condition: boolean, msg: string) {
    if (condition) {
      console.log(`  ✓ ${msg}`)
      passed++
    } else {
      console.error(`  ✗ GAGAL: ${msg}`)
      failed++
    }
  }

  // --- UJI 1: S14 - Navigasi Rute Allowlist & Blokir Lintas Origin ---
  console.log(`[Test 1] S14: Navigasi Rute Allowlist & Blokir Lintas Origin`)
  try {
    assert(ROUTE_ALLOWLIST.length >= 10, 'ROUTE_ALLOWLIST mencakup semua rute utama aplikasi')
    for (const route of ['/tasks', '/materials', '/quizzes', '/study-plans', '/workflows', '/profile', '/dashboard']) {
      const validated = validateNavigation(route)
      assert(validated === route, `Rute allowlist "${route}" berhasil divalidasi`)
    }

    let routeBlocked = false
    try {
      validateNavigation('/admin/secret')
    } catch (e) {
      if (e instanceof BridgeSecurityError && e.code === 'ROUTE_NOT_ALLOWED') {
        routeBlocked = true
      }
    }
    assert(routeBlocked, 'Rute di luar allowlist (/admin/secret) berhasil diblokir dengan ROUTE_NOT_ALLOWED')

    let originBlocked = false
    try {
      validateNavigation('https://evil-phishing.com/login')
    } catch (e) {
      if (e instanceof BridgeSecurityError && e.code === 'CROSS_ORIGIN_BLOCKED') {
        originBlocked = true
      }
    }
    assert(originBlocked, 'Navigasi ke URL lintas origin (https://evil-phishing.com) diblokir dengan CROSS_ORIGIN_BLOCKED')
  } catch (err) {
    assert(false, `Test 1 gagal: ${err}`)
  }

  // --- UJI 2: S16 - Kontrol Terlindung, Kata Sandi, dan Input Berkas ---
  console.log(`\n[Test 2] S16: Proteksi Kontrol Terlindung, Sandi, & Berkas`)
  try {
    const pwdInput = new MockInputElement('password', 'SandiRahasia999!')
    let pwdBlocked = false
    try {
      validateTarget(pwdInput as unknown as Element, 'type')
    } catch (e) {
      if (e instanceof BridgeSecurityError && e.code === 'PASSWORD_ACCESS_BLOCKED') {
        pwdBlocked = true
      }
    }
    assert(pwdBlocked, 'Input kata sandi diblokir dari aksi type dengan PASSWORD_ACCESS_BLOCKED')

    const fileInput = new MockInputElement('file')
    let fileBlocked = false
    try {
      validateTarget(fileInput as unknown as Element, 'click')
    } catch (e) {
      if (e instanceof BridgeSecurityError && e.code === 'FILE_INPUT_BLOCKED') {
        fileBlocked = true
      }
    }
    assert(fileBlocked, 'Input berkas (file) diblokir dari manipulasi dengan FILE_INPUT_BLOCKED')

    const protectedCheckbox = new MockElement('INPUT')
    protectedCheckbox.setAttribute('data-ai-risk', 'protected')
    let protectedBlocked = false
    try {
      validateTarget(protectedCheckbox as unknown as Element, 'click')
    } catch (e) {
      if (e instanceof BridgeSecurityError && e.code === 'PROTECTED_ACTION') {
        protectedBlocked = true
      }
    }
    assert(protectedBlocked, 'Kontrol data-ai-risk="protected" diblokir dengan PROTECTED_ACTION')
  } catch (err) {
    assert(false, `Test 2 gagal: ${err}`)
  }

  // --- UJI 3: S16 - Masking Password pada Snapshot & Penyembunyian data-ai-hide ---
  console.log(`\n[Test 3] S16: Masking Kata Sandi & Pengecualian data-ai-hide`)
  try {
    const pwdEl = new MockInputElement('password', 'SuperSecretPassword')
    const a11yMeta = getElementA11yMeta(pwdEl as unknown as Element)
    assert(a11yMeta.value === '[PASSWORD]', 'Nilai input sandi pada metadata a11y disamarkan sebagai [PASSWORD]')
    assert(a11yMeta.value !== 'SuperSecretPassword', 'Nilai teks sandi asli tidak pernah bocor')

    const hiddenChat = new MockElement('DIV')
    hiddenChat.setAttribute('data-ai-hide', 'true')
    assert(isElementHidden(hiddenChat as unknown as Element) === true, 'Elemen data-ai-hide="true" ditandai sebagai hidden')

    const normalDiv = new MockElement('DIV')
    assert(isElementHidden(normalDiv as unknown as Element) === false, 'Elemen normal tidak disembunyikan')
  } catch (err) {
    assert(false, `Test 3 gagal: ${err}`)
  }

  // --- UJI 4: S17 - Deteksi dan Intersepsi Tombol Destruktif ---
  console.log(`\n[Test 4] S17: Deteksi dan Intersepsi Aksi Destruktif`)
  try {
    const btnDestructive = new MockElement('BUTTON')
    btnDestructive.setAttribute('data-ai-risk', 'destructive')
    btnDestructive.textContent = 'Hapus Tugas'
    assert(isDestructiveElement(btnDestructive as unknown as Element), 'Elemen dengan data-ai-risk="destructive" terdeteksi destruktif')

    const btnTextHapus = new MockElement('BUTTON')
    btnTextHapus.textContent = 'Hapus Semua Materi'
    assert(isDestructiveElement(btnTextHapus as unknown as Element), 'Tombol dengan teks "Hapus..." terdeteksi destruktif')

    const btnBatal = new MockElement('BUTTON')
    btnBatal.textContent = 'Batal'
    assert(!isDestructiveElement(btnBatal as unknown as Element), 'Tombol "Batal" tidak terdeteksi destruktif')

    const targetCheck = validateTarget(btnDestructive as unknown as Element, 'click')
    assert(targetCheck.isDestructive === true, 'validateTarget mengembalikan isDestructive: true untuk aksi klik destruktif')
  } catch (err) {
    assert(false, `Test 4 gagal: ${err}`)
  }

  // --- UJI 5: S20 - Batas Anggaran Aksi (Maks 25) & Batas Waktu ---
  console.log(`\n[Test 5] S20: Penegakan Batas Anggaran Aksi & Batas Waktu`)
  try {
    let budgetExceeded = false
    try {
      checkActionBudget(MAX_UI_ACTIONS_PER_TURN, Date.now())
    } catch (e) {
      if (e instanceof BridgeSecurityError && e.code === 'MAX_ACTIONS_EXCEEDED') {
        budgetExceeded = true
      }
    }
    assert(budgetExceeded, `Aksi ke-${MAX_UI_ACTIONS_PER_TURN} memicu MAX_ACTIONS_EXCEEDED`)

    let timeoutExceeded = false
    try {
      checkActionBudget(5, Date.now() - 65_000)
    } catch (e) {
      if (e instanceof BridgeSecurityError && e.code === 'ACTION_TIMEOUT') {
        timeoutExceeded = true
      }
    }
    assert(timeoutExceeded, 'Eksekusi di atas 60 detik memicu ACTION_TIMEOUT')
  } catch (err) {
    assert(false, `Test 5 gagal: ${err}`)
  }

  // --- UJI 6: DomRefStore & STALE_REF Detection ---
  console.log(`\n[Test 6] DomRefStore & Deteksi STALE_REF`)
  try {
    const testEl = new MockElement('BUTTON')
    const ref = domRefs.register(testEl as unknown as Element)
    assert(ref.startsWith('ref_'), `Registrasi elemen menghasilkan referensi stabil: ${ref}`)

    const sameRef = domRefs.register(testEl as unknown as Element)
    assert(ref === sameRef, 'Registrasi elemen yang sama menghasilkan ID referensi yang identik')

    let staleDetected = false
    try {
      domRefs.getElement('ref_non_existent_999')
    } catch (e) {
      if (e instanceof StaleRefError && e.code === 'STALE_REF') {
        staleDetected = true
      }
    }
    assert(staleDetected, 'Pencarian referensi tidak dikenal melempar StaleRefError dengan kode STALE_REF')
  } catch (err) {
    assert(false, `Test 6 gagal: ${err}`)
  }

  // --- UJI 7: Skema Client Tools (AI SDK Spesifikasi) ---
  console.log(`\n[Test 7] Skema Client Tools untuk AI SDK`)
  try {
    const toolNames = ['ui_click', 'ui_type', 'ui_navigate', 'ui_scroll', 'ui_select', 'ui_get_page_snapshot', 'ask_user'] as const
    for (const name of toolNames) {
      const toolDef = CLIENT_TOOLS[name]
      assert(!!toolDef, `Tool klien "${name}" terdaftar`)
      // AI SDK client tool rule: TANPA properti execute di server!
      assert(!('execute' in toolDef), `Tool klien "${name}" TIDAK memiliki properti execute (spesifikasi AI SDK)`)
      assert(!!toolDef.parameters, `Tool klien "${name}" memiliki skema parameter Zod`)
    }
  } catch (err) {
    assert(false, `Test 7 gagal: ${err}`)
  }

  console.log(`\n======================================================`)
  console.log(` HASIL: ${passed} LULUS, ${failed} GAGAL`)
  console.log(`======================================================\n`)

  if (failed > 0) {
    process.exit(1)
  }
}

runC5IntegrationTests().catch((err) => {
  console.error('Fatal test error:', err)
  process.exit(1)
})
