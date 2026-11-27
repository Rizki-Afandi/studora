/**
 * Pengelola Referensi Elemen DOM UI Bridge (§11)
 * - Menggunakan WeakRef dan penanda unik untuk mencegah kebocoran memori.
 * - Mendeteksi elemen yang telah terlepas dari DOM (STALE_REF).
 */

export class StaleRefError extends Error {
  code = 'STALE_REF'
  constructor(ref: string) {
    super(`Elemen UI dengan referensi "${ref}" sudah tidak tersedia di halaman (stale reference).`)
    this.name = 'StaleRefError'
  }
}

class DomRefStore {
  private refCounter = 0
  private refToWeakMap = new Map<string, WeakRef<Element>>()
  private elementToRefMap = new WeakMap<Element, string>()
  private elementToShortRefMap = new WeakMap<Element, string>()

  /**
   * Mendaftarkan elemen dan mengembalikan ID referensi stabil ("ref_1", "ref_2", dst.)
   * Mendukung alias pendek "@e1" untuk OPT-B05.
   */
  register(element: Element, format: 'default' | 'short' = 'default'): string {
    const existingRef = this.elementToRefMap.get(element)
    const existingShort = this.elementToShortRefMap.get(element)
    if (existingRef && this.refToWeakMap.has(existingRef)) {
      return format === 'short' ? (existingShort || `@e${existingRef.replace('ref_', '')}`) : existingRef
    }

    this.refCounter++
    const ref = `ref_${this.refCounter}`
    const shortRef = `@e${this.refCounter}`

    const weakRef = new WeakRef(element)
    this.refToWeakMap.set(ref, weakRef)
    this.refToWeakMap.set(shortRef, weakRef)
    this.elementToRefMap.set(element, ref)
    this.elementToShortRefMap.set(element, shortRef)

    // Simpan juga sebagai atribut DOM untuk kemudahan inspeksi dan debugging
    try {
      element.setAttribute('data-ai-ref', ref)
      element.setAttribute('data-ai-eref', shortRef)
    } catch {
      // Abaikan jika elemen read-only
    }

    return format === 'short' ? shortRef : ref
  }

  /**
   * Mengambil elemen DOM berdasarkan string ref (baik "ref_1" maupun "@e1").
   * Melempar StaleRefError jika elemen sudah ter-garbage collect atau lepas dari dokumen.
   */
  getElement(ref: string): Element {
    let weakRef = this.refToWeakMap.get(ref)
    if (!weakRef && ref.startsWith('@e')) {
      // Coba fallback format ref_
      const num = ref.slice(2)
      weakRef = this.refToWeakMap.get(`ref_${num}`)
    } else if (!weakRef && ref.startsWith('ref_')) {
      // Coba fallback format @e
      const num = ref.slice(4)
      weakRef = this.refToWeakMap.get(`@e${num}`)
    }

    if (!weakRef) {
      // Coba cari fallback via attribute selector jika DOM re-rendered
      if (typeof document !== 'undefined') {
        const fallback = document.querySelector(`[data-ai-ref="${ref}"], [data-ai-eref="${ref}"]`)
        if (fallback) {
          this.refToWeakMap.set(ref, new WeakRef(fallback))
          this.elementToRefMap.set(fallback, ref)
          return fallback
        }
      }
      throw new StaleRefError(ref)
    }

    const element = weakRef.deref()
    if (!element) {
      this.refToWeakMap.delete(ref)
      throw new StaleRefError(ref)
    }

    // Pastikan elemen masih terpasang pada DOM aktif
    if (typeof document !== 'undefined' && !document.contains(element)) {
      throw new StaleRefError(ref)
    }

    return element
  }

  has(ref: string): boolean {
    try {
      this.getElement(ref)
      return true
    } catch {
      return false
    }
  }

  clear(): void {
    this.refCounter = 0
    this.refToWeakMap.clear()
  }
}

export const domRefs = new DomRefStore()

