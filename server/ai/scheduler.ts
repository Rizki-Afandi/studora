import 'server-only'

export type PriorityLane = 'P0' | 'P1' | 'P2' | 'P3'

export interface ScheduledTask<T> {
  id: string
  userId: string
  lane: PriorityLane
  fn: () => Promise<T>
  resolve: (value: T) => void
  reject: (reason?: unknown) => void
  enqueuedAt: number
  abortSignal?: AbortSignal
}

/**
 * OPT-L21: LlmScheduler Sadar Batas Laju (Rate-Limit & Priority Aware Scheduler).
 * Menjamin chat interaktif (P0) tidak terblokir oleh alur kerja batch (P2) atau background (P3).
 * Menggunakan AIMD (Additive Increase, Multiplicative Decrease) untuk adaptasi terhadap HTTP 429.
 */
class LlmScheduler {
  private queues: Record<PriorityLane, Array<ScheduledTask<unknown>>> = {
    P0: [],
    P1: [],
    P2: [],
    P3: [],
  }

  private activeTotal = 0
  private activePerUser = new Map<string, number>()

  // AIMD parameters
  private maxConcurrency = parseInt(process.env.LLM_SCHED_MAX_CONCURRENCY || '4', 10)
  private currentConcurrencyLimit = this.maxConcurrency
  private consecutiveSuccesses = 0
  private lastBackoffMs = 0
  private readonly maxPerUser = 2

  /**
   * Menjadwalkan pemanggilan LLM dengan prioritas tertentu.
   */
  async schedule<T>(params: {
    userId: string
    lane: PriorityLane
    fn: () => Promise<T>
    abortSignal?: AbortSignal
  }): Promise<{ result: T; queueWaitMs: number }> {
    const optL21Enabled = process.env.OPT_L21 !== 'false'
    const enqueuedAt = performance.now()

    if (!optL21Enabled) {
      // Jalur langsung jika flag dimatikan
      const result = await params.fn()
      return { result, queueWaitMs: 0 }
    }

    return new Promise<{ result: T; queueWaitMs: number }>((resolve, reject) => {
      const task: ScheduledTask<T> = {
        id: `${params.lane}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: params.userId,
        lane: params.lane,
        fn: params.fn,
        resolve: (val: T) => {
          const queueWaitMs = Math.round(performance.now() - enqueuedAt)
          resolve({ result: val, queueWaitMs })
        },
        reject,
        enqueuedAt,
        abortSignal: params.abortSignal,
      }

      if (params.abortSignal) {
        params.abortSignal.addEventListener('abort', () => {
          this.removeFromQueue(task as unknown as ScheduledTask<unknown>)
          reject(new Error('LLM call aborted by client signal'))
        })
      }

      this.queues[params.lane].push(task as ScheduledTask<unknown>)
      this.drain()
    })
  }

  /**
   * Mengambil task berikutnya berdasarkan urutan prioritas: P0 -> P1 -> P2 -> P3
   */
  private getNextTask(): ScheduledTask<unknown> | null {
    const lanes: PriorityLane[] = ['P0', 'P1', 'P2', 'P3']
    for (const lane of lanes) {
      const q = this.queues[lane]
      for (let i = 0; i < q.length; i++) {
        const candidate = q[i]
        const userActive = this.activePerUser.get(candidate.userId) || 0
        // P0 boleh menembus batas per-user jika ada kapasitas umum
        if (lane === 'P0' || userActive < this.maxPerUser) {
          q.splice(i, 1)
          return candidate
        }
      }
    }
    return null
  }

  /**
   * Menjalankan antrean jika kapasitas tersedia.
   */
  private drain(): void {
    while (this.activeTotal < this.currentConcurrencyLimit) {
      const task = this.getNextTask()
      if (!task) break

      this.activeTotal++
      const userCount = this.activePerUser.get(task.userId) || 0
      this.activePerUser.set(task.userId, userCount + 1)

      this.executeTask(task)
    }
  }

  private async executeTask(task: ScheduledTask<unknown>): Promise<void> {
    try {
      const res = await task.fn()
      this.onSuccess()
      task.resolve(res)
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err)
      if (errMsg.includes('429') || errMsg.includes('quota') || errMsg.includes('Rate limit')) {
        this.onRateLimit()
      }
      task.reject(err)
    } finally {
      this.activeTotal = Math.max(0, this.activeTotal - 1)
      const uCount = this.activePerUser.get(task.userId) || 1
      if (uCount <= 1) {
        this.activePerUser.delete(task.userId)
      } else {
        this.activePerUser.set(task.userId, uCount - 1)
      }
      // Jadwalkan drain untuk task berikutnya
      setImmediate(() => this.drain())
    }
  }

  /**
   * AIMD: Menurunkan batas konkurensi saat mendeteksi HTTP 429
   */
  private onRateLimit(): void {
    const now = Date.now()
    if (now - this.lastBackoffMs < 2000) return // Debounce penurunan
    this.lastBackoffMs = now
    this.consecutiveSuccesses = 0
    this.currentConcurrencyLimit = Math.max(1, Math.floor(this.currentConcurrencyLimit * 0.5))
    console.warn(`[LlmScheduler] 429 terdeteksi! Mengurangi batas konkurensi ke ${this.currentConcurrencyLimit}`)
  }

  /**
   * AIMD: Menaikkan batas konkurensi secara bertahap saat stabil
   */
  private onSuccess(): void {
    this.consecutiveSuccesses++
    if (this.consecutiveSuccesses >= 5 && this.currentConcurrencyLimit < this.maxConcurrency) {
      this.consecutiveSuccesses = 0
      this.currentConcurrencyLimit = Math.min(this.maxConcurrency, this.currentConcurrencyLimit + 1)
      console.log(`[LlmScheduler] Kestabilan tercapai. Menaikkan konkurensi ke ${this.currentConcurrencyLimit}`)
    }
  }

  private removeFromQueue(task: ScheduledTask<unknown>): void {
    const q = this.queues[task.lane]
    const idx = q.indexOf(task)
    if (idx !== -1) {
      q.splice(idx, 1)
    }
  }

  getMetrics() {
    return {
      activeTotal: this.activeTotal,
      currentConcurrencyLimit: this.currentConcurrencyLimit,
      queueLengths: {
        P0: this.queues.P0.length,
        P1: this.queues.P1.length,
        P2: this.queues.P2.length,
        P3: this.queues.P3.length,
      },
    }
  }
}

export const llmScheduler = new LlmScheduler()
