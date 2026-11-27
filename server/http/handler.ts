import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { AppError } from './errors'
import { requireUser } from '@/server/auth/session'
import crypto from 'node:crypto'

export interface UserContext {
  user: {
    id: string
    name: string
    email: string
    emailVerified: boolean
    image?: string | null
  }
}

export type AuthenticatedRouteHandler = (
  req: NextRequest,
  ctx: UserContext,
  routeProps: { params: Promise<Record<string, string | string[]>> }
) => Promise<NextResponse | Response>

export type PublicRouteHandler = (
  req: NextRequest,
  routeProps: { params: Promise<Record<string, string | string[]>> }
) => Promise<NextResponse | Response>

function formatErrorResponse(err: unknown, requestId: string) {
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
          request_id: requestId,
        },
      },
      { status: err.httpStatus }
    )
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Periksa kembali isian Anda.',
          details: err.flatten(),
          request_id: requestId,
        },
      },
      { status: 422 }
    )
  }

  if (err instanceof Error && err.message === 'UNAUTHENTICATED') {
    return NextResponse.json(
      {
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Sesi Anda berakhir. Silakan masuk kembali.',
          request_id: requestId,
        },
      },
      { status: 401 }
    )
  }

  console.error(`[INTERNAL_ERROR][${requestId}]`, err)

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL',
        message: `Terjadi kesalahan di server kami. Kode referensi: ${requestId}.`,
        request_id: requestId,
      },
    },
    { status: 500 }
  )
}

export function withUser(handler: AuthenticatedRouteHandler) {
  return async (
    req: NextRequest,
    routeProps: { params: Promise<Record<string, string | string[]>> }
  ) => {
    const requestId = crypto.randomUUID().slice(0, 8)
    try {
      const session = await requireUser()
      return await handler(req, { user: session.user }, routeProps)
    } catch (err: unknown) {
      return formatErrorResponse(err, requestId)
    }
  }
}

export function publicHandler(handler: PublicRouteHandler) {
  return async (
    req: NextRequest,
    routeProps: { params: Promise<Record<string, string | string[]>> }
  ) => {
    const requestId = crypto.randomUUID().slice(0, 8)
    try {
      return await handler(req, routeProps)
    } catch (err: unknown) {
      return formatErrorResponse(err, requestId)
    }
  }
}

