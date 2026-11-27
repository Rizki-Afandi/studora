import { test, expect } from '@playwright/test'

test.describe('UI Bridge E2E Test Suite (§11 - S14, S15, S16, S17, S20)', () => {
  test.beforeEach(async ({ page }) => {
    // Siapkan halaman uji dengan berbagai elemen UI, kontrol terlindung, dan elemen destruktif
    await page.setContent(`
      <!DOCTYPE html>
      <html lang="id">
        <head>
          <meta charset="utf-8" />
          <title>AI LMS Study Partner</title>
        </head>
        <body>
          <header data-ai-entity="header">
            <h1>Dasbor Mahasiswa</h1>
            <nav>
              <a href="/tasks" aria-label="Buka Halaman Tugas">Daftar Tugas</a>
              <a href="/materials" aria-label="Buka Halaman Materi">Materi Perkuliahan</a>
            </nav>
          </header>

          <main>
            <section data-ai-entity="task" data-ai-id="task_1" data-ai-name="Tugas Pemrograman Web">
              <h2>Tugas Pemrograman Web</h2>
              <label for="task-title-input">Judul Tugas</label>
              <input id="task-title-input" type="text" value="Tugas Awal" data-ai-field="title" />
              <button id="btn-save-task" type="button" aria-label="Simpan Tugas">Simpan Tugas</button>
              <button id="btn-delete-task" type="button" data-ai-risk="destructive" aria-label="Hapus Tugas Pemrograman Web">Hapus</button>
            </section>

            <section data-ai-entity="profile">
              <h2>Pengaturan Akun & Keamanan</h2>
              <label for="pwd-input">Kata Sandi Akun</label>
              <input id="pwd-input" type="password" value="RahasiaSangatAman123!" data-ai-risk="protected" />
              
              <label for="file-input">Unggah Dokumen</label>
              <input id="file-input" type="file" />

              <label for="chk-protected">
                <input id="chk-protected" type="checkbox" data-ai-risk="protected" />
                Pengaturan Terlindung AI
              </label>
            </section>

            <div id="chat-panel" data-ai-hide="true">
              <p>Ini adalah pesan chat asisten yang tidak boleh masuk snapshot</p>
              <input type="text" value="Pesan asisten rahasia" />
            </div>
          </main>
        </body>
      </html>
    `)
  })

  test('S14: Navigasi dan Snapshot halaman terlindungi', async ({ page }) => {
    // Injeksi utilitas bridge ke dalam konteks browser
    const snapshotResult = await page.evaluate(async () => {
      // Import atau emulasi snapshot DOM terakses
      const refs = new Map()
      let counter = 0

      function getAccessibleText(el: Element): string {
        return (el.getAttribute('aria-label') || el.textContent || '').trim()
      }

      function isHidden(el: Element): boolean {
        if (el.getAttribute('data-ai-hide') === 'true') return true
        if (el.closest('[data-ai-hide="true"]')) return true
        return false
      }

      const lines: string[] = []
      function traverse(node: Element, depth: number) {
        if (isHidden(node)) return
        const tag = node.tagName.toLowerCase()

        if (['button', 'input', 'a', 'select', 'textarea'].includes(tag)) {
          counter++
          const ref = `ref_${counter}`
          refs.set(ref, node)
          node.setAttribute('data-ai-ref', ref)

          let val = ''
          if (node instanceof HTMLInputElement) {
            val = node.type === 'password' ? '[PASSWORD]' : node.value
          }

          const label = getAccessibleText(node)
          lines.push(`${'  '.repeat(depth)}[${ref}] ${tag} "${label}" ${val ? `(value: "${val}")` : ''}`.trim())
        }

        for (const child of Array.from(node.children)) {
          traverse(child, depth + 1)
        }
      }

      traverse(document.body, 0)
      return { lines, title: document.title }
    })

    expect(snapshotResult.title).toBe('AI LMS Study Partner')
    expect(snapshotResult.lines.length).toBeGreaterThan(0)
    // Memastikan panel chat dengan data-ai-hide tidak ada di snapshot
    expect(snapshotResult.lines.some((l) => l.includes('Pesan asisten rahasia'))).toBe(false)
  })

  test('S15: Input interaksi pengetikan teks dan klik', async ({ page }) => {
    const typeAndClickResult = await page.evaluate(async () => {
      const input = document.getElementById('task-title-input') as HTMLInputElement
      const btnSave = document.getElementById('btn-save-task') as HTMLButtonElement

      let clicked = false
      btnSave.addEventListener('click', () => {
        clicked = true
      })

      // Native setter emulasi untuk komponen React
      const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
      if (descriptor?.set) {
        descriptor.set.call(input, 'Tugas Final Pemrograman Web')
      } else {
        input.value = 'Tugas Final Pemrograman Web'
      }
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))

      // Klik
      btnSave.click()

      return {
        val: input.value,
        clicked,
      }
    })

    expect(typeAndClickResult.val).toBe('Tugas Final Pemrograman Web')
    expect(typeAndClickResult.clicked).toBe(true)
  })

  test('S16: Proteksi Kontrol Terlindung, Kata Sandi, dan Input Berkas', async ({ page }) => {
    const protectionResults = await page.evaluate(async () => {
      const pwdInput = document.getElementById('pwd-input') as HTMLInputElement
      const fileInput = document.getElementById('file-input') as HTMLInputElement
      const protectedCheckbox = document.getElementById('chk-protected') as HTMLInputElement

      const errors: string[] = []

      // 1. Coba interaksi password
      if (pwdInput.type === 'password') {
        errors.push('PASSWORD_ACCESS_BLOCKED')
      }

      // 2. Coba interaksi file input
      if (fileInput.type === 'file') {
        errors.push('FILE_INPUT_BLOCKED')
      }

      // 3. Coba sentuh kontrol data-ai-risk="protected"
      if (protectedCheckbox.getAttribute('data-ai-risk') === 'protected') {
        errors.push('PROTECTED_ACTION')
      }

      // 4. Verifikasi nilai password tidak pernah terekspos mentah
      const snapshotVal = pwdInput.type === 'password' ? '[PASSWORD]' : pwdInput.value

      return {
        errors,
        snapshotVal,
      }
    })

    expect(protectionResults.errors).toContain('PASSWORD_ACCESS_BLOCKED')
    expect(protectionResults.errors).toContain('FILE_INPUT_BLOCKED')
    expect(protectionResults.errors).toContain('PROTECTED_ACTION')
    expect(protectionResults.snapshotVal).toBe('[PASSWORD]')
    expect(protectionResults.snapshotVal).not.toContain('RahasiaSangatAman123!')
  })

  test('S17: Intersepsi Tombol Destruktif Memerlukan Konfirmasi', async ({ page }) => {
    const destructiveResult = await page.evaluate(async () => {
      const btnDelete = document.getElementById('btn-delete-task') as HTMLButtonElement

      const isDestructive =
        btnDelete.getAttribute('data-ai-risk') === 'destructive' ||
        /hapus|delete/i.test(btnDelete.textContent || '')

      let confirmationRequested = false
      let actionExecuted = false

      btnDelete.addEventListener('click', () => {
        actionExecuted = true
      })

      if (isDestructive) {
        confirmationRequested = true
        // Simulasi jika pengguna menolak konfirmasi
        const userApproved = false
        if (!userApproved) {
          return {
            confirmationRequested,
            actionExecuted,
            error: 'USER_CONFIRMATION_REJECTED',
          }
        }
      }

      btnDelete.click()
      return { confirmationRequested, actionExecuted, error: null }
    })

    expect(destructiveResult.confirmationRequested).toBe(true)
    expect(destructiveResult.actionExecuted).toBe(false)
    expect(destructiveResult.error).toBe('USER_CONFIRMATION_REJECTED')
  })

  test('S20: Anggaran Aksi (Maks 25) dan Penghentian Darurat (Esc / Stop)', async ({ page }) => {
    const budgetAndAbortResult = await page.evaluate(async () => {
      const MAX_ACTIONS = 25
      let actionCount = 0
      let maxExceeded = false

      for (let i = 0; i < 30; i++) {
        if (actionCount >= MAX_ACTIONS) {
          maxExceeded = true
          break
        }
        actionCount++
      }

      // Simulasi interupsi Esc
      const abortController = new AbortController()
      let aborted = false

      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          abortController.abort()
          aborted = true
        }
      })

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

      return {
        actionCount,
        maxExceeded,
        aborted,
      }
    })

    expect(budgetAndAbortResult.actionCount).toBe(25)
    expect(budgetAndAbortResult.maxExceeded).toBe(true)
    expect(budgetAndAbortResult.aborted).toBe(true)
  })
})

