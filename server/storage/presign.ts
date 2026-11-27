import 'server-only'
import { buildStorageKey, generatePresignedUrl } from './s3'
import { LIMITS } from '@/server/config/limits'
import { AppError } from '@/server/http/errors'

export interface PresignUploadResult {
  storageKey: string
  uploadUrl: string
  expiresInSeconds: number
}

export function createUploadPresignedUrl(
  userId: string,
  materialId: string,
  fileName: string,
  mimeType: string
): PresignUploadResult {
  if (!(LIMITS.upload.acceptedMime as readonly string[]).includes(mimeType)) {
    throw AppError.unsupportedFileType()
  }

  const storageKey = buildStorageKey(userId, materialId, fileName)
  const expiresInSeconds = 300 // 5 minutes

  const uploadUrl = generatePresignedUrl({
    method: 'PUT',
    key: storageKey,
    expiresInSeconds,
    contentType: mimeType,
  })

  return {
    storageKey,
    uploadUrl,
    expiresInSeconds,
  }
}

export function createDownloadPresignedUrl(storageKey: string): string {
  return generatePresignedUrl({
    method: 'GET',
    key: storageKey,
    expiresInSeconds: 3600, // 1 hour
  })
}
