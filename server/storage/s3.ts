import 'server-only'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { env } from '@/server/config/env'

export interface StorageObjectMeta {
  contentLength: number
  contentType: string
  etag?: string
  lastModified?: Date
}

export function sanitizeFileName(fileName: string): string {
  // Strip paths, control characters, limit to 200 chars
  const base = fileName.replace(/^.*[\\/]/, '')
  const sanitized = base.replace(/[^\w.-]/g, '_')
  return sanitized.slice(0, 200) || 'document.pdf'
}

export function buildStorageKey(userId: string, materialId: string, fileName: string): string {
  const safeName = sanitizeFileName(fileName)
  return `users/${userId}/materials/${materialId}/${safeName}`
}

export function buildExportStorageKey(userId: string, exportId: string, format: string): string {
  return `users/${userId}/exports/${exportId}.${format}`
}

/**
 * AWS Signature Version 4 helper for presigned URLs and S3 API calls.
 * Works with AWS S3, Cloudflare R2, and local MinIO.
 */
export function generatePresignedUrl(params: {
  method: 'GET' | 'PUT' | 'DELETE'
  key: string
  expiresInSeconds?: number
  contentType?: string
}): string {
  const expiresIn = params.expiresInSeconds || 300 // default 5 minutes
  const now = new Date()
  const dateIso = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateOnly = dateIso.slice(0, 8)

  const region = env.S3_REGION || 'us-east-1'
  const service = 's3'
  const endpoint = env.S3_ENDPOINT || `https://s3.${region}.amazonaws.com`
  const bucket = env.S3_BUCKET || 'ai-lms-materials'
  const accessKey = env.S3_ACCESS_KEY_ID || 'dummy_access_key'
  const secretKey = env.S3_SECRET_ACCESS_KEY || 'dummy_secret_key'

  const credentialScope = `${dateOnly}/${region}/${service}/aws4_request`
  const credential = `${accessKey}/${credentialScope}`

  // Query parameters
  const queryParams = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': credential,
    'X-Amz-Date': dateIso,
    'X-Amz-Expires': expiresIn.toString(),
    'X-Amz-SignedHeaders': 'host',
  })

  // URL path
  let host = ''
  let path = ''
  try {
    const urlObj = new URL(endpoint)
    host = urlObj.host
    if (env.S3_FORCE_PATH_STYLE) {
      path = `/${bucket}/${params.key}`
    } else {
      host = `${bucket}.${host}`
      path = `/${params.key}`
    }
  } catch {
    host = `${bucket}.s3.${region}.amazonaws.com`
    path = `/${params.key}`
  }

  const canonicalQueryString = Array.from(queryParams.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')

  const canonicalHeaders = `host:${host}\n`
  const signedHeaders = 'host'
  const payloadHash = 'UNSIGNED-PAYLOAD'

  const canonicalRequest = [
    params.method,
    path,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n')

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    dateIso,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n')

  // Calculate signature
  const kDate = crypto.createHmac('sha256', `AWS4${secretKey}`).update(dateOnly).digest()
  const kRegion = crypto.createHmac('sha256', kDate).update(region).digest()
  const kService = crypto.createHmac('sha256', kRegion).update(service).digest()
  const kSigning = crypto.createHmac('sha256', kService).update('aws4_request').digest()
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  return `${endpoint}${path}?${canonicalQueryString}&X-Amz-Signature=${signature}`
}

export async function deleteStorageObject(key: string): Promise<void> {
  if (env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY && env.S3_ENDPOINT) {
    const url = generatePresignedUrl({ method: 'DELETE', key, expiresInSeconds: 300 })
    const response = await fetch(url, { method: 'DELETE' })
    if (!response.ok && response.status !== 404) {
      throw new Error(`Gagal menghapus objek penyimpanan (${response.status}).`)
    }
  }
  const localBase = path.join(process.cwd(), '.storage')
  const fullPath = path.join(localBase, key)
  try {
    await fs.unlink(fullPath)
  } catch {
    // Ignore if not present locally
  }
  console.log(`[Storage] Object deleted: ${key}`)
}

export async function headStorageObject(key: string): Promise<StorageObjectMeta | null> {
  // If S3 endpoint configured, call HEAD request
  if (env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY) {
    try {
      const url = generatePresignedUrl({ method: 'GET', key, expiresInSeconds: 60 })
      const res = await fetch(url, { method: 'HEAD' })
      if (!res.ok) return null
      return {
        contentLength: Number(res.headers.get('content-length') || 0),
        contentType: res.headers.get('content-type') || 'application/octet-stream',
        etag: res.headers.get('etag') || undefined,
      }
    } catch {
      return null
    }
  }

  // Fallback for dev: return dummy meta
  return {
    contentLength: 1024 * 1024,
    contentType: 'application/pdf',
  }
}

export async function putStorageObject(
  key: string,
  buffer: Buffer,
  contentType = 'application/octet-stream'
): Promise<void> {
  if (env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY && env.S3_ENDPOINT) {
    const url = generatePresignedUrl({ method: 'PUT', key, contentType, expiresInSeconds: 600 })
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: new Uint8Array(buffer),
    })
    if (!res.ok) throw new Error(`Gagal mengunggah objek ke penyimpanan (${res.status}).`)
    return
  }

  const localBase = path.join(process.cwd(), '.storage')
  const fullPath = path.join(localBase, key)
  await fs.mkdir(path.dirname(fullPath), { recursive: true })
  await fs.writeFile(fullPath, buffer)
}

export async function getStorageObject(key: string): Promise<Buffer | null> {
  if (env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY && env.S3_ENDPOINT) {
    try {
      const url = generatePresignedUrl({
        method: 'GET',
        key,
        expiresInSeconds: 600,
      })
      const res = await fetch(url)
      if (res.ok) {
        const arrayBuf = await res.arrayBuffer()
        return Buffer.from(arrayBuf)
      }
    } catch {
      return null
    }
  }

  const localBase = path.join(process.cwd(), '.storage')
  const fullPath = path.join(localBase, key)
  try {
    return await fs.readFile(fullPath)
  } catch {
    return null
  }
}

