export type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'QUOTA_EXCEEDED'
  | 'TOO_MANY_ACTIVE_RUNS'
  | 'CONFIRMATION_REQUIRED'
  | 'IDEMPOTENCY_CONFLICT'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'FILE_TOO_LARGE'
  | 'DOCUMENT_TOO_LARGE'
  | 'UPLOAD_INCOMPLETE'
  | 'NO_EXTRACTABLE_TEXT'
  | 'MATERIAL_NOT_READY'
  | 'MATERIAL_IN_USE'
  | 'RUN_INVALID_STATE'
  | 'PLAN_INVALID'
  | 'AGENT_REQUIRED'
  | 'REVIEW_REQUIRED'
  | 'ALREADY_ANSWERED'
  | 'WORKFLOW_FAILED'
  | 'RUN_BUDGET_EXCEEDED'
  | 'LLM_UNAVAILABLE'
  | 'PROTECTED_ACTION'
  | 'ACTION_EXPIRED'
  | 'STALE_ENTITY'
  | 'INVALID_ACTION_STATE'
  | 'INTERNAL'

export class AppError extends Error {
  public readonly code: ErrorCode
  public readonly httpStatus: number
  public readonly details?: Record<string, unknown>

  constructor(
    code: ErrorCode,
    httpStatus: number,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.httpStatus = httpStatus
    this.details = details
  }

  static unauthenticated(message = 'Sesi Anda berakhir. Silakan masuk kembali.') {
    return new AppError('UNAUTHENTICATED', 401, message)
  }

  static forbidden(message = 'Anda tidak punya izin untuk tindakan ini.') {
    return new AppError('FORBIDDEN', 403, message)
  }

  static notFound(message = 'Halaman atau data tidak ditemukan.') {
    return new AppError('NOT_FOUND', 404, message)
  }

  static validation(message = 'Periksa kembali isian Anda.', details?: Record<string, unknown>) {
    return new AppError('VALIDATION_ERROR', 422, message, details)
  }

  static conflict(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    return new AppError(code, 409, message, details)
  }

  static rateLimited(retryAfter: number, message = 'Terlalu banyak permintaan. Silakan tunggu sejenak.') {
    return new AppError('RATE_LIMITED', 429, message, { retry_after: retryAfter })
  }

  static runInvalidState(message = 'Status alur kerja tidak valid untuk aksi ini.') {
    return new AppError('RUN_INVALID_STATE', 409, message)
  }

  static unsupportedFileType(message = 'Format berkas tidak didukung. Gunakan PDF, DOCX, PPTX, TXT, atau Markdown.') {
    return new AppError('UNSUPPORTED_FILE_TYPE', 415, message)
  }

  static internal(message = 'Terjadi kesalahan di server kami.', details?: Record<string, unknown>) {
    return new AppError('INTERNAL', 500, message, details)
  }
}

