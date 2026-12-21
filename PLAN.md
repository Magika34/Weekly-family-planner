# 24/7 Weekly Family Planner (PWA)

## Project Goal
Build a super simple, zero-clutter weekly planner web app (PWA) that works identically on desktop computers and mobile phones. Designed for non-technical users.

## Core Layout & Navigation
- **Weekly Rolling View:** Display one week at a time (Monday–Sunday) with prominent "Previous Week" and "Next Week" buttons at the top so the user can easily move to the next week once a week ends.
- **Lined Paper Style:** Style each day like a clean, lined paper notebook page showing Day Name, Date, and Week Number.
- **24-Hour Timeline (`00:00`–`23:00`):** Every day lists all 24 hours in 24-hour format. Empty hours remain compact; hours with content expand cleanly.

## Per-Hour Action Drawer
Tapping any specific hour (e.g., `08:00`) opens an entry panel attached ONLY to that hour with 5 large, clearly labeled icon buttons:
1. **Add Note:** Write or edit text attached only to that hour.
2. **Add Image:** Upload any image format (`image/*`, including JPEG, PNG, WebP, HEIC) from device gallery/files. Automatically compress and convert to standard JPEG/WebP in the browser.
3. **Take Image:** Open mobile/desktop camera directly (`capture="environment"`).
4. **Add File:** Attach documents (`.pdf`, `.doc`, `.docx`, `.txt`, `.xlsx`) to that hour.
5. **Set Alarm / Reminder:** Trigger a browser notification + sound alert at that exact hour (or custom minute within that hour).

## Tech Stack & Milestones
- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS + PWA Manifest
- **Backend / Sync:** Supabase (PostgreSQL + Storage Bucket) for cross-device sync between phone and computer
- **Milestone 1:** Initialize Next.js + Tailwind project and verify local dev server (`http://localhost:3000`).
- **Milestone 2:** Build 24h lined weekly planner UI with local browser persistence (`localStorage`).
- **Milestone 3:** Build per-hour 5-button action drawer + client-side image compression/HEIC conversion.
- **Milestone 4:** Connect Supabase cloud database & file storage for real-time phone/computer sync.
- **Milestone 5:** Add 24/7 alarm/reminder notifications + PWA home screen install + deploy to Vercel.
