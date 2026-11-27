import { test, expect } from '@playwright/test'

test.describe('FASE C6 UI & Accessibility Test Suite (§13)', () => {
  test.beforeEach(async ({ page }) => {
    // Siapkan halaman HTML dengan markup komponen C6 untuk pengujian interaksi & a11y DOM
    await page.setContent(`
      <!DOCTYPE html>
      <html lang="id">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>AI LMS - Uji Poles UI & Aksesibilitas</title>
          <style>
            .hidden { display: none !important; }
            .min-touch { min-width: 44px; min-height: 44px; }
            .mobile-sheet { position: fixed; inset: 0; width: 100%; height: 100%; border-radius: 0; }
            @media (min-width: 640px) {
              .mobile-sheet { position: fixed; inset: auto; bottom: 24px; right: 24px; width: 420px; height: 600px; border-radius: 16px; }
            }
          </style>
        </head>
        <body class="bg-slate-50 text-slate-900">
          <main>
            <h1>Pengujian Komponen Asisten C6</h1>
            <p>Verifikasi tombol, keyboard shortcuts, dialog, a11y, dan kartu konfirmasi.</p>

            <!-- Floating Toggle Button -->
            <div data-ai-hide="true" id="floating-container">
              <button
                id="btn-open-assistant"
                type="button"
                aria-label="Buka Asisten AI (Ctrl + /)"
                class="min-touch"
                style="min-width: 44px; min-height: 44px;"
              >
                Asisten AI
              </button>
            </div>

            <!-- Assistant Dialog Panel (Awalnya terlihat untuk pengujian subkomponen) -->
            <div
              id="assistant-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="assistant-panel-title"
              data-ai-hide="true"
              class="mobile-sheet"
            >
              <div class="header">
                <span id="assistant-panel-title">Asisten Belajar</span>
                <button id="btn-close-panel" type="button" aria-label="Tutup panel asisten (Esc)">Tutup</button>
              </div>

              <!-- Message List dengan role=log dan aria-live=polite -->
              <div
                id="message-list"
                role="log"
                aria-live="polite"
                aria-label="Riwayat percakapan asisten"
              >
                <!-- Saran Rute Kontekstual di Status Kosong -->
                <div id="route-suggestions">
                  <button type="button" class="sug-chip" aria-label="Saran: Apa agenda belajar saya hari ini?">
                    Apa agenda belajar saya hari ini?
                  </button>
                  <button type="button" class="sug-chip" aria-label="Saran: Bantu saya membuat rencana belajar minggu ini">
                    Bantu saya membuat rencana belajar minggu ini
                  </button>
                </div>

                <!-- Scope Refusal Card B1 -->
                <div
                  role="region"
                  aria-label="Pemberitahuan Ruang Lingkup Asisten"
                  id="scope-refusal-card"
                >
                  <p id="refusal-text">
                    Maaf, saya adalah asisten belajar AI khusus untuk membantu Anda dalam kegiatan perkuliahan, pemahaman materi, persiapan kuis, dan jadwal belajar di AI Study Partner. Saya tidak dapat membantu pertanyaan atau permintaan di luar ruang lingkup perkuliahan Anda.
                  </p>
                  <div class="chips">
                    <button type="button" class="refusal-chip">Jelaskan materi pertemuan terbaru</button>
                    <button type="button" class="refusal-chip">Buat kuis latihan dari materi saya</button>
                  </div>
                </div>

                <!-- Confirm Card dengan Safe-by-default keyboard navigation -->
                <div
                  id="confirm-card-1"
                  data-ai-action-id="act_del_task_99"
                  aria-label="Konfirmasi Tindakan Hapus"
                >
                  <span id="expiry-timer">⏱ 9:45</span>
                  <p>Asisten meminta izin untuk menghapus 2 tugas kuliah Anda.</p>
                  
                  <div class="items">
                    <label>
                      <input type="checkbox" id="item-chk-1" checked />
                      Tugas Basis Data
                    </label>
                    <label>
                      <input type="checkbox" id="item-chk-2" checked />
                      Tugas Jaringan Komputer
                    </label>
                  </div>

                  <!-- Safe navigation: Tolak ditaruh SEBELUM Setujui untuk menghindari accidental confirm via Enter/Tab -->
                  <div class="actions">
                    <button id="btn-reject-action" type="button" tabindex="0">Tolak</button>
                    <button id="btn-confirm-action" type="button" tabindex="0">Setujui & Eksekusi</button>
                  </div>
                </div>

                <!-- Message Feedback 👍/👎 -->
                <div id="feedback-widget">
                  <button
                    id="btn-thumbs-up"
                    type="button"
                    aria-label="Tanggapan positif (Membantu)"
                    aria-pressed="false"
                  >
                    👍
                  </button>
                  <button
                    id="btn-thumbs-down"
                    type="button"
                    aria-label="Tanggapan negatif (Kurang membantu)"
                    aria-pressed="false"
                  >
                    👎
                  </button>
                  <span id="feedback-msg" class="hidden">Terima kasih atas tanggapan Anda.</span>
                </div>
              </div>

              <!-- Composer dengan Target Sentuh Minimal 44x44px -->
              <div id="composer">
                <button
                  id="btn-attach"
                  type="button"
                  aria-label="Lampirkan dokumen perkuliahan (PDF, DOCX, MD)"
                  style="min-width: 44px; min-height: 44px;"
                >
                  Lampiran
                </button>
                <textarea
                  id="chat-input"
                  aria-label="Ketik pesan pertanyaan untuk asisten"
                  placeholder="Tanyakan materi..."
                ></textarea>
                <button
                  id="btn-send"
                  type="button"
                  aria-label="Kirim pesan ke asisten"
                  style="min-width: 44px; min-height: 44px;"
                >
                  Kirim
                </button>
              </div>
            </div>
          </main>

          <script>
            // Logika pintasan keyboard global: Ctrl + / atau Cmd + /
            window.addEventListener('keydown', (e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === '/') {
                e.preventDefault();
                const panel = document.getElementById('assistant-panel');
                panel.classList.toggle('hidden');
              }
              if (e.key === 'Escape') {
                const panel = document.getElementById('assistant-panel');
                if (!panel.classList.contains('hidden')) {
                  panel.classList.add('hidden');
                }
              }
            });

            document.getElementById('btn-open-assistant').addEventListener('click', () => {
              document.getElementById('assistant-panel').classList.remove('hidden');
            });
            document.getElementById('btn-close-panel').addEventListener('click', () => {
              document.getElementById('assistant-panel').classList.add('hidden');
            });

            // Feedback button toggle
            const btnUp = document.getElementById('btn-thumbs-up');
            const btnDown = document.getElementById('btn-thumbs-down');
            const fbMsg = document.getElementById('feedback-msg');

            btnUp.addEventListener('click', () => {
              btnUp.setAttribute('aria-pressed', 'true');
              btnDown.setAttribute('aria-pressed', 'false');
              fbMsg.classList.remove('hidden');
            });

            btnDown.addEventListener('click', () => {
              btnDown.setAttribute('aria-pressed', 'true');
              btnUp.setAttribute('aria-pressed', 'false');
              fbMsg.classList.remove('hidden');
            });
          </script>
        </body>
      </html>
    `)
  })

  test('C6.1: Tombol Mengambang & Ukuran Target Sentuh (≥ 44x44px)', async ({ page }) => {
    const btn = page.locator('#btn-open-assistant')
    await expect(btn).toBeVisible()
    await expect(btn).toHaveAttribute('aria-label', 'Buka Asisten AI (Ctrl + /)')

    const box = await btn.boundingBox()
    expect(box).not.toBeNull()
    if (box) {
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }

    // Periksa juga tombol composer touch target
    const btnAttach = page.locator('#btn-attach')
    const attachBox = await btnAttach.boundingBox()
    if (attachBox) {
      expect(attachBox.width).toBeGreaterThanOrEqual(44)
      expect(attachBox.height).toBeGreaterThanOrEqual(44)
    }
  })

  test('C6.2: Pintasan Keyboard Global (Ctrl+/ untuk Buka, Esc untuk Tutup)', async ({ page }) => {
    const panel = page.locator('#assistant-panel')
    await expect(panel).toBeVisible()

    // Tekan Esc untuk menutup
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()

    // Tekan Ctrl + / untuk membuka kembali
    await page.keyboard.press('Control+/')
    await expect(panel).toBeVisible()
    await expect(panel).toHaveAttribute('role', 'dialog')
    await expect(panel).toHaveAttribute('aria-modal', 'true')
    await expect(panel).toHaveAttribute('aria-labelledby', 'assistant-panel-title')
  })

  test('C6.3: Aksesibilitas Riwayat Pesan (role="log", aria-live="polite")', async ({ page }) => {
    const msgList = page.locator('#message-list')
    await expect(msgList).toHaveAttribute('role', 'log')
    await expect(msgList).toHaveAttribute('aria-live', 'polite')
    await expect(msgList).toHaveAttribute('aria-label', 'Riwayat percakapan asisten')
  })

  test('C6.4: Teks Baku ScopeRefusal (Lampiran B1) & Region Landmark', async ({ page }) => {
    const scopeRegion = page.locator('#scope-refusal-card')
    await expect(scopeRegion).toHaveAttribute('role', 'region')
    await expect(scopeRegion).toHaveAttribute('aria-label', 'Pemberitahuan Ruang Lingkup Asisten')

    const text = await page.locator('#refusal-text').innerText()
    expect(text).toContain('Maaf, saya adalah asisten belajar AI khusus untuk membantu Anda')
    expect(text).toContain('AI Study Partner')
    expect(text).toContain('di luar ruang lingkup perkuliahan Anda')
  })

  test('C6.5: Navigasi Keyboard Aman Kartu Konfirmasi (Safe-by-Default Tolak First)', async ({ page }) => {
    // Pastikan tombol 'Tolak' mendahului tombol 'Setujui' dalam urutan DOM
    const buttons = page.locator('#confirm-card-1 .actions button')
    await expect(buttons.nth(0)).toHaveText('Tolak')
    await expect(buttons.nth(1)).toHaveText('Setujui & Eksekusi')

    // Hitung mundur waktu tampil
    const timer = page.locator('#expiry-timer')
    await expect(timer).toContainText('9:45')

    // Checkbox per-item dapat diakses keyboard
    const chk1 = page.locator('#item-chk-1')
    await expect(chk1).toBeChecked()
    await chk1.uncheck()
    await expect(chk1).not.toBeChecked()
  })

  test('C6.6: Uji Interaksi Feedback 👍/👎 dan State Aksesibel (aria-pressed)', async ({ page }) => {
    const btnUp = page.locator('#btn-thumbs-up')
    const btnDown = page.locator('#btn-thumbs-down')
    const fbMsg = page.locator('#feedback-msg')

    await expect(btnUp).toHaveAttribute('aria-pressed', 'false')
    await expect(btnDown).toHaveAttribute('aria-pressed', 'false')
    await expect(fbMsg).toBeHidden()

    // Klik jempol ke atas
    await btnUp.click()
    await expect(btnUp).toHaveAttribute('aria-pressed', 'true')
    await expect(btnDown).toHaveAttribute('aria-pressed', 'false')
    await expect(fbMsg).toBeVisible()
    await expect(fbMsg).toHaveText('Terima kasih atas tanggapan Anda.')

    // Beralih jempol ke bawah
    await btnDown.click()
    await expect(btnUp).toHaveAttribute('aria-pressed', 'false')
    await expect(btnDown).toHaveAttribute('aria-pressed', 'true')
  })

  test('C6.7: Tampilan Mobile Seluler (Full-Screen Sheet Safari iOS & Chrome Android)', async ({ page }) => {
    // 1. Simulasikan iPhone Safari Viewport (390 x 844)
    await page.setViewportSize({ width: 390, height: 844 })

    const panel = page.locator('#assistant-panel')
    await expect(panel).toBeVisible()

    const mobileBox = await panel.boundingBox()
    expect(mobileBox).not.toBeNull()
    if (mobileBox) {
      // Memenuhi lebar layar pada viewport seluler (< 640px)
      expect(mobileBox.width).toBe(390)
      expect(mobileBox.height).toBe(844)
    }

    // 2. Simulasikan Desktop Viewport (1280 x 800)
    await page.setViewportSize({ width: 1280, height: 800 })
    const desktopBox = await panel.boundingBox()
    expect(desktopBox).not.toBeNull()
    if (desktopBox) {
      // Menjadi floating window 420x600 px pada viewport desktop (>= 640px)
      expect(desktopBox.width).toBe(420)
      expect(desktopBox.height).toBe(600)
    }
  })
})
