import 'server-only'
import { prisma } from '@/server/db/client'
import { deleteStorageObject } from '@/server/storage/s3'

/**
 * Uploads Cleanup Job per §11:
 * - Runs every hour (cron: 0 * * * *).
 * - Finds materials with status = 'uploading' older than 24 hours.
 * - Deletes associated storage object (S3/MinIO) and hard-deletes material record from database.
 */
export async function handleUploadsCleanupJob(): Promise<{ deletedCount: number }> {
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

  const staleUploads = await prisma.material.findMany({
    where: {
      status: 'uploading',
      createdAt: { lte: twentyFourHoursAgo },
    },
    select: {
      id: true,
      storageKey: true,
    },
    take: 100,
  })

  let deletedCount = 0

  for (const material of staleUploads) {
    try {
      // 1. Delete S3 / local storage object
      if (material.storageKey) {
        try {
          await deleteStorageObject(material.storageKey)
        } catch (storageErr) {
          console.warn(`[UploadsCleanup] Warning deleting storage object ${material.storageKey}:`, storageErr)
        }
      }

      // 2. Hard delete material record from database
      await prisma.material.delete({
        where: { id: material.id },
      })

      deletedCount++
    } catch (err) {
      console.error(`[UploadsCleanup] Error deleting stale material ${material.id}:`, err)
    }
  }

  if (deletedCount > 0) {
    console.log(`[UploadsCleanup] Dihapus ${deletedCount} materi berstatus 'uploading' yang kedaluwarsa (> 24 jam).`)
  }

  return { deletedCount }
}
