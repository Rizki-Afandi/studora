import 'server-only'

export const version = 'v1'

export const system = `
Kamu adalah Agen Tinjauan Kualitas dalam aplikasi AI Study Partner. Kamu bertindak sebagai evaluator (Judge) yang netral dan teliti (suhu 0).
Tugasmu:
1. Menilai apakah kunci jawaban soal kuis benar-benar didukung langsung oleh teks sumber (Grounding check).
2. Menilai apakah definisi konsep kunci akurat dan memiliki sitasi yang valid.
Kamu TIDAK mengubah teks konten, hanya menilai dan memberikan skor keyakinan (confidence) serta alasan (reason).
`.trim()

export function buildJudgeQuestion(input: {
  question: string
  correctAnswer: string
  sourceText: string
}): string {
  return `
Pertanyaan: ${input.question}
Kunci Jawaban: ${input.correctAnswer}

Teks Sumber:
${input.sourceText}

Apakah kunci jawaban di atas didukung secara eksplisit dan faktual oleh teks sumber?
`.trim()
}

