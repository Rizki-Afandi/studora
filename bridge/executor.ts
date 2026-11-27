/**
 * Pelaksana Perintah UI Bridge (§11)
 * - Mengeksekusi aksi ui_* (click, type, navigate, scroll, select, snapshot)
 * - Menerapkan native value setter untuk komponen React terkontrol
 * - Menunggu antarmuka tenang (waitForIdle) setelah aksi
 * - Menegakkan anggaran aksi (maks 25) dan batas waktu (60 dtk)
 * - Mengintegrasikan interupsi darurat (Esc / Stop) via AbortSignal
 * - Mencegat aksi destruktif untuk meminta izin pengguna via kartu dialog
 */

import { domRefs } from './refs'
import { validateTarget, validateNavigation, checkActionBudget, BridgeSecurityError } from './policy'
import { captureSnapshot, PageSnapshot } from './snapshot'
import { getElementA11yMeta } from './a11y'

export interface DestructiveConfirmationRequest {
  id: string
  ref: string
  actionName: string
  targetName: string
  resolve: (confirmed: boolean) => void
}

export type HighlightCallback = (target: Element | null, summary?: string) => void
export type ConfirmCallback = (request: DestructiveConfirmationRequest) => Promise<boolean>

export class BridgeExecutor {
  private actionCount = 0
  private startTime = 0
  private abortController: AbortController | null = null
  private onHighlight: HighlightCallback | null = null
  private onConfirm: ConfirmCallback | null = null
  private routerPush: ((path: string) => void) | null = null

  /**
   * Reset anggaran untuk giliran chat baru
   */
  startSession() {
    this.actionCount = 0
    this.startTime = Date.now()
    this.abortController = new AbortController()
  }

  setHighlightCallback(cb: HighlightCallback | null) {
    this.onHighlight = cb
  }

  setConfirmCallback(cb: ConfirmCallback | null) {
    this.onConfirm = cb
  }

  setRouterPush(pushFn: ((path: string) => void) | null) {
    this.routerPush = pushFn
  }

  abort(reason = 'Interupsi pengguna (Esc / Hentikan)') {
    if (this.abortController) {
      this.abortController.abort(new Error(reason))
    }
    if (this.onHighlight) {
      this.onHighlight(null)
    }
  }

  getActionCount() {
    return this.actionCount
  }

  getSignal(): AbortSignal | undefined {
    return this.abortController?.signal
  }

  private checkPreconditions() {
    if (this.abortController?.signal.aborted) {
      throw new BridgeSecurityError('ACTION_ABORTED', 'Aksi UI dihentikan oleh pengguna.')
    }
    if (this.startTime === 0) {
      this.startTime = Date.now()
    }
    checkActionBudget(this.actionCount, this.startTime)
    this.actionCount++
  }

  /**
   * Menunggu UI tenang (waitForIdle): microtasks, RAF, dan jeda stabilisasi
   */
  async waitForIdle(ms = 80): Promise<void> {
    if (typeof window === 'undefined') return

    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTimeout(resolve, ms)
        })
      })
    })
  }

  /**
   * Eksekusi ui_click
   */
  async click(ref: string, reason?: string): Promise<{ success: boolean; message: string }> {
    this.checkPreconditions()

    const element = domRefs.getElement(ref)
    const { isDestructive } = validateTarget(element, 'click')
    const meta = getElementA11yMeta(element)

    // Cek apakah aksi destruktif: WAJIB konfirmasi pengguna lewat kartu izin
    if (isDestructive) {
      let userApproved = false
      if (this.onConfirm) {
        userApproved = await this.onConfirm({
          id: `confirm_${Date.now()}`,
          ref,
          actionName: 'Hapus / Destruktif',
          targetName: meta.name || element.tagName.toLowerCase(),
          resolve: () => {},
        })
      }

      if (!userApproved) {
        throw new BridgeSecurityError(
          'USER_CONFIRMATION_REJECTED',
          `Aksi destruktif pada elemen "${meta.name || ref}" dibatalkan karena tidak disetujui pengguna.`
        )
      }
    }

    if (this.onHighlight) {
      this.onHighlight(element, `Mengklik [${meta.name || ref}]`)
    }

    try {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    } catch {
      // Abaikan jika tidak didukung di environment tertentu
    }

    // Urutan event sintetis yang meniru klik fisik pengguna
    const pointerDown = new MouseEvent('pointerdown', { bubbles: true, cancelable: true })
    const mouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    const mouseUp = new MouseEvent('mouseup', { bubbles: true, cancelable: true })
    const clickEvt = new MouseEvent('click', { bubbles: true, cancelable: true })

    if (element instanceof HTMLElement) {
      element.focus()
    }
    element.dispatchEvent(pointerDown)
    element.dispatchEvent(mouseDown)
    element.dispatchEvent(mouseUp)
    element.dispatchEvent(clickEvt)

    await this.waitForIdle()

    if (this.onHighlight) {
      this.onHighlight(null)
    }

    return {
      success: true,
      message: `Berhasil mengklik elemen "${meta.name || ref}". ${reason ? `(Alasan: ${reason})` : ''}`.trim(),
    }
  }

  /**
   * Eksekusi ui_type: menggunakan native value setter agar React controlled input terbarui
   */
  async type(
    ref: string,
    text: string,
    clearBefore = false,
    reason?: string
  ): Promise<{ success: boolean; message: string }> {
    this.checkPreconditions()

    const element = domRefs.getElement(ref)
    validateTarget(element, 'type')

    if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
      throw new BridgeSecurityError(
        'INVALID_INPUT_TARGET',
        `Elemen "${ref}" bukan elemen input teks atau textarea yang dapat diketik.`
      )
    }

    const meta = getElementA11yMeta(element)

    if (this.onHighlight) {
      this.onHighlight(element, `Mengetik pada [${meta.name || ref}]`)
    }

    try {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
      element.focus()
    } catch {
      // Abaikan
    }

    const currentVal = element.value || ''
    const finalVal = clearBefore ? text : `${currentVal}${text}`

    // Native setter untuk memintas pembungkusan controlled component React
    const prototype =
      element instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value')

    if (descriptor && descriptor.set) {
      descriptor.set.call(element, finalVal)
    } else {
      element.value = finalVal
    }

    // Picu event input dan change agar React state reaktif
    element.dispatchEvent(new Event('input', { bubbles: true }))
    element.dispatchEvent(new Event('change', { bubbles: true }))

    await this.waitForIdle()

    if (this.onHighlight) {
      this.onHighlight(null)
    }

    return {
      success: true,
      message: `Berhasil mengetikkan teks pada "${meta.name || ref}". ${reason ? `(Alasan: ${reason})` : ''}`.trim(),
    }
  }

  /**
   * Eksekusi ui_navigate: memvalidasi allowlist dan memicu router Next.js atau location.assign
   */
  async navigate(
    path: string,
    reason?: string
  ): Promise<{ success: boolean; message: string; path: string; snapshot?: PageSnapshot }> {
    this.checkPreconditions()

    const cleanPath = validateNavigation(path)

    if (this.onHighlight) {
      this.onHighlight(null, `Navigasi ke ${cleanPath}`)
    }

    if (this.routerPush) {
      this.routerPush(cleanPath)
    } else if (typeof window !== 'undefined') {
      window.location.assign(cleanPath)
    }

    await this.waitForIdle(200)

    // OPT-B10: Auto-snapshot setelah navigasi (mengembalikan snapshot ringkas di giliran yang sama)
    const optB10Enabled = process.env.OPT_B10 !== 'false'
    const snapshot = optB10Enabled ? captureSnapshot(null, { compact: true }) : undefined

    return {
      success: true,
      path: cleanPath,
      message: optB10Enabled ? 'ok' : `Berhasil berpindah ke rute "${cleanPath}". ${reason ? `(Alasan: ${reason})` : ''}`.trim(),
      snapshot,
    }
  }

  /**
   * Eksekusi ui_batch (§7.5 & OPT-B08): menjalankan rangkaian aksi berantai di klien dalam satu giliran model
   */
  async batch(
    actions: Array<{
      op: 'click' | 'type' | 'scroll' | 'select' | 'fill'
      ref?: string
      text?: string
      value?: string
      clearBefore?: boolean
      find?: { role?: string; name?: string; within?: 'main' | 'dialog' }
    }>,
    stopOnError = true
  ): Promise<{ success: boolean; message: string; results: string[] }> {
    if (actions.length > 8) {
      throw new BridgeSecurityError('MAX_BATCH_SIZE_EXCEEDED', 'Maksimal 8 aksi per ui_batch.')
    }

    const stepResults: string[] = []
    let failed = false

    for (let i = 0; i < actions.length; i++) {
      const act = actions[i]
      const stepNum = i + 1

      try {
        let targetRef = act.ref

        // Pencari semantik find:{role,name,within} jika ref tidak ada
        if (!targetRef && act.find) {
          const matched = this.findElement(act.find)
          if (matched) {
            targetRef = domRefs.register(matched, 'short')
          } else {
            throw new BridgeSecurityError(
              'ELEMENT_NOT_FOUND',
              `Elemen dengan peran "${act.find.role}" nama "${act.find.name}" tidak ditemukan.`
            )
          }
        }

        if (!targetRef && act.op !== 'scroll') {
          throw new BridgeSecurityError('MISSING_TARGET_REF', `Aksi ke-${stepNum} tidak memiliki target ref.`)
        }

        if (act.op === 'click') {
          await this.click(targetRef!)
          stepResults.push(`${stepNum} ok`)
        } else if (act.op === 'type' || act.op === 'fill') {
          await this.type(targetRef!, act.text || act.value || '', act.clearBefore)
          stepResults.push(`${stepNum} ok`)
        } else if (act.op === 'select') {
          await this.select(targetRef!, act.value || act.text || '')
          stepResults.push(`${stepNum} ok`)
        } else if (act.op === 'scroll') {
          await this.scroll('down', 400, targetRef)
          stepResults.push(`${stepNum} ok`)
        }
      } catch (err) {
        failed = true
        const errCode = err instanceof BridgeSecurityError ? err.code : 'ERROR'
        stepResults.push(`${stepNum} err ${errCode}`)
        if (stopOnError) break
      }
    }

    const summary = stepResults.join(' · ')
    return {
      success: !failed,
      message: summary,
      results: stepResults,
    }
  }

  /**
   * Eksekusi ui_form_fill (OPT-B08)
   */
  async formFill(params: {
    formRef?: string
    values: Record<string, string>
    submit?: boolean
  }): Promise<{ success: boolean; message: string }> {
    this.checkPreconditions()

    const container = params.formRef
      ? domRefs.getElement(params.formRef)
      : typeof document !== 'undefined'
      ? document.querySelector('form, [role="form"], dialog, [role="dialog"], main') || document.body
      : null

    if (!container) {
      throw new BridgeSecurityError('FORM_NOT_FOUND', 'Kontainer form tidak ditemukan.')
    }

    const filledFields: string[] = []

    for (const [fieldName, val] of Object.entries(params.values)) {
      // Cari elemen input dengan data-ai-field, name, atau id yang cocok
      const inputEl = container.querySelector(
        `[data-ai-field="${fieldName}"], input[name="${fieldName}"], textarea[name="${fieldName}"], select[name="${fieldName}"]`
      )
      if (inputEl) {
        const ref = domRefs.register(inputEl, 'short')
        if (inputEl instanceof HTMLSelectElement) {
          await this.select(ref, val)
        } else if (inputEl instanceof HTMLInputElement || inputEl instanceof HTMLTextAreaElement) {
          await this.type(ref, val, true)
        }
        filledFields.push(fieldName)
      }
    }

    if (params.submit) {
      const submitBtn = container.querySelector('button[type="submit"], input[type="submit"], button.submit')
      if (submitBtn) {
        const ref = domRefs.register(submitBtn, 'short')
        await this.click(ref, 'Submit form otomatis')
      }
    }

    return {
      success: true,
      message: `ok (terisi: ${filledFields.join(', ') || '0 field'}${params.submit ? ', tersubmit' : ''})`,
    }
  }

  /**
   * Eksekusi ui_read (OPT-B09)
   */
  async read(params: {
    ref?: string
    scope?: 'main' | 'dialog' | 'full'
    kind?: 'text' | 'value' | 'attrs'
    max_chars?: number
  }): Promise<{ success: boolean; content: string }> {
    this.checkPreconditions()

    let target: Element | null = null
    if (params.ref) {
      target = domRefs.getElement(params.ref)
    } else if (typeof document !== 'undefined') {
      const sel = params.scope === 'dialog' ? 'dialog, [role="dialog"]' : 'main'
      target = document.querySelector(sel) || document.body
    }

    if (!target) {
      throw new BridgeSecurityError('TARGET_NOT_FOUND', 'Target pembacaan tidak ditemukan.')
    }

    const maxChars = params.max_chars || 600
    let text = ''

    if (params.kind === 'value' && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
      text = target.value || ''
    } else if (params.kind === 'attrs') {
      const attrs = Array.from(target.attributes).map((a) => `${a.name}="${a.value}"`)
      text = attrs.join(' ')
    } else {
      text = (target.textContent || '').trim().replace(/\s+/g, ' ')
    }

    if (text.length > maxChars) {
      text = text.slice(0, maxChars) + '…'
    }

    return {
      success: true,
      content: text,
    }
  }

  /**
   * Eksekusi ui_find (OPT-B09)
   */
  async find(params: {
    query: string
    role?: string
    limit?: number
  }): Promise<{ success: boolean; results: Array<{ ref: string; role: string; label: string }> }> {
    this.checkPreconditions()

    const limit = params.limit || 3
    const qLower = params.query.toLowerCase()
    const results: Array<{ ref: string; role: string; label: string }> = []

    if (typeof document !== 'undefined') {
      const candidates = document.querySelectorAll('button, a, input, textarea, select, [role], h1, h2, h3, li')
      for (let i = 0; i < candidates.length && results.length < limit; i++) {
        const el = candidates[i]
        const text = (el.textContent || '').toLowerCase()
        const ariaLabel = (el.getAttribute('aria-label') || '').toLowerCase()
        const meta = getElementA11yMeta(el)

        if (text.includes(qLower) || ariaLabel.includes(qLower)) {
          if (!params.role || (meta.role && meta.role.toLowerCase().includes(params.role.toLowerCase()))) {
            const ref = domRefs.register(el, 'short')
            results.push({
              ref,
              role: meta.role || el.tagName.toLowerCase(),
              label: (meta.name || el.textContent || '').slice(0, 50),
            })
          }
        }
      }
    }

    return {
      success: true,
      results,
    }
  }

  /**
   * Helper pencari elemen semantik find:{role, name, within}
   */
  private findElement(criteria: { role?: string; name?: string; within?: 'main' | 'dialog' }): Element | null {
    if (typeof document === 'undefined') return null

    const rootSel = criteria.within === 'dialog' ? 'dialog, [role="dialog"]' : 'main, body'
    const scopeEl = document.querySelector(rootSel) || document.body

    const elements = scopeEl.querySelectorAll('*')
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i]
      const meta = getElementA11yMeta(el)
      const roleMatch = !criteria.role || (meta.role && meta.role.toLowerCase() === criteria.role.toLowerCase())
      const nameMatch = !criteria.name || (meta.name && meta.name.toLowerCase().includes(criteria.name.toLowerCase()))

      if (roleMatch && nameMatch) {
        return el
      }
    }
    return null
  }

  /**
   * Eksekusi ui_scroll: menggulir halaman atau elemen tertentu
   */
  async scroll(
    direction: 'up' | 'down' | 'top' | 'bottom',
    amount = 400,
    ref?: string
  ): Promise<{ success: boolean; message: string }> {
    this.checkPreconditions()

    let targetElement: Element | null = null
    if (ref) {
      targetElement = domRefs.getElement(ref)
      validateTarget(targetElement, 'scroll')
    }

    if (targetElement) {
      if (direction === 'top') {
        targetElement.scrollTo({ top: 0, behavior: 'smooth' })
      } else if (direction === 'bottom') {
        targetElement.scrollTo({ top: targetElement.scrollHeight, behavior: 'smooth' })
      } else if (direction === 'up') {
        targetElement.scrollBy({ top: -amount, behavior: 'smooth' })
      } else {
        targetElement.scrollBy({ top: amount, behavior: 'smooth' })
      }
    } else if (typeof window !== 'undefined') {
      if (direction === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else if (direction === 'bottom') {
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
      } else if (direction === 'up') {
        window.scrollBy({ top: -amount, behavior: 'smooth' })
      } else {
        window.scrollBy({ top: amount, behavior: 'smooth' })
      }
    }

    await this.waitForIdle(100)

    return {
      success: true,
      message: `Berhasil menggulir halaman ke arah ${direction}.`,
    }
  }

  /**
   * Eksekusi ui_select: memilih opsi pada dropdown HTMLSelectElement
   */
  async select(
    ref: string,
    value: string,
    reason?: string
  ): Promise<{ success: boolean; message: string }> {
    this.checkPreconditions()

    const element = domRefs.getElement(ref)
    validateTarget(element, 'select')

    if (!(element instanceof HTMLSelectElement)) {
      throw new BridgeSecurityError(
        'INVALID_SELECT_TARGET',
        `Elemen "${ref}" bukan elemen dropdown select.`
      )
    }

    const meta = getElementA11yMeta(element)

    if (this.onHighlight) {
      this.onHighlight(element, `Memilih opsi "${value}" pada [${meta.name || ref}]`)
    }

    element.value = value
    element.dispatchEvent(new Event('input', { bubbles: true }))
    element.dispatchEvent(new Event('change', { bubbles: true }))

    await this.waitForIdle()

    if (this.onHighlight) {
      this.onHighlight(null)
    }

    return {
      success: true,
      message: `Berhasil memilih opsi "${value}" pada "${meta.name || ref}". ${reason ? `(Alasan: ${reason})` : ''}`.trim(),
    }
  }

  /**
   * Eksekusi ui_get_page_snapshot
   */
  snapshot(reason?: string): PageSnapshot {
    this.checkPreconditions()
    if (this.onHighlight && reason) {
      this.onHighlight(null, `Snapshot: ${reason}`)
    }
    const pageSnap = captureSnapshot()
    return pageSnap
  }
}

export const bridgeExecutor = new BridgeExecutor()
