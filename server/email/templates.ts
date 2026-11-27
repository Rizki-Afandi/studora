import 'server-only'

export interface EmailTemplateResult {
  subject: string
  html: string
  text: string
}

export function workflowDoneEmail(params: {
  userName: string
  runTitle: string
  resultsUrl: string
}): EmailTemplateResult {
  return {
    subject: `Alur Kerja Selesai: ${params.runTitle}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>Halo, ${params.userName}!</h2>
        <p>Alur kerja AI untuk <strong>${params.runTitle}</strong> telah selesai diproses.</p>
        <p>Hasil ringkasan, konsep kunci, dan kuis telah siap untuk kamu pelajari.</p>
        <div style="margin: 24px 0;">
          <a href="${params.resultsUrl}" style="background: #2b6cb0; color: white; padding: 10px 18px; border-radius: 6px; text-decoration: none; font-weight: bold;">
            Lihat Hasil Belajar
          </a>
        </div>
        <p style="color: #718096; font-size: 13px;">AI Study Partner LMS — Belajar Cerdas & Terstruktur</p>
      </div>
    `,
    text: `Halo ${params.userName}, alur kerja AI untuk "${params.runTitle}" telah selesai. Lihat hasil di: ${params.resultsUrl}`,
  }
}

export function taskDueEmail(params: {
  userName: string
  taskTitle: string
  dueAt: string
  taskUrl: string
}): EmailTemplateResult {
  return {
    subject: `Pengingat Tenggat Waktu: ${params.taskTitle}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>Halo, ${params.userName}!</h2>
        <p>Kamu memiliki tugas yang akan jatuh tempo segera:</p>
        <div style="background: #f7fafc; border: 1px solid #e2e8f0; padding: 14px; border-radius: 6px; margin: 16px 0;">
          <strong style="font-size: 16px;">${params.taskTitle}</strong>
          <div style="color: #e53e3e; font-size: 13px; margin-top: 4px;">Tenggat: ${params.dueAt}</div>
        </div>
        <div style="margin: 20px 0;">
          <a href="${params.taskUrl}" style="background: #2b6cb0; color: white; padding: 10px 18px; border-radius: 6px; text-decoration: none;">
            Buka Daftar Tugas
          </a>
        </div>
      </div>
    `,
    text: `Halo ${params.userName}, tugas "${params.taskTitle}" akan jatuh tempo pada ${params.dueAt}. Kelola di: ${params.taskUrl}`,
  }
}

