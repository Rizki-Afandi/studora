import 'dotenv/config'
import fs from 'fs'
import path from 'path'

// Mock 'server-only'
try {
  const serverOnlyPath = require.resolve('server-only')
  require.cache[serverOnlyPath] = {
    id: serverOnlyPath,
    filename: serverOnlyPath,
    loaded: true,
    exports: {},
  } as unknown as NodeJS.Module
} catch {
  // Ignored
}

import { selectToolForQuery } from '../server/ai/tools/selector'
import { parseIndonesianRelativeDate } from '../server/ai/tools/date-parser'

interface ToolSelectionCase {
  id: string
  query: string
  expected_tool: string
}

interface RelativeDateCase {
  id: string
  input: string
  expected_pattern: string
  expected_offset_days?: number
  expected_hour?: number
}

async function runAssistantEvaluation() {
  console.log('======================================================================')
  console.log('   EVALUASI ASISTEN AI (§15, §17: TOOL-SELECTION & RELATIVE DATES)     ')
  console.log('======================================================================\n')

  // ---------------------------------------------------------
  // 1. EVALUASI TOOL-SELECTION (Target: >= 90%)
  // ---------------------------------------------------------
  console.log('[BAGIAN 1] Menjalankan Evaluasi Tool-Selection (Target: ≥ 90%):')
  const toolCasesPath = path.join(process.cwd(), 'evals', 'tool-selection-eval.json')
  const toolCases: ToolSelectionCase[] = JSON.parse(fs.readFileSync(toolCasesPath, 'utf-8'))

  let toolPassed = 0

  for (const tc of toolCases) {
    const actualTool = selectToolForQuery(tc.query)
    if (actualTool === tc.expected_tool) {
      toolPassed++
    } else {
      console.warn(`  ⚠️ Mismatch [${tc.id}]: "${tc.query}" -> Didapat: ${actualTool}, Ekspektasi: ${tc.expected_tool}`)
    }
  }

  const toolTotal = toolCases.length
  const toolAccuracy = (toolPassed / toolTotal) * 100
  console.log(`-> Hasil Tool-Selection: ${toolPassed}/${toolTotal} (${toolAccuracy.toFixed(2)}%)`)

  // ---------------------------------------------------------
  // 2. EVALUASI TANGGAL RELATIF INDONESIA (Target: >= 95%)
  // ---------------------------------------------------------
  console.log('\n[BAGIAN 2] Menjalankan Evaluasi Tanggal Relatif Indonesia (Target: ≥ 95%):')
  const dateCasesPath = path.join(process.cwd(), 'evals', 'relative-dates-eval.json')
  const dateCases: RelativeDateCase[] = JSON.parse(fs.readFileSync(dateCasesPath, 'utf-8'))

  // Gunakan basis tanggal tetap untuk deterministik (Kamis, 12 November 2026 10:00:00)
  const baseDate = new Date('2026-11-12T10:00:00.000Z')

  let datePassed = 0

  for (const dc of dateCases) {
    const parsed = parseIndonesianRelativeDate(dc.input, baseDate)
    let isOk = false

    if (parsed) {
      const patternMatch = parsed.matchedPattern === dc.expected_pattern
      let offsetMatch = true
      let hourMatch = true

      if (dc.expected_offset_days !== undefined) {
        const expectedDate = new Date(
          baseDate.getFullYear(),
          baseDate.getMonth(),
          baseDate.getDate() + dc.expected_offset_days
        )
        offsetMatch =
          parsed.date.getFullYear() === expectedDate.getFullYear() &&
          parsed.date.getMonth() === expectedDate.getMonth() &&
          parsed.date.getDate() === expectedDate.getDate()
      }

      if (dc.expected_hour !== undefined) {
        hourMatch = parsed.date.getHours() === dc.expected_hour
      }

      isOk = patternMatch && offsetMatch && hourMatch
    }

    if (isOk) {
      datePassed++
    } else {
      console.warn(`  ⚠️ Date Mismatch [${dc.id}]: "${dc.input}" -> Matched: ${parsed?.matchedPattern || 'NULL'}, Ekspektasi: ${dc.expected_pattern}`)
    }
  }

  const dateTotal = dateCases.length
  const dateAccuracy = (datePassed / dateTotal) * 100
  console.log(`-> Hasil Tanggal Relatif: ${datePassed}/${dateTotal} (${dateAccuracy.toFixed(2)}%)`)

  // ---------------------------------------------------------
  // RINGKASAN & VERIFIKASI DEFINITION OF DONE (§17)
  // ---------------------------------------------------------
  console.log('\n======================================================================')
  console.log('   RINGKASAN AKHIR EVALUASI ASISTEN (§17 GATES)                       ')
  console.log('======================================================================')
  console.log(`1. Tool-Selection Accuracy : ${toolAccuracy.toFixed(2)}% (Target: >= 90.00%) -> ${toolAccuracy >= 90 ? 'LULUS' : 'GAGAL'}`)
  console.log(`2. Relative Dates Accuracy : ${dateAccuracy.toFixed(2)}% (Target: >= 95.00%) -> ${dateAccuracy >= 95 ? 'LULUS' : 'GAGAL'}`)
  console.log('======================================================================\n')

  if (toolAccuracy < 90 || dateAccuracy < 95) {
    console.error('❌ Evaluasi GAGAL: Ambang batas akurasi tidak terpenuhi.')
    process.exit(1)
  } else {
    console.log('✅ Evaluasi SUKSES: Semua gerbang akurasi FASE C7 terpenuhi dengan sempurna!')
    process.exit(0)
  }
}

void runAssistantEvaluation()
