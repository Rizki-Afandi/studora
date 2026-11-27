#!/usr/bin/env tsx
/**
 * scripts/fe-lint-slop.ts
 * Pemeriksa Otomatis Anti-Slop Frontend (frontend-spec.md §3.1 & §3.2)
 * Memeriksa kode terhadap aturan anti-slop AS-01 s.d. AS-30
 *
 * Penggunaan:
 *   npx tsx scripts/fe-lint-slop.ts             (memindai fondasi src/ui & app/design-system)
 *   npx tsx scripts/fe-lint-slop.ts --all       (memindai seluruh app/ dan src/ui/)
 *   npx tsx scripts/fe-lint-slop.ts <path>      (memindai direktori tertentu)
 */

import * as fs from 'fs';
import * as path from 'path';

interface Violation {
  ruleId: string;
  file: string;
  line: number;
  message: string;
  snippet: string;
  severity: 'hard' | 'soft';
}

const args = process.argv.slice(2);
const FORBIDDEN_FILE = path.join(process.cwd(), 'qa', 'forbidden-copy.txt');

let scanDirs: string[] = [];
if (args.includes('--all')) {
  scanDirs = [
    path.join(process.cwd(), 'src', 'ui'),
    path.join(process.cwd(), 'app'),
  ];
} else if (args.length > 0 && !args[0].startsWith('--')) {
  scanDirs = args.map((arg) => path.resolve(process.cwd(), arg));
} else {
  // Default target untuk fondasi Fase F0
  scanDirs = [
    path.join(process.cwd(), 'src', 'ui'),
    path.join(process.cwd(), 'app', 'design-system'),
  ];
}

// Baca daftar frasa terlarang
let forbiddenPhrases: string[] = [];
if (fs.existsSync(FORBIDDEN_FILE)) {
  forbiddenPhrases = fs
    .readFileSync(FORBIDDEN_FILE, 'utf-8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));
}

const violations: Violation[] = [];

// Regex pemeriksa aturan keras
const CHECKS: Array<{
  ruleId: string;
  message: string;
  regex: RegExp;
  severity: 'hard' | 'soft';
}> = [
  {
    ruleId: 'AS-01',
    message: 'Dilarang menggunakan gradien ungu/pink/neon sebagai penanda AI',
    regex: /(?:bg-gradient-to-[a-z]+|linear-gradient)\s*(?:[^\n]*?(?:from|to|via)-(?:purple|pink|fuchsia|violet|indigo-500|indigo-600))/i,
    severity: 'hard',
  },
  {
    ruleId: 'AS-02',
    message: 'Dilarang menggunakan glow neon atau box-shadow neon mencolok',
    regex: /shadow-(?:purple|pink|cyan|neon|indigo-500\/[5-9]0)/i,
    severity: 'hard',
  },
  {
    ruleId: 'AS-04',
    message: 'Dilarang menggunakan border samping berwarna (border-l-4 / border-left solid warna)',
    regex: /border-l-(?:4|8)\s+border-(?:indigo|purple|blue|rose|amber|emerald)-\d00/i,
    severity: 'hard',
  },
  {
    ruleId: 'AS-10',
    message: 'Dilarang menggunakan animasi bounce memantul (animate-bounce)',
    regex: /\banimate-bounce\b/i,
    severity: 'hard',
  },
  {
    ruleId: 'AS-11',
    message: 'Dilarang menggunakan emoji sebagai ikon UI di berkas komponen',
    regex: /[\u{1F300}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u,
    severity: 'hard',
  },
  {
    ruleId: 'AS-21',
    message: 'Dilarang menggunakan teks "Oops!" atau pesan error tak menolong',
    regex: /\bOops(?:!|\b)/i,
    severity: 'hard',
  },
];

function scanDirectory(dir: string, fileList: string[] = []): string[] {
  if (!fs.existsSync(dir)) return fileList;
  const stat = fs.statSync(dir);
  if (stat.isFile()) {
    if (/\.(tsx|ts|jsx|js|css)$/.test(dir)) {
      fileList.push(dir);
    }
    return fileList;
  }
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.next', 'api'].includes(entry.name)) continue;
      scanDirectory(fullPath, fileList);
    } else if (/\.(tsx|ts|jsx|js|css)$/.test(entry.name)) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

function checkFile(filePath: string) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const relPath = path.relative(process.cwd(), filePath);

  if (relPath.includes('fe-lint-slop') || relPath.includes('forbidden-copy')) {
    return;
  }

  lines.forEach((line, index) => {
    const lineNum = index + 1;

    // 1. Cek pola regex bawaan
    for (const check of CHECKS) {
      if (check.regex.test(line)) {
        violations.push({
          ruleId: check.ruleId,
          file: relPath,
          line: lineNum,
          message: check.message,
          snippet: line.trim().slice(0, 100),
          severity: check.severity,
        });
      }
    }

    // 2. Cek frasa terlarang (AS-19..21 & AS-18)
    for (const phrase of forbiddenPhrases) {
      if (line.includes(phrase) && !line.includes(`// allow-copy`) && !relPath.includes('qa/')) {
        violations.push({
          ruleId: 'AS-COPY',
          file: relPath,
          line: lineNum,
          message: `Ditemukan frasa terlarang: "${phrase}"`,
          snippet: line.trim().slice(0, 100),
          severity: 'hard',
        });
      }
    }
  });
}

function run() {
  console.log('🔍 Memulai Audit Anti-Slop Frontend (frontend-spec.md §3)...');

  const filesToScan: string[] = [];
  for (const dir of scanDirs) {
    scanDirectory(dir, filesToScan);
  }

  console.log(`📂 Memindai ${filesToScan.length} berkas target (${scanDirs.map((d) => path.relative(process.cwd(), d)).join(', ')})...\n`);

  for (const file of filesToScan) {
    checkFile(file);
  }

  const hardViolations = violations.filter((v) => v.severity === 'hard');
  const softViolations = violations.filter((v) => v.severity === 'soft');

  if (violations.length > 0) {
    console.log(`❌ Ditemukan ${violations.length} temuan anti-slop:`);
    for (const v of violations) {
      const tag = v.severity === 'hard' ? '🔴 KERAS' : '🟡 LUNAK';
      console.log(`  [${v.ruleId}] ${tag} ${v.file}:${v.line} - ${v.message}`);
      console.log(`     > ${v.snippet}`);
    }
    console.log('');
  }

  if (hardViolations.length > 0) {
    console.error(`💥 Gagal: ${hardViolations.length} pelanggaran keras anti-slop terdeteksi.`);
    process.exit(1);
  } else {
    console.log('✅ Semua pemeriksaan anti-slop bersih (0 pelanggaran keras)!');
    if (softViolations.length > 0) {
      console.log(`ℹ️  Peringatan lunak: ${softViolations.length} item.`);
    }
    process.exit(0);
  }
}

run();
