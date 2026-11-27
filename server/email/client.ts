import 'server-only'
import { env } from '@/server/config/env'
import { EmailTemplateResult } from './templates'

export async function sendEmail(params: {
  to: string
  template: EmailTemplateResult
}): Promise<void> {
  // If Resend or SMTP configured, call provider.
  // In dev / sandbox: log to console or Mailpit.
  console.log(`[Email] Sending to ${params.to} from ${env.EMAIL_FROM}:`)
  console.log(`[Email Subject] ${params.template.subject}`)
  console.log(`[Email Content] ${params.template.text}`)
}

