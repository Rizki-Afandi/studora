import 'dotenv/config'

// Mock 'server-only'
try {
  const serverOnlyPath = require.resolve('server-only')
  require.cache[serverOnlyPath] = {
    id: serverOnlyPath,
    filename: serverOnlyPath,
    loaded: true,
    exports: {},
  } as unknown as NodeJS.Module
} catch {}

import { handleRunsWatchdogJob } from '../server/jobs/handlers/watchdog'
import { handleSessionsMarkMissedJob } from '../server/jobs/handlers/sessions-cleanup'
import { handleSuggestionsRefreshJob } from '../server/jobs/handlers/suggestions'
import { handleUploadsCleanupJob } from '../server/jobs/handlers/uploads-cleanup'
import { handleExpireAssistantActionsJob } from '../server/jobs/handlers/assistant-actions-expire'

async function runScheduledJobsTest() {
  console.log('=== Test Scheduled Background Jobs ===\n')

  try {
    console.log('1. Testing handleRunsWatchdogJob...')
    const watchdogResult = await handleRunsWatchdogJob()
    console.log('   Watchdog result:', watchdogResult)

    console.log('\n2. Testing handleSessionsMarkMissedJob...')
    const missedResult = await handleSessionsMarkMissedJob()
    console.log('   Sessions marked missed result:', missedResult)

    console.log('\n3. Testing handleSuggestionsRefreshJob...')
    const suggestionsResult = await handleSuggestionsRefreshJob()
    console.log('   Suggestions refresh result:', suggestionsResult)

    console.log('\n4. Testing handleUploadsCleanupJob...')
    const uploadsResult = await handleUploadsCleanupJob()
    console.log('   Uploads cleanup result:', uploadsResult)

    console.log('\n5. Testing handleExpireAssistantActionsJob...')
    const expireResult = await handleExpireAssistantActionsJob()
    console.log('   Assistant actions expire result:', expireResult)

    console.log('\nAll 5 scheduled job handlers executed successfully!')
  } catch (err) {
    console.error('Error during scheduled jobs test:', err)
    process.exit(1)
  }
}

runScheduledJobsTest()
