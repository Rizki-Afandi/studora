import 'server-only'
import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

const prismaClientSingleton = () => {
  const connectionString = process.env.DATABASE_URL
  const isWorker = process.env.IS_WORKER === 'true'
  const statementTimeout = isWorker ? 120000 : 15000 // OPT-D11: 15s web, 120s worker

  const pool = new Pool({
    connectionString,
    max: 10,
    statement_timeout: statementTimeout,
    idle_in_transaction_session_timeout: 30000, // OPT-D11: 30s idle in tx
    connectionTimeoutMillis: 5000, // OPT-D11: 5s connection timeout
  })
  const adapter = new PrismaPg(pool)
  return new PrismaClient({ adapter })
}

declare const globalThis: {
  prismaGlobal: ReturnType<typeof prismaClientSingleton> | undefined
} & typeof global

export const prisma = globalThis.prismaGlobal ?? prismaClientSingleton()

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma
}

/**
 * OPT-X10: Pemanasan koneksi database untuk mengeliminasi latensi cold-start.
 */
export async function warmupDatabaseConnection(): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`
    console.log('[Database] Connection pool warmed up successfully.')
  } catch (err) {
    console.warn('[Database] Failed to warm up connection pool:', err)
  }
}

export default prisma

