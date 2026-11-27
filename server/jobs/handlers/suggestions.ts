import 'server-only'
import { prisma } from '@/server/db/client'
import { Prisma } from '@prisma/client'

interface CandidateSuggestion {
  kind: string
  title: string
  payload: Record<string, unknown>
  dedupeKey: string
}

/**
 * Suggestions Refresh Job per §8.11 & §11:
 * - Runs every 30 minutes and triggered by events.
 * - Generates proactive, rule-based suggestions (max 3 active per user, deterministic, no LLM):
 *   1. New material 'ready' & no study_plans for that course in 7 days -> 'create_study_plan'
 *   2. Open review_flags -> 'review_flagged_items'
 *   3. Quiz attempt 'in_progress' -> 'continue_quiz'
 *   4. No materials uploaded yet -> 'upload_materials'
 */
export async function handleSuggestionsRefreshJob(payload?: {
  userId?: string
}): Promise<{ refreshedUsers: number; createdSuggestions: number }> {
  // If specific userId provided, refresh only that user, otherwise batch refresh active users
  const users = payload?.userId
    ? [{ id: payload.userId }]
    : await prisma.user.findMany({
        select: { id: true },
        take: 100,
      })

  let totalCreated = 0
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

  for (const user of users) {
    try {
      const candidates: CandidateSuggestion[] = []

      // 1. Check material count
      const materialCount = await prisma.material.count({
        where: { userId: user.id, deletedAt: null },
      })

      if (materialCount === 0) {
        candidates.push({
          kind: 'upload_materials',
          title: 'Unggah materi kuliah pertama Anda untuk memulai',
          payload: { action: 'upload' },
          dedupeKey: 'upload_materials',
        })
      } else {
        // Dismiss stale upload_materials suggestion if material now exists
        await prisma.suggestion.updateMany({
          where: {
            userId: user.id,
            dedupeKey: 'upload_materials',
            status: 'active',
          },
          data: { status: 'dismissed' },
        })

        // 2. Check open review flags
        const openFlagsCount = await prisma.reviewFlag.count({
          where: { userId: user.id, status: 'open' },
        })

        if (openFlagsCount > 0) {
          candidates.push({
            kind: 'review_flagged_items',
            title: `Tinjau ${openFlagsCount} item yang ditandai oleh Agen Tinjauan Kualitas`,
            payload: { count: openFlagsCount },
            dedupeKey: 'review_flagged_items',
          })
        } else {
          // Expire active review flags suggestion if no open flags remain
          await prisma.suggestion.updateMany({
            where: {
              userId: user.id,
              kind: 'review_flagged_items',
              status: 'active',
            },
            data: { status: 'expired' },
          })
        }

        // 3. Check quiz attempt in progress
        const inProgressAttempt = await prisma.quizAttempt.findFirst({
          where: { userId: user.id, status: 'in_progress' },
          include: { quiz: { select: { title: true } } },
          orderBy: { startedAt: 'desc' },
        })

        if (inProgressAttempt) {
          candidates.push({
            kind: 'continue_quiz',
            title: `Lanjutkan kuis: ${inProgressAttempt.quiz.title}`,
            payload: {
              attemptId: inProgressAttempt.id,
              quizId: inProgressAttempt.quizId,
            },
            dedupeKey: `continue_quiz:${inProgressAttempt.id}`,
          })
        }

        // 4. Check ready materials without study plan in 7 days
        const readyMaterials = await prisma.material.findMany({
          where: {
            userId: user.id,
            status: 'ready',
            deletedAt: null,
          },
          orderBy: { createdAt: 'desc' },
          take: 3,
        })

        for (const mat of readyMaterials) {
          let hasRecentPlan = false
          if (mat.courseId) {
            const planCount = await prisma.studyPlan.count({
              where: {
                userId: user.id,
                courseId: mat.courseId,
                createdAt: { gte: sevenDaysAgo },
              },
            })
            hasRecentPlan = planCount > 0
          }

          if (!hasRecentPlan) {
            candidates.push({
              kind: 'create_study_plan',
              title: `Buat rencana revisi 3 hari untuk ${mat.title}`,
              payload: {
                materialId: mat.id,
                courseId: mat.courseId,
                materialTitle: mat.title,
              },
              dedupeKey: `create_study_plan:${mat.id}`,
            })
            break // limit to 1 study plan suggestion per cycle
          }
        }
      }

      // Enforce max 3 active suggestions per user (§8.11)
      for (const cand of candidates.slice(0, 3)) {
        const existing = await prisma.suggestion.findUnique({
          where: {
            userId_dedupeKey: {
              userId: user.id,
              dedupeKey: cand.dedupeKey,
            },
          },
        })

        if (!existing) {
          const currentActiveCount = await prisma.suggestion.count({
            where: { userId: user.id, status: 'active' },
          })

          if (currentActiveCount < 3) {
            await prisma.suggestion.create({
              data: {
                userId: user.id,
                kind: cand.kind,
                title: cand.title,
                payload: cand.payload as unknown as Prisma.InputJsonValue,
                status: 'active',
                dedupeKey: cand.dedupeKey,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days expiration
              },
            })
            totalCreated++
          }
        } else if (existing.status === 'active') {
          // If title or payload changed, update active suggestion
          if (existing.title !== cand.title) {
            await prisma.suggestion.update({
              where: { id: existing.id },
              data: {
                title: cand.title,
                payload: cand.payload as unknown as Prisma.InputJsonValue,
              },
            })
          }
        }
      }
    } catch (userErr) {
      console.error(`[SuggestionsRefresh] Error generating suggestions for user ${user.id}:`, userErr)
    }
  }

  return { refreshedUsers: users.length, createdSuggestions: totalCreated }
}
