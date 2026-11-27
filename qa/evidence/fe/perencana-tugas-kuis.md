# Audit Anti-Slop & Kualitas: Perencana, Tugas & Kuis

## 1. Perencana Belajar (`/perencana`, `/study-plans`)
- **Pola**: Grid minggu 7 hari (P-09) dengan interaksi seret dnd-kit + alternatif keyboard.
- **Batas Harian**: Indikator batas tegas 2 jam harian jika beban belajar berlebih.
- **Status Draf**: Blok sesi usulan bertanda garis putus-putus (`DraftFrame`).
- **Kontrak AI**: `data-ai-entity="study_session"` + `data-ai-id={session.id}`.

## 2. Tugas & Tenggat (`/tugas`, `/tasks`)
- **Pola**: Tambah cepat bahasa alami Indonesia (P-19) via `task-natural-parser.ts` (11/11 frasa lolos uji).
- **Pengelompokan**: Segera / Minggu ini / Mendatang / Selesai.
- **Kontrak AI**:
  - `data-ai-entity="task"` + `data-ai-id={task.id}`.
  - Form input: `data-ai-field="task.title"`, `data-ai-field="task.due_date"`.
  - Tombol hapus tugas: `data-ai-risk="destructive"`.

## 3. Kuis & Latihan (`/kuis`, `/quizzes`, `/kuis/[id]`)
- **Pola**: Kartu satu soal (P-15), umpan balik instan berbasis data jawaban, dan `DotMatrix` evaluasi hasil dengan bentuk berbeda (lingkaran untuk benar, kotak untuk evaluasi).
- **Data Backend**: `GET /api/v1/quizzes`, `POST /api/v1/quizzes/[id]/attempts`.
- **Kontrak AI**: `data-ai-entity="quiz"` + `data-ai-id={quiz.id}`.

## Audit Anti-Slop
- 0 emoji di JSX UI (AS-11).
- Status: **LULUS (0 Pelanggaran)**.
