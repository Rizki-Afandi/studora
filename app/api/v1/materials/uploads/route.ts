import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/materials/service'
import { z } from 'zod'

const UploadFilesSchema = z.object({
  files: z
    .array(
      z.object({
        filename: z.string().min(1),
        mime_type: z.string().min(1),
        size_bytes: z.number().int().positive(),
        course_id: z.string().uuid().nullable().optional(),
        new_course_name: z.string().optional(),
      })
    )
    .min(1)
    .max(5),
})

export const POST = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = UploadFilesSchema.parse(body)
  const results = await service.createMaterialUploads(ctx.user.id, parsed.files)
  return NextResponse.json({ data: results }, { status: 201 })
})

