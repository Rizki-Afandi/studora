import 'server-only'
import { schedule } from './queues'

export function registerJobSchedules(): void {
  // Watchdog: recover stuck steps
  schedule('runs.watchdog', '* * * * *')

  // Scan tasks due within 48h
  schedule('tasks.due_soon_scan', '0 * * * *')

  // Scan upcoming study sessions in 10-15 mins
  schedule('sessions.reminder_scan', '*/5 * * * *')

  // Mark expired study sessions as missed (> 2 hours)
  schedule('sessions.mark_missed', '15 * * * *')

  // Refresh proactive suggestions
  schedule('suggestions.refresh', '*/30 * * * *')

  // Clean stale uploads (> 24 hours)
  schedule('uploads.cleanup', '0 * * * *')

  // Expire unconfirmed assistant actions (> 10 mins)
  schedule('assistant.expire_actions', '*/5 * * * *')

  // Daily purge of soft deleted data & expired idempotency keys
  schedule('data.purge', '0 3 * * *')
}

