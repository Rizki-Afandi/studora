import 'server-only'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { AgentRunner, AgentContext } from './types'
import * as prompt from '../prompts/analysis'
import { validateRefs } from '../rag/cite'
import { isLiveAiConfigured, callStructuredLlm } from '../models'

const SourceRefSchema = z.object({
  material_id: z.string(),
  chunk_id: z.string().optional(),
  page: z.number().optional(),
  quote: z.string().optional(),
})

export const ConceptItemSchema = z.object({
  term: z.string(),
  definition: z.string(),
  example: z.string().optional(),
  importance: z.number().min(0).max(1).default(0.8),
  related_keys: z.array(z.string()).default([]),
  source_refs: z.array(SourceRefSchema).default([]),
})

export const AnalysisOutputSchema = z.object({
  concepts: z.array(ConceptItemSchema),
})

export type AnalysisOutput = z.infer<typeof AnalysisOutputSchema>

export const analysisAgent: AgentRunner<AnalysisOutput> = {
  id: 'analysis',
  promptVersion: prompt.version,
  outputSchema: AnalysisOutputSchema,

  async run(ctx: AgentContext): Promise<AnalysisOutput> {
    await ctx.emit('Agen Analisis: mengidentifikasi konsep kunci dan definisi...')

    const chunks = await ctx.retrieve('definisi konsep penting teori', {
      materialIds: ctx.materials.map((m) => m.id),
      k: 10,
    })

    if (chunks.length === 0) {
      throw new Error('Tidak ditemukan kutipan sumber yang cukup untuk mengekstrak konsep.')
    }

    // 1. Eksekusi Model AI Nyata (jika API key terhubung)
    if (isLiveAiConfigured() && chunks.length > 0) {
      try {
        await ctx.emit('Agen Analisis: memanggil model AI untuk menganalisis materi kuliah...')
        const liveOutput = await callStructuredLlm<AnalysisOutput>({
          modelRole: 'reasoning',
          schema: AnalysisOutputSchema,
          systemPrompt: prompt.system,
          maxOutputTokens: 2500,
          userId: ctx.userId,
          priorityLane: 'P2',
          userPrompt: prompt.buildUser({
            outline: null,
            goal: ctx.goalText,
            sources: chunks.map((c) => ({
              chunk_id: c.chunk_id,
              material_id: c.material_id,
              content: c.content,
            })),
          }),
        })

        if (liveOutput?.concepts && liveOutput.concepts.length > 0) {
          const validatedConcepts = liveOutput.concepts.map((concept) => ({
            ...concept,
            source_refs: validateRefs(concept.source_refs, chunks),
          }))
          await ctx.emit(`Agen Analisis: berhasil mengekstraksi ${validatedConcepts.length} konsep penting dari model AI.`)
          return { concepts: validatedConcepts }
        }
      } catch (err) {
        console.warn('[AnalysisAgent] Gagal memanggil LLM nyata, fallback ke mode deterministik:', err instanceof Error ? err.message : err)
      }
    }

    // 2. Fallback Mode Deterministik (berbasis potongan aktual dokumen materi)
    const sampleChunks = chunks.slice(0, 3)
    const matTitle = ctx.materials[0]?.title || 'Materi Kuliah'

    const rawConcepts = sampleChunks.length > 0
      ? sampleChunks.map((c, idx) => {
          const lines = c.content.split('\n').map((l) => l.trim()).filter((l) => l.length > 3)
          const headingCandidate = lines.find((l) => /^(bab|praktikum|modul|[0-9]+\.|definisi|fungsi|teori|tujuan)/i.test(l)) || lines[0] || `${matTitle} Bagian ${idx + 1}`
          const term = headingCandidate.slice(0, 60).replace(/[#*]/g, '').trim()
          const defCandidate = lines.find((l) => l !== headingCandidate && l.length > 20) || c.content.slice(0, 150)
          const definition = defCandidate.slice(0, 250).replace(/[#*]/g, '').trim()

          return {
            term: term || `Konsep Utama ${idx + 1}`,
            definition: definition || `Pembahasan esensial mengenai ${term} pada dokumen ${matTitle}.`,
            example: `Penerapan konsep ${term} dalam contoh latihan modul.`,
            importance: Number((0.95 - idx * 0.05).toFixed(2)),
            related_keys: [],
            source_refs: [
              {
                material_id: c.material_id,
                chunk_id: c.chunk_id,
                page: c.page_start,
                quote: c.content.slice(0, 100),
              },
            ],
          }
        })
      : [
          {
            term: `Konsep Dasar: ${matTitle}`,
            definition: `Pemahaman fondasi dan teori pokok dari dokumen ${matTitle}.`,
            example: `Penerapan teori dalam studi kasus perkuliahan.`,
            importance: 0.9,
            related_keys: [],
            source_refs: [],
          },
        ]

    // Validate references per spec §10.3 & §9.5
    const validatedConcepts = rawConcepts.map((concept) => ({
      ...concept,
      source_refs: validateRefs(concept.source_refs, chunks),
    }))

    await ctx.emit(`Agen Analisis: berhasil mengekstraksi ${validatedConcepts.length} konsep penting.`)

    return { concepts: validatedConcepts }
  },

  async persist(ctx: AgentContext, out: AnalysisOutput, tx): Promise<void> {
    // 1. Save step output
    await tx.workflowStepOutput.upsert({
      where: {
        stepId: ctx.stepId,
      },
      update: { data: out as unknown as Prisma.InputJsonValue },
      create: {
        stepId: ctx.stepId,
        data: out as unknown as Prisma.InputJsonValue,
      },
    })

    // 2. If key_concepts requested, create artifact & key_concepts rows
    const requested = (ctx.settings.options.requested_outputs as string[]) || []
    if (requested.includes('key_concepts')) {
      // Idempotent: delete existing draft artifact for key_concepts
      const existing = await tx.artifact.findFirst({
        where: { runId: ctx.runId, type: 'key_concepts', isSaved: false },
      })
      if (existing) {
        await tx.keyConcept.deleteMany({ where: { artifactId: existing.id } })
        await tx.artifact.delete({ where: { id: existing.id } })
      }

      const artifact = await tx.artifact.create({
        data: {
          userId: ctx.userId,
          runId: ctx.runId,
          courseId: ctx.courseId,
          title: 'Konsep Kunci Materi Kuliah',
          type: 'key_concepts',
          status: 'ready',
          isSaved: false,
        },
      })

      for (let i = 0; i < out.concepts.length; i++) {
        const c = out.concepts[i]
        await tx.keyConcept.create({
          data: {
            artifactId: artifact.id,
            userId: ctx.userId,
            term: c.term,
            definition: c.definition,
            example: c.example,
            importance: c.importance,
            position: i + 1,
            sourceRefs: c.source_refs as unknown as Prisma.InputJsonValue,
          },
        })
      }
    }
  },
}
