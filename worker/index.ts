import "dotenv/config";
import "../scripts/register-server-only";

// Mock 'server-only' for standalone node worker runner
try {
  const serverOnlyPath = require.resolve("server-only");
  require.cache[serverOnlyPath] = {
    id: serverOnlyPath,
    filename: serverOnlyPath,
    loaded: true,
    exports: {},
  } as unknown as NodeJS.Module;
} catch {
  // Ignored if server-only not found
}

import { registerJobSchedules } from "@/server/jobs/schedules";
import { handleRunsWatchdogJob } from "@/server/jobs/handlers/watchdog";
import {
  handleDueSoonScanJob,
  handleSessionReminderScanJob,
} from "@/server/jobs/handlers/notifications";
import { handleSessionsMarkMissedJob } from "@/server/jobs/handlers/sessions-cleanup";
import { handleSuggestionsRefreshJob } from "@/server/jobs/handlers/suggestions";
import { handleUploadsCleanupJob } from "@/server/jobs/handlers/uploads-cleanup";
import { handleExpireAssistantActionsJob } from "@/server/jobs/handlers/assistant-actions-expire";
import { handleDataPurgeJob } from "@/server/jobs/handlers/data-purge";
import { warmupDatabaseConnection } from "@/server/db/client";

console.log("[Worker] Starting AI LMS background worker process...");

// OPT-X10: Pemanasan koneksi database saat boot
void warmupDatabaseConnection();

// Register scheduled cron jobs
registerJobSchedules();

// Background interval loops for dev / standalone runner
const intervals: NodeJS.Timeout[] = [];

// 1. Runs Watchdog every 1 minute per §9.7 & §11
intervals.push(
  setInterval(
    async () => {
      try {
        await handleRunsWatchdogJob();
      } catch (e) {
        console.error("[Worker] Error in handleRunsWatchdogJob:", e);
      }
    },
    1 * 60 * 1000,
  ),
);

// 2. Session reminder scan every 5 minutes per §11
intervals.push(
  setInterval(
    async () => {
      try {
        await handleSessionReminderScanJob();
      } catch (e) {
        console.error("[Worker] Error in handleSessionReminderScanJob:", e);
      }
    },
    5 * 60 * 1000,
  ),
);

// 3. Expire unconfirmed assistant actions every 5 minutes per assistant-runbook.md §4.3
intervals.push(
  setInterval(
    async () => {
      try {
        await handleExpireAssistantActionsJob();
      } catch (e) {
        console.error("[Worker] Error in handleExpireAssistantActionsJob:", e);
      }
    },
    5 * 60 * 1000,
  ),
);

// 4. Due soon task scan every 10 minutes per §11
intervals.push(
  setInterval(
    async () => {
      try {
        await handleDueSoonScanJob();
      } catch (e) {
        console.error("[Worker] Error in handleDueSoonScanJob:", e);
      }
    },
    10 * 60 * 1000,
  ),
);

// 5. Mark missed study sessions every 15 minutes per §11
intervals.push(
  setInterval(
    async () => {
      try {
        await handleSessionsMarkMissedJob();
      } catch (e) {
        console.error("[Worker] Error in handleSessionsMarkMissedJob:", e);
      }
    },
    15 * 60 * 1000,
  ),
);

// 6. Refresh proactive suggestions every 30 minutes per §8.11 & §11
intervals.push(
  setInterval(
    async () => {
      try {
        await handleSuggestionsRefreshJob();
      } catch (e) {
        console.error("[Worker] Error in handleSuggestionsRefreshJob:", e);
      }
    },
    30 * 60 * 1000,
  ),
);

// 7. Clean stale uploads (> 24h) every 60 minutes per §11
intervals.push(
  setInterval(
    async () => {
      try {
        await handleUploadsCleanupJob();
      } catch (e) {
        console.error("[Worker] Error in handleUploadsCleanupJob:", e);
      }
    },
    60 * 60 * 1000,
  ),
);

// 8. Daily purge check once every hour per §11
intervals.push(
  setInterval(
    async () => {
      try {
        await handleDataPurgeJob();
      } catch (e) {
        console.error("[Worker] Error in handleDataPurgeJob:", e);
      }
    },
    60 * 60 * 1000,
  ),
);

// Graceful shutdown per §9.7
function shutdown(signal: string) {
  console.log(`[Worker] Received ${signal}. Shutting down gracefully...`);
  for (const interval of intervals) {
    clearInterval(interval);
  }
  process.exit(0);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

console.log(
  "[Worker] Worker initialized and listening for all background scheduled jobs.",
);
