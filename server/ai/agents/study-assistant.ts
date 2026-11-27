import 'server-only'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { AgentRunner, AgentContext } from './types'
import * as prompt from '../prompts/study-assistant'
import { validateRefs } from '../rag/cite'
import { isLiveAiConfigured, callStructuredLlm } from '../models'

const SourceRefSchema = z.object({
  material_id: z.string(),
  chunk_id: z.string().optional(),
  page: z.number().optional(),
  quote: z.string().optional(),
})

export const SummarySectionSchema = z.object({
  heading: z.string(),
  body_md: z.string(),
  source_refs: z.array(SourceRefSchema).default([]),
  from_general_knowledge: z.boolean().default(false),
})

export const SummaryContentSchema = z.object({
  format: z.literal('markdown'),
  overview: z.string(),
  sections: z.array(SummarySectionSchema),
  key_takeaways: z.array(z.string()),
})

export const NotesContentSchema = z.object({
  format: z.literal('markdown'),
  sections: z.array(z.object({
    title: z.string(),
    definition: z.string().optional(),
    body_md: z.string(),
    examples: z.array(z.string()).optional(),
    source_refs: z.array(SourceRefSchema).default([]),
    from_general_knowledge: z.boolean().default(false),
  })),
})

const StudyAssistantOutputSchema = z.union([SummaryContentSchema, NotesContentSchema])
type SummaryContent = z.infer<typeof SummaryContentSchema>
type NotesContent = z.infer<typeof NotesContentSchema>
type StudyAssistantOutput = SummaryContent | NotesContent

export const studyAssistantAgent: AgentRunner<StudyAssistantOutput> = {
  id: 'study_assistant',
  promptVersion: prompt.version,
  outputSchema: StudyAssistantOutputSchema,

  async run(ctx: AgentContext): Promise<StudyAssistantOutput> {
    const notesMode = ctx.produces === 'study_notes'
    await ctx.emit(notesMode ? 'Agen Asisten Belajar: menyusun catatan belajar terstruktur...' : 'Agen Asisten Belajar: menyusun ringkasan komprehensif...')

    const chunks = await ctx.retrieve('intisari ringkasan poin utama', {
      materialIds: ctx.materials.map((m) => m.id),
      k: 6,
    })

    if (chunks.length === 0) throw new Error('Tidak ada kutipan materi yang relevan untuk menyusun hasil belajar.')

    // 1. Eksekusi Model AI Nyata (jika API key terhubung)
    if (isLiveAiConfigured() && chunks.length > 0) {
      try {
        await ctx.emit('Agen Asisten Belajar: memanggil model AI untuk menyusun ringkasan komprehensif...')
        const liveSummary = await callStructuredLlm<StudyAssistantOutput>({
          modelRole: 'reasoning',
          schema: notesMode ? NotesContentSchema : SummaryContentSchema,
          systemPrompt: prompt.system,
          maxOutputTokens: 900,
          userId: ctx.userId,
          priorityLane: 'P2',
          userPrompt: prompt.buildUser({
            mode: notesMode ? 'notes' : 'summary',
            concepts: ctx.inputs.key_concepts || ctx.inputs.analysis || null,
            sources: chunks.map((c) => ({
              chunk_id: c.chunk_id,
              material_id: c.material_id,
              content: c.content,
            })),
            customPreferences: ctx.settings.options.summary_style as string,
          }),
        })

        if (liveSummary?.sections && liveSummary.sections.length > 0) {
          const validated = {
            ...liveSummary,
            sections: liveSummary.sections.map((s) => ({
              ...s,
              source_refs: validateRefs(s.source_refs, chunks),
            })),
          }
          await ctx.emit(`Agen Asisten Belajar: ${notesMode ? 'catatan' : 'ringkasan'} berhasil dirumuskan oleh model AI.`)
          return validated as StudyAssistantOutput
        }
      } catch (err) {
        console.warn('[StudyAssistantAgent] Gagal memanggil LLM nyata, fallback ke mode deterministik:', err instanceof Error ? err.message : err)
      }
    }

    // 2. Fallback Mode Deterministik (berbasis potongan aktual materi)
    const matTitle = ctx.materials[0]?.title || 'Materi Kuliah'
    const sampleRefs = chunks.slice(0, 2).map((c) => ({
      material_id: c.material_id,
      chunk_id: c.chunk_id,
      page: c.page_start,
      quote: c.content.slice(0, 100),
    }))

    if (notesMode) {
      return {
        format: 'markdown',
        sections: chunks.slice(0, 8).map((chunk, index) => ({
          title: `Catatan ${index + 1} — ${matTitle}`,
          body_md: chunk.content.slice(0, 1200),
          source_refs: [{ material_id: chunk.material_id, chunk_id: chunk.chunk_id, page: chunk.page_start, quote: chunk.content.slice(0, 180) }],
          from_general_knowledge: false,
        })),
      }
    }

    const section1Content = chunks[0].content.slice(0, 350)
    const section2Content = chunks[1]?.content.slice(0, 350) || chunks[0].content.slice(350, 700)

    const summary: SummaryContent = {
      format: 'markdown',
      overview: `Dokumen "${matTitle}" menyajikan materi terstruktur mengenai konsep-konsep kunci dan penerapannya secara sistematis.`,
      sections: [
        {
          heading: `1. Landasan & Konsep Utama: ${matTitle}`,
          body_md: section1Content,
          source_refs: sampleRefs.slice(0, 1),
          from_general_knowledge: false,
        },
        {
          heading: `2. Penjelasan Mendalam & Praktik`,
          body_md: section2Content,
          source_refs: sampleRefs.slice(1, 2),
          from_general_knowledge: false,
        },
      ],
      key_takeaways: chunks.slice(0, 3).map((chunk) => chunk.content.split(/[.!?\n]/).map((sentence) => sentence.trim()).find((sentence) => sentence.length > 25) || chunk.content.slice(0, 140)),
    }

    await ctx.emit('Agen Asisten Belajar: ringkasan dokumen selesai dirumuskan.')
    return summary
  },

  async persist(ctx: AgentContext, out: StudyAssistantOutput, tx): Promise<void> {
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

    // 2. Idempotent: delete existing draft artifact for document_summary
    const artifactType = ctx.produces === 'study_notes' ? 'study_notes' : 'document_summary'
    const existing = await tx.artifact.findFirst({
      where: { runId: ctx.runId, type: artifactType, isSaved: false },
    })
    if (existing) {
      await tx.artifactVersion.deleteMany({ where: { artifactId: existing.id } })
      await tx.artifact.delete({ where: { id: existing.id } })
    }

    // 3. Create document_summary artifact
    const artifact = await tx.artifact.create({
      data: {
        userId: ctx.userId,
        runId: ctx.runId,
        courseId: ctx.courseId,
        title: artifactType === 'study_notes' ? 'Catatan Belajar' : 'Ringkasan Dokumen Materi',
        type: artifactType,
        status: 'ready',
        isSaved: false,
      },
    })

    // 4. Create version 1
    await tx.artifactVersion.create({
      data: {
        artifactId: artifact.id,
        version: 1,
        content: out as unknown as Prisma.InputJsonValue,
        source: 'agent',
      },
    })
  },
}
