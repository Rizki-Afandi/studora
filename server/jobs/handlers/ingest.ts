import 'server-only'
import { ingestMaterial } from '@/server/ingestion/pipeline'

export async function handleIngestMaterialJob(payload: { materialId: string }): Promise<void> {
  await ingestMaterial(payload.materialId)
}

