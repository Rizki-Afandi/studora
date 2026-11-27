import 'server-only'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { prisma } from '@/server/db/client'
import { AgentRunner, AgentContext } from './types'
import * as prompt from '../prompts/research'
import { isLiveAiConfigured, callStructuredLlm } from '../models'

const OutlineItemSchema = z.object({
  id: z.string(),
  heading: z.string(),
  page_start: z.number().default(1),
  page_end: z.number().default(1),
  chunk_ids: z.array(z.string()).default([]),
  importance: z.number().min(0).max(1).default(0.8),
  summary: z.string(),
})

export const ResearchOutputSchema = z.object({
  materials: z.array(
    z.object({
      material_id: z.string(),
      title: z.string(),
      outline: z.array(OutlineItemSchema),
    })
  ),
})

export type ResearchOutput = z.infer<typeof ResearchOutputSchema>

export const researchAgent: AgentRunner<ResearchOutput> = {
  id: 'research',
  promptVersion: prompt.version,
  outputSchema: ResearchOutputSchema,

  async run(ctx: AgentContext): Promise<ResearchOutput> {
    await ctx.emit('Agen Riset: mulai membaca dan menganalisis struktur materi...')

    // OPT-L18: Cek outline yang telah diprakomputasi di material_derivatives
    const optL18Enabled = process.env.OPT_L18 !== 'false'
    if (optL18Enabled && ctx.materials.length > 0) {
      try {
        const derivatives = await prisma.$queryRaw<Array<{ material_id: string; content: unknown }>>`
          SELECT material_id, content
          FROM material_derivatives
          WHERE material_id = ANY(${ctx.materials.map((m) => m.id)}::uuid[])
            AND kind = 'outline'
        `
        if (derivatives.length === ctx.materials.length) {
          await ctx.emit('Agen Riset: memuat outline materi yang telah diprakomputasi dari basis data.')
          return {
            materials: derivatives.map((d) => {
              const mat = ctx.materials.find((m) => m.id === d.material_id)
              return {
                material_id: d.material_id,
                title: mat?.title || 'Dokumen',
                outline: z.array(OutlineItemSchema).parse(d.content),
              }
            }),
          }
        }
      } catch (err) {
        console.warn('[ResearchAgent] Gagal membaca material_derivatives:', err)
      }
    }

    // Retrieve initial chunks from selected materials
    const chunks = await ctx.retrieve('pendahuluan dan konsep utama', {
      materialIds: ctx.materials.map((m) => m.id),
      k: 15,
    })

    if (chunks.length === 0) {
      throw new Error('Materi belum memiliki potongan teks yang dapat dianalisis. Periksa hasil pemrosesan materi lalu coba lagi.')
    }

    await ctx.emit(`Agen Riset: memproses ${chunks.length} potongan dokumen...`)

    // 1. Eksekusi Model AI Nyata (jika API key terhubung)
    if (isLiveAiConfigured() && chunks.length > 0) {
      try {
        await ctx.emit('Agen Riset: memanggil model AI untuk memetakan outline dokumen...')
        const liveResearch = await callStructuredLlm<ResearchOutput>({
          modelRole: 'fast',
          schema: ResearchOutputSchema,
          systemPrompt: prompt.system,
          userPrompt: prompt.buildUser({
            goal: ctx.goalText,
            materials: ctx.materials.map((m) => ({
              id: m.id,
              title: m.title,
              text: chunks
                .filter((c) => c.material_id === m.id)
                .map((c) => c.content)
                .join('\n\n') || m.title,
            })),
          }),
        })

        if (liveResearch?.materials && liveResearch.materials.length > 0) {
          await ctx.emit(`Agen Riset: struktur dokumen berhasil dianalisis oleh model AI.`)
          return liveResearch
        }
      } catch (err) {
        console.warn('[ResearchAgent] Gagal memanggil LLM nyata, fallback ke mode deterministik:', err instanceof Error ? err.message : err)
      }
    }

    // 2. Fallback Mode Deterministik
    const materialsResult = ctx.materials.map((m) => ({
      material_id: m.id,
      title: m.title,
      outline: [
        {
          id: `sec-1-${m.id.slice(0, 6)}`,
          heading: `Pengantar ${m.title}`,
          page_start: 1,
          page_end: 2,
          chunk_ids: chunks.filter((c) => c.material_id === m.id).map((c) => c.chunk_id),
          importance: 0.85,
          summary: `Tinjauan awal materi perkuliahan mengenai prinsip dasar ${m.title}.`,
        },
        {
          id: `sec-2-${m.id.slice(0, 6)}`,
          heading: `Penerapan dan Teori Lanjutan`,
          page_start: 3,
          page_end: 4,
          chunk_ids: chunks.filter((c) => c.material_id === m.id).map((c) => c.chunk_id),
          importance: 0.95,
          summary: `Analisis mendalam terhadap studi kasus dan implementasi praktis konsep.`,
        },
      ],
    }))

    return { materials: materialsResult }
  },

  async persist(ctx: AgentContext, out: ResearchOutput, tx): Promise<void> {
    await tx.workflowStepOutput.upsert({
      where: {
        stepId: ctx.stepId,
      },
      update: {
        data: out as unknown as Prisma.InputJsonValue,
      },
      create: {
        stepId: ctx.stepId,
        data: out as unknown as Prisma.InputJsonValue,
      },
    })

    // OPT-L18: Simpan hasil outline ke material_derivatives agar dapat dipakai ulang seketika
    const optL18Enabled = process.env.OPT_L18 !== 'false'
    if (optL18Enabled && out.materials && out.materials.length > 0) {
      for (const m of out.materials) {
        try {
          await tx.$executeRaw`
            INSERT INTO material_derivatives (user_id, material_id, kind, prompt_version, source_checksum, content, created_at)
            VALUES (${ctx.userId}, ${m.material_id}::uuid, 'outline', ${prompt.version}, 'auto_checksum', ${JSON.stringify(m.outline)}::jsonb, now())
            ON CONFLICT (material_id, kind, prompt_version)
            DO UPDATE SET content = EXCLUDED.content, created_at = now()
          `
        } catch (err) {
          console.warn('[ResearchAgent] Gagal menyimpan outline ke material_derivatives:', err)
        }
      }
    }
  },
}
