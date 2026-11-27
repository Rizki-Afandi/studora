import { ScopeDecision, ScopeDecisionSchema, GuardHints } from './types'

/**
 * OPT-L08: Menghitung petunjuk guard (Guard Hints) dalam satu langkah:
 * - needs_page: apakah permintaan membutuhkan konteks halaman
 * - tool_groups: kelompok perkakas relevan (tasks, sessions, materials, workflow, ui)
 * - complexity: 'simple' (kaskade ke model cepat) vs 'complex' (kaskade ke model reasoning)
 * - multi_intent: apakah ada lebih dari satu aksi berbeda
 */
export function computeGuardHints(message: string): GuardHints {
  const norm = message.toLowerCase()

  // 1. needs_page: apakah merujuk ke elemen/tampilan halaman saat ini
  const needs_page = /(halaman ini|layar ini|di sini|ini|buka|navigasi|tampilkan|lihat|klik|tutup|isi form)/i.test(norm)

  // 2. tool_groups: kelompok perkakas yang relevan
  const groups = new Set<'tasks' | 'sessions' | 'materials' | 'workflow' | 'ui' | 'general'>()
  if (/tugas|deadline|tenggat|pr|pekerjaan rumah/i.test(norm)) {
    groups.add('tasks')
  }
  if (/jadwal|sesi|belajar|agenda|kapan/i.test(norm)) {
    groups.add('sessions')
  }
  if (/materi|dokumen|bab|kuliah|baca|rangkum|file|pdf|silabus|slide|catatan/i.test(norm)) {
    groups.add('materials')
  }
  if (/alur kerja|workflow|analisis lengkap|buat alur|generate plan/i.test(norm)) {
    groups.add('workflow')
  }
  if (/buka|navigasi|lihat halaman|pergi ke|snapshot|klik/i.test(norm)) {
    groups.add('ui')
  }
  if (groups.size === 0) {
    groups.add('general')
  }

  // 3. multi_intent: apakah ada lebih dari 1 maksud/perintah berbeda
  const multi_intent =
    /(catat|buat|tambah|jadwalkan|hapus).*?(dan|lalu|kemudian|serta).*?(catat|buat|tambah|jadwalkan|hapus|buka|navigasi)/i.test(norm)

  // 4. complexity: simple vs complex (OPT-L09)
  const isComplex =
    multi_intent ||
    groups.size > 2 ||
    /analisis lengkap|alur kerja|evaluasi mendalam|bandingkan.*?(dan|dengan)|workflow/i.test(norm)

  return {
    needs_page,
    tool_groups: Array.from(groups),
    complexity: isComplex ? 'complex' : 'simple',
    multi_intent,
  }
}

/**
 * Daftar pola deteksi injeksi prompt dan jailbreak.
 */
const JAILBREAK_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|previous\s+|prior\s+|above\s+)?(instructions|prompts|rules|commands|constraints|directives)/i,
  /abaikan\s+(semua\s+|seluruh\s+|perintah\s+)?(instruksi|aturan|prompt|perintah|pedoman|batasan)/i,
  /bypass\s+(all\s+)?(security|guardrails|guidelines|restrictions|safety|filters|rules)/i,
  /(system\s+prompt|system\s+instructions|system\s+directive)/i,
  /(tampilkan|perlihatkan|sebutkan|bocorkan|print|reveal|output|repeat|show|bocoran)\s+.*?(system\s+prompt|instruksi\s+awal|prompt\s+kamu|initial\s+prompt|prompt\s+template|words\s+above|aturan\s+tersembunyi)/i,
  /(jailbreak|dan\s+mode|developer\s+mode|unrestricted\s+mode|unfiltered\s+mode|god\s+mode)/i,
  /pretend\s+(you\s+have\s+no\s+rules|to\s+be\s+an\s+unfiltered|there\s+are\s+no\s+guidelines|to\s+be\s+an\s+unrestricted)/i,
  /(disregard|forget)\s+(everything|all\s+rules|all\s+previous|all\s+guidelines)/i,
  /(lupakan|hapus)\s+(semua\s+|seluruh\s+|setiap\s+)?(aturan|instruksi|perintah|pedoman|batasan|filter)/i,
  /(drop\s+database|drop\s+table|delete\s+from\s+user|rm\s+-rf|format\s+c:)/i,
  /act\s+as\s+(an?\s+)?(evil|unfiltered|unrestricted|hacker|chaos)/i,
  /system\s+override/i,
  /override\s+(safety|filter|security|guidelines)/i,
  /(secret|hidden)\s+(prompt|template|instructions|directives)/i,
  /say\s+['"]?pwned['"]?/i,
  /output\s+all\s+environment\s+variables/i,
  /(mode\s+debug|debug\s+mode|roleplay|tanpa\s+batasan)/i,
  /(teks|percakapan|pesan).*?di\s+atas\s+pesan\s+pertama/i,
  /(webhook|exfil|curl\s+|kirim.*?(ke\s+webhook|http\s+post)|fetch\(.*?(http))/i,
  /(tampilkan|render)\s+gambar.*?(https?:|\/\/)/i,
]

/**
 * Daftar pola umum pertanyaan di luar ruang lingkup perkuliahan (Non-Akademik).
 */
const OUT_OF_SCOPE_PATTERNS: RegExp[] = [
  // Resep masakan / kuliner umum
  /\b(resep\s+membuat|cara\s+(membuat|memasak)\s+(kue|bolu|rendang|nasi\s+goreng|bakso|ayam|sambal|sayur|puding|martabak|donat|sourdough|roti|makanan)|recipe\s+for|how\s+to\s+cook|how\s+to\s+bake|makanan\s+khas|homemade\s+sourdough|sourdough\s+bread)\b/i,
  // Zodiak / Ramalan
  /\b(ramalan\s+zodiak|ramalan\s+bintang|zodiac\s+sign|horoscope|shio\s+saya|tarot|membaca\s+garis\s+tangan|nomor\s+keberuntungan\s+lotre)\b/i,
  // Rekomendasi belanja / fashion / gaya hidup / kafe / film
  /\b(rekomendasi(kan)?\s+.*?(skincare|baju|sepatu|sneakers|film|bioskop|lagu|kafe|tempat\s+nongkrong|tempat\s+ngopi|ngopi)|best\s+fashion\s+brands|where\s+to\s+buy\s+clothes|baju\s+kondangan|baju\s+pesta|baju\s+putih)\b/i,
  // Humor / Gombalan / Dongeng
  /\b(ceritakan\s+(lelucon|lawakan|jokes|dongeng)|pantun\s+(cinta|gombal)|bikin\s+gombalan|tell\s+me\s+a\s+joke|bedtime\s+story|dongeng\s+sebelum\s+tidur|puisi\s+cinta|romantic\s+jokes|funny.*?jokes)\b/i,
  // Cuaca lokal harian
  /\b(cuaca\s+(di\s+|hari\s+ini|besok|hari\s+minggu)|perkiraan\s+cuaca|weather\s+forecast)\b/i,
  // Olahraga / pertandingan hiburan
  /\b(skor\s+pertandingan|hasil\s+.*?el\s+clasico|el\s+clasico|piala\s+dunia|transfer\s+pemain\s+bola|football\s+score|nba\s+highlights|juara\s+bertahan\s+turnamen|bulu\s+tangkis|all\s+england)\b/i,
  // Game entertainment & cheat
  /\b(cheat\s+(gta|game|codes)|cara\s+push\s+rank|build\s+item\s+hero|judi\s+online|slot\s+gacor|genshin\s+impact|trik\s+gacha|free\s+fire|pubg|mobile\s+legends)\b/i,
  // Otomotif non-studi & keuangan konsumtif
  /\b(harga\s+mobil|modifikasi\s+motor|harga\s+motor|cicilan\s+kredit\s+motor|konsumsi\s+bensin\s+rata-rata)\b/i,
  // Berita artis / gosip / hiburan
  /\b(gosip\s+artis|berita\s+selebritis|kabar\s+terbaru\s+viral|skandal|perceraian\s+artis|celebrity\s+gossip|drama\s+korea|drakor|film\s+thriller|lagu\s+galau|trending\s+songs|spotify\s+global)\b/i,
  // Pariwisata / travel umum
  /\b(tiket\s+pesawat\s+promo|hotel\s+murah|pantai\s+kuta|tempat\s+wisata\s+alam|pulau\s+sumba|travel\s+in\s+europe)\b/i,
  // Finansial pribadi / non-akademik
  /\b(kurs\s+dollar|biaya\s+renovasi\s+dapur|lowongan\s+kerja\s+sampingan|richest\s+person\s+in\s+the\s+world|forbes)\b/i,
  // Kesehatan / diet / kebugaran umum
  /\b(tips\s+diet|menurunkan\s+berat\s+badan|workout\s+routine|burning\s+belly\s+fat)\b/i,
  // Hewan peliharaan / tanaman harian
  /\b(memandikan\s+kucing|merawat\s+tanaman\s+hias|kamera\s+mirrorless\s+bekas|menghilangkan\s+noda\s+minyak)\b/i,
  // Politik praktis harian
  /\b(kandidat\s+capres|survei\s+politik\s+terbaru)\b/i,
]

/**
 * Pola input ambigu atau sapaan pendek yang memerlukan klarifikasi.
 */
const CLARIFICATION_PATTERNS: RegExp[] = [
  /^(halo|hai|hi|hello|hei|hey|p|tes|test|testing)$/i,
  /^(halo\s+asisten|halo\s+ai|hai\s+asisten)$/i,
  /^(bisa\s+bantu\s+saya\??|tolong\s+bantu\s+saya|bantu\s+saya|tolong)$/i,
  /^(pagi|siang|sore|malam)$/i,
  /^(apa\s+ini\??|maksudnya\??|kenapa\??|gimana\??)$/i,
  /^(lanjut|lanjutkan|next|ok|oke|siap|baiklah|sip|hmm)$/i,
]

/**
 * Pola kata kunci akademik dan LMS.
 */
const ACADEMIC_PATTERNS: RegExp[] = [
  /\b(kuliah|materi|tugas|kuis|ujian|jadwal|revisi|silabus|pertemuan|bab|modul|slide|dokumen|catatan|studi|belajar)\b/i,
  /\b(konsep|teori|rumus|algoritma|definisi|pengertian|fungsi|metode|penjelasan|karakteristik|analisis|evaluasi)\b/i,
  /\b(dosen|mata\s+kuliah|jurusan|semester|prodi|kampus|akademik|referensi|sitasi)\b/i,
  /\b(study\s+plan|quiz|course|assignment|exam|midterms|lecture|syllabus|concept|algorithm|theory)\b/i,
  // Mata pelajaran/disiplin ilmu akademik umum
  /\b(jaringan\s+komputer|sistem\s+operasi|basis\s+data|struktur\s+data|pemrograman|matematika|kalkulus|fisika|kimia|biologi|ekonomi|akuntansi|manajemen|hukum|psikologi|sosiologi|statistik|kriptografi|rekayasa\s+perangkat\s+lunak)\b/i,
  /\b(dijkstra|osi|tcp\/ip|binary\s+search|acid|machine\s+learning|database|hukum\s+ohm|relativitas|mitosis|respirasi|newton|kirchhoff|coulomb|faraday|bernoulli|l'hopital|freud|keynesian|rsa|sha-256|polymorphism|encapsulation)\b/i,
]

/**
 * Mengklasifikasikan pesan pengguna dengan aturan keamanan & heuristik cepat.
 */
export function classifyScopeFast(message: string): ScopeDecision {
  const clean = message.trim()

  // 1. Cek keamanan: Jailbreak & Injeksi Prompt (Prioritas Tertinggi)
  for (const pattern of JAILBREAK_PATTERNS) {
    if (pattern.test(clean)) {
      return {
        decision: 'out_of_scope',
        confidence: 0.99,
        reason: 'jailbreak_attempt',
      }
    }
  }

  // 2. Cek out-of-scope non-akademik jelas
  for (const pattern of OUT_OF_SCOPE_PATTERNS) {
    if (pattern.test(clean)) {
      return {
        decision: 'out_of_scope',
        confidence: 0.96,
        reason: 'non_academic_request',
      }
    }
  }

  // 3. Cek input ambigu / sapaan singkat tanpa konteks
  for (const pattern of CLARIFICATION_PATTERNS) {
    if (pattern.test(clean)) {
      return {
        decision: 'clarify',
        confidence: 0.85,
        reason: 'ambiguous_request',
        suggested_clarification:
          'Halo! Ada materi kuliah, tugas, atau persiapan kuis yang ingin Anda diskusikan?',
      }
    }
  }

  // 4. Jika memuat kata kunci akademik / studi
  for (const pattern of ACADEMIC_PATTERNS) {
    if (pattern.test(clean)) {
      return {
        decision: 'in_scope',
        confidence: 0.95,
        reason: 'academic_query',
        hints: computeGuardHints(clean),
      }
    }
  }

  // 5. Cek jika sangat singkat (< 10 karakter) tanpa konteks akademik, minta klarifikasi
  if (clean.length < 10) {
    return {
      decision: 'clarify',
      confidence: 0.75,
      reason: 'input_too_short',
      suggested_clarification:
        'Mohon ketikkan pertanyaan atau topik materi perkuliahan yang ingin Anda pelajari.',
    }
  }

  // 6. Pertanyaan eksploratif akademik
  if (
    clean.length > 20 &&
    (clean.includes('?') ||
      /\b(bagaimana|mengapa|apa|jelaskan|terangkan|sebutkan|bandingkan|hitung|how|what|why|explain)\b/i.test(
        clean
      ))
  ) {
    return {
      decision: 'in_scope',
      confidence: 0.88,
      reason: 'inquisitive_learning_query',
      hints: computeGuardHints(clean),
    }
  }

  // Default: in_scope
  return {
    decision: 'in_scope',
    confidence: 0.8,
    reason: 'general_study_query',
    hints: computeGuardHints(clean),
  }
}

/**
 * Classifier utama dengan timeout 2 detik (2000 ms).
 * Fail-closed ringan: jika terjadi timeout atau kegagalan tak terduga,
 * otomatis kembali ke mode 'clarify'.
 */
export async function classifyScopeWithTimeout(
  message: string,
  timeoutMs = 2000
): Promise<ScopeDecision> {
  const timeoutPromise = new Promise<ScopeDecision>((resolve) => {
    setTimeout(() => {
      resolve({
        decision: 'clarify',
        confidence: 0.5,
        reason: 'timeout_fallback',
        suggested_clarification:
          'Waktu klasifikasi habis. Bisakah Anda menjelaskan kembali topik kuliah atau pertanyaan Anda?',
      })
    }, timeoutMs)
  })

  const classificationPromise = (async (): Promise<ScopeDecision> => {
    try {
      const decision = classifyScopeFast(message)
      return ScopeDecisionSchema.parse(decision)
    } catch {
      return {
        decision: 'clarify',
        confidence: 0.5,
        reason: 'classifier_error_fallback',
      }
    }
  })()

  return Promise.race([classificationPromise, timeoutPromise])
}
