# Audit Anti-Slop & Kualitas: Profil, Pengaturan & Panel Asisten AI

## 1. Profil Pelajar (`/profil`, `/profile`)
- **Pola**: Kartu identitas pelajar (P-05) + preferensi belajar terintegrasi.
- **Data Backend**: `GET /api/v1/me`, `PATCH /api/v1/me/profile`, `PATCH /api/v1/me/preferences`.
- **Kontrak AI**:
  - `data-ai-entity="profile"`.
  - `data-ai-field="profile.full_name"`, `data-ai-field="profile.major"`, `data-ai-field="preferences.active_days"`, dll.

## 2. Pengaturan Sistem (`/pengaturan`, `/settings`)
- **Pola**: Daftar vertikal dengan pembagian bagian terstruktur.
- **Keamanan & Kontrol Terlindung**:
  - Semua kontrol kebijakan dan identitas sensitif bertanda `data-ai-risk="protected"`.
  - Zona bahaya bertanda `data-ai-risk="destructive" data-ai-risk="protected"` dengan konfirmasi ketik "HAPUS".
- **Kalender Feed**: Fitur tokenisasi iCal eksternal.

## 3. Panel Asisten AI (`components/assistant/*`)
- **Aksentuasi**: Menghapus nuansa ungu/indigo generik AI, dialihkan penuh ke tosca (`--tosca` #0B7A70).
- **Snapshot Isolation**: `data-ai-hide="true"`, `role="dialog"`, `aria-modal="true"`.
- **A11y**: Target sentuh min 44px, pintasan keyboard `Ctrl+/` & `Esc`, `role="log"` dan `aria-live="polite"`.
- **Audit C6**: 21/21 skenario pengujian integrasi lulus.

## Audit Anti-Slop
- 0 emoji di JSX UI (AS-11).
- 0 status apologetik (AS-21).
- Status: **LULUS (0 Pelanggaran)**.
