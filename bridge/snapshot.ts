/**
 * Pembangun Snapshot DOM Terakses (§11)
 * - Membaca accessibility tree dengan dom-accessibility-api
 * - Melakukan pemangkasan token (token pruning) untuk efisiensi konteks LLM
 * - Melakukan penyamaran sensitif (masking password & kontrol terlindung)
 * - Mengabaikan subtree yang memiliki data-ai-hide="true"
 */

import { domRefs } from './refs'
import { getElementA11yMeta } from './a11y'

export interface PageSnapshot {
  route: string
  title: string
  treeText: string
  interactiveCount: number
  timestamp: string
  snapshotId?: string
  baselineId?: string
  digest?: string
  isDelta?: boolean
}

export interface CaptureSnapshotOptions {
  scope?: 'main' | 'dialog' | 'full'
  mode?: 'interactive' | 'full'
  compact?: boolean
  baselineId?: string
  snapshotId?: string
  previousSnapshotText?: string
}

const ROLE_ABBR_MAP: Record<string, string> = {
  button: 'btn',
  link: 'lnk',
  textbox: 'tb',
  textarea: 'ta',
  select: 'sel',
  combobox: 'cmb',
  checkbox: 'cb',
  switch: 'sw',
  radio: 'rd',
  tab: 'tab',
  menuitem: 'mi',
  option: 'opt',
  slider: 'sld',
  dialog: 'dialog',
  alert: 'alert',
  list: 'list',
}

export function compactRole(role?: string): string {
  if (!role) return 'el'
  return ROLE_ABBR_MAP[role.toLowerCase()] || role.toLowerCase()
}

/**
 * Menghasilkan Digest Halaman ringkas (±100 token) sesuai OPT-B02
 * Contoh: @halaman /tugas "Tugas & Tenggat" · modal=tidak · filter=Semua · 6 tugas (2 segera) · fokus=- · sel=""
 */
export function generatePageDigest(params: {
  route: string
  title: string
  hasModal?: boolean
  filter?: string
  itemCount?: number
  dueSoonCount?: number
  focusedRef?: string
  selectedText?: string
}): string {
  const parts = [
    `@halaman ${params.route} "${params.title || 'Tanpa Judul'}"`,
    `modal=${params.hasModal ? 'ya' : 'tidak'}`,
  ]
  if (params.filter) parts.push(`filter=${params.filter}`)
  if (params.itemCount !== undefined) {
    parts.push(
      `${params.itemCount} item${params.dueSoonCount ? ` (${params.dueSoonCount} segera)` : ''}`
    )
  }
  parts.push(`fokus=${params.focusedRef || '-'}`)
  parts.push(`sel="${params.selectedText ? params.selectedText.slice(0, 30) : ''}"`)
  return parts.join(' · ')
}

/**
 * Menghitung Delta Snapshot antara base snapshot dan current snapshot (OPT-B06)
 * Format tata bahasa §7.5:
 * Δ s12→s13 /tugas
 * + T7 "Laporan Praktikum" · Tugas · Rab 10 Des → @e40[cb ☐] @e41[btn "Ubah"] @e42[btn! "Hapus"]
 * ~ @e1[tab] "Semua"   (sebelumnya terpilih)
 * - T3
 */
export function generateDeltaSnapshot(
  baseSnapshotText: string,
  currentSnapshotText: string,
  fromId: string,
  toId: string,
  route: string
): { deltaText: string; isDelta: boolean } {
  const baseLines = baseSnapshotText.split('\n').map((l) => l.trim()).filter(Boolean)
  const currentLines = currentSnapshotText.split('\n').map((l) => l.trim()).filter(Boolean)

  const baseSet = new Set(baseLines)
  const currentSet = new Set(currentLines)

  const addedLines: string[] = []
  const removedLines: string[] = []

  for (const line of currentLines) {
    if (!baseSet.has(line)) {
      addedLines.push(line)
    }
  }

  for (const line of baseLines) {
    if (!currentSet.has(line)) {
      removedLines.push(line)
    }
  }

  // Jika perubahan melebihi 40% dari total node, kirim snapshot penuh
  const totalBase = Math.max(1, baseLines.length)
  const changeRatio = (addedLines.length + removedLines.length) / totalBase
  if (changeRatio > 0.4) {
    return { deltaText: currentSnapshotText, isDelta: false }
  }

  const deltaLines: string[] = [`Δ ${fromId}→${toId} ${route}`]

  for (const line of addedLines) {
    deltaLines.push(`+ ${line}`)
  }

  for (const line of removedLines) {
    // Cari alias entitas (mis. T1, S2) atau ref @eN
    const matchAlias = line.match(/\b([TSPMACQNRFK]\d+)\b/)
    const matchRef = line.match(/(@e\d+)/)
    const identifier = matchAlias ? matchAlias[1] : matchRef ? matchRef[1] : line.slice(0, 30)
    deltaLines.push(`- ${identifier}`)
  }

  return { deltaText: deltaLines.join('\n'), isDelta: true }
}

/**
 * Menerapkan Delta ke Base Snapshot untuk merekonstruksi Snapshot Penuh (Equivalence Test OPT-QA-02)
 */
export function applyDeltaSnapshot(deltaText: string, baseSnapshotText: string): string {
  const deltaLines = deltaText.split('\n').map((l) => l.trim()).filter(Boolean)
  if (deltaLines.length === 0 || !deltaLines[0].startsWith('Δ ')) {
    return deltaText // Bukan delta, kembalikan teks asli
  }

  const baseLines = baseSnapshotText.split('\n').map((l) => l.trim()).filter(Boolean)
  let resultLines = [...baseLines]

  for (let i = 1; i < deltaLines.length; i++) {
    const dLine = deltaLines[i]
    if (dLine.startsWith('+ ')) {
      const added = dLine.slice(2).trim()
      resultLines.push(added)
    } else if (dLine.startsWith('- ')) {
      const removedId = dLine.slice(2).trim()
      resultLines = resultLines.filter(
        (l) => !l.includes(removedId) && !l.startsWith(removedId)
      )
    } else if (dLine.startsWith('~ ')) {
      const mod = dLine.slice(2).trim()
      const matchId = mod.match(/(@e\d+|[TSPMACQNRFK]\d+)/)
      if (matchId) {
        const id = matchId[1]
        resultLines = resultLines.map((l) => (l.includes(id) ? mod : l))
      }
    }
  }

  return resultLines.join('\n')
}

export function isElementHidden(element: Element): boolean {
  if (element.getAttribute('aria-hidden') === 'true') return true
  if (element.getAttribute('data-ai-hide') === 'true') return true
  if (element.closest('[data-ai-hide="true"]')) return true

  if (typeof window !== 'undefined') {
    const style = window.getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return true
    }
  }
  return false
}

export function captureSnapshot(
  rootElement?: Element | null,
  options?: CaptureSnapshotOptions
): PageSnapshot {
  const root = rootElement || (typeof document !== 'undefined' ? document.body : null)
  const route = typeof window !== 'undefined' ? window.location.pathname : '/'
  const title = typeof document !== 'undefined' ? document.title : 'AI Study Partner'
  const snapshotId = options?.snapshotId || `s_${Date.now()}`

  if (!root) {
    return {
      route,
      title,
      treeText: '(Halaman kosong / tidak ada dokumen)',
      interactiveCount: 0,
      timestamp: new Date().toISOString(),
      snapshotId,
    }
  }

  // Bersihkan referensi lama jika capture dari root document
  if (!rootElement) {
    domRefs.clear()
  }

  const isCompact = options?.compact ?? (process.env.OPT_B01 !== 'false')
  const scope = options?.scope || 'main'
  const lines: string[] = []
  let interactiveCount = 0
  let hasModal = false

  if (isCompact) {
    lines.push(`## ${scope}`)
  }

  function traverse(node: Element, depth: number) {
    if (isElementHidden(node)) {
      return
    }

    const tagName = node.tagName.toLowerCase()
    // Lewati tag non-visual
    if (['script', 'style', 'svg', 'path', 'noscript', 'meta', 'link'].includes(tagName)) {
      return
    }

    const meta = getElementA11yMeta(node)
    const entityType = node.getAttribute('data-ai-entity')
    const aiName = node.getAttribute('data-ai-name')
    const aiField = node.getAttribute('data-ai-field')
    const aiRisk = node.getAttribute('data-ai-risk')
    const entityAlias = node.getAttribute('data-ai-alias')

    if (tagName === 'dialog' || meta.role === 'dialog' || node.getAttribute('role') === 'dialog') {
      hasModal = true
    }

    const isMeaningful =
      meta.isInteractive ||
      meta.name ||
      entityType ||
      aiName ||
      /^h[1-6]$/.test(tagName) ||
      ['main', 'header', 'nav', 'footer', 'form', 'section', 'article', 'dialog'].includes(tagName) ||
      node.getAttribute('role') === 'dialog'

    if (isMeaningful) {
      if (isCompact) {
        // Format kompak (§7.5): tag#id.role[state]{label} atau @eN [role*] "Label"
        let shortRef = ''
        if (meta.isInteractive || ['input', 'select', 'textarea', 'button', 'a'].includes(tagName)) {
          shortRef = domRefs.register(node, 'short')
          interactiveCount++
        }

        const roleAbbr = compactRole(meta.role || tagName)
        const isSelected =
          node.getAttribute('aria-selected') === 'true' ||
          node.getAttribute('aria-checked') === 'true' ||
          (typeof HTMLInputElement !== 'undefined' &&
            node instanceof HTMLInputElement &&
            node.checked)
            ? '*'
            : ''
        const isDestructive = aiRisk === 'destructive' ? '!' : ''
        const isProtected = aiRisk === 'protected' ? '⛔' : ''
        const isDisabled = meta.isDisabled ? '✗' : ''
        const stateMark = `${isSelected}${isDestructive}${isProtected}${isDisabled}`

        // Potong nama panjang > 60 karakter dengan … (OPT-B04)
        let label = aiName || meta.name || (node.textContent || '').trim()
        if (label.length > 60) {
          label = label.slice(0, 57) + '…'
        }

        let line = ''
        if (entityAlias) {
          line = `${entityAlias} "${label}"`
        } else if (shortRef) {
          line = `${shortRef} [${roleAbbr}${stateMark}] ${label ? `"${label}"` : ''}`.trim()
        } else {
          line = `[${roleAbbr}${stateMark}] ${label ? `"${label}"` : ''}`.trim()
        }

        // Nilai sensitif
        if (meta.value !== undefined) {
          if (
            tagName === 'input' &&
            ((typeof HTMLInputElement !== 'undefined' &&
              node instanceof HTMLInputElement &&
              node.type === 'password') ||
              node.getAttribute('type') === 'password')
          ) {
            line += ` value="[PASSWORD]"`
          } else if (aiRisk === 'protected') {
            line += ` value="[PROTECTED]"`
          } else if (meta.value) {
            line += ` value="${meta.value.slice(0, 50)}"`
          }
        }

        lines.push('  '.repeat(Math.min(depth, 4)) + line)
      } else {
        // Format legacy / penuh
        const indent = '  '.repeat(depth)
        let line = indent

        if (meta.isInteractive || ['input', 'select', 'textarea', 'button', 'a'].includes(tagName)) {
          const ref = domRefs.register(node, 'default')
          interactiveCount++
          line += `[${ref}] `
        }

        line += `<${tagName}`
        if (meta.role && meta.role !== tagName) {
          line += ` role="${meta.role}"`
        }
        if (aiRisk) {
          line += ` risk="${aiRisk}"`
        }
        if (entityType) {
          line += ` entity="${entityType}"`
        }
        if (aiField) {
          line += ` field="${aiField}"`
        }
        line += '>'

        let label = aiName || meta.name
        if (label) {
          if (label.length > 60) label = label.slice(0, 57) + '…'
          line += ` "${label}"`
        }

        if (meta.value !== undefined) {
          if (
            tagName === 'input' &&
            ((typeof HTMLInputElement !== 'undefined' &&
              node instanceof HTMLInputElement &&
              node.type === 'password') ||
              node.getAttribute('type') === 'password')
          ) {
            line += ` value="[PASSWORD]"`
          } else if (aiRisk === 'protected') {
            line += ` value="[PROTECTED]"`
          } else if (meta.value) {
            line += ` value="${meta.value.slice(0, 50)}"`
          }
        }

        if (meta.isDisabled) {
          line += ' (disabled)'
        }

        lines.push(line)
      }
    }

    // Rekursi untuk child elements (batasi kedalaman 4 untuk kompaksi struktural OPT-B04)
    const maxDepth = isCompact ? 4 : 8
    if (depth < maxDepth) {
      for (let i = 0; i < node.children.length; i++) {
        traverse(node.children[i], isMeaningful ? depth + 1 : depth)
      }
    }
  }

  traverse(root, 0)

  // OPT-B04: Batasi list > 12 baris jika kompak
  let processedLines = lines
  if (isCompact && lines.length > 15) {
    const kept = lines.slice(0, 13)
    kept.push(`  …(+${lines.length - 13}) gunakan ui_find atau persempit filter`)
    processedLines = kept
  }

  let treeText = processedLines.join('\n')
  if (treeText.length > 50_000) {
    treeText = treeText.slice(0, 50_000) + '\n... [snapshot dipotong untuk menghemat konteks]'
  }

  const digest = generatePageDigest({
    route,
    title,
    hasModal,
    itemCount: interactiveCount,
  })

  // OPT-B06: Jika ada previousSnapshotText dan baselineId, hitung delta
  let isDelta = false
  if (options?.previousSnapshotText && options?.baselineId) {
    const deltaRes = generateDeltaSnapshot(
      options.previousSnapshotText,
      treeText,
      options.baselineId,
      snapshotId,
      route
    )
    if (deltaRes.isDelta) {
      treeText = deltaRes.deltaText
      isDelta = true
    }
  }

  return {
    route,
    title,
    treeText,
    interactiveCount,
    timestamp: new Date().toISOString(),
    snapshotId,
    baselineId: options?.baselineId,
    digest,
    isDelta,
  }
}

