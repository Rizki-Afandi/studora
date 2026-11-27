import { NextResponse } from 'next/server'
import { publicHandler } from '@/server/http/handler'

export const GET = publicHandler(async () => {
  return NextResponse.json({
    data: {
      upload: {
        max_bytes: 25 * 1024 * 1024, // 25 MB
        accepted_mime_types: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'text/plain',
          'text/markdown',
        ],
      },
      limits: {
        max_materials_per_run: 5,
        max_storage_bytes: 500 * 1024 * 1024, // 500 MB
        daily_runs_limit: 20,
        concurrent_runs_limit: 2,
      },
      outputs: [
        'summary',
        'key_concepts',
        'study_notes',
        'practice_quiz',
        'study_plan',
      ],
      goals: [
        'summarize',
        'exam_prep',
        'quizzes',
        'schedule',
        'assignments',
        'habits',
      ],
      defaults: {
        language: 'id',
        timezone: 'Asia/Jakarta',
      },
    },
  })
})

