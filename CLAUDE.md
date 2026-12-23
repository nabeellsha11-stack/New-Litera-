# NewLitera

Read `docs/PROJECT.md` first. It says what this project is, what is decided, what is built, and
the traps to avoid. Keep it up to date when something important changes.

Short version:
- Indonesian website to read and publish short stories and poems (Cyber Literature, Hypertext,
  Interactive Fiction). Roles: reader, writer, publisher. Database: **MongoDB Atlas** (cloud) with
  Mongoose, not PostgreSQL.
- Built and working: home page, light/night mode, library at `/perpustakaan` (reads works from the API, genre filter),
  the door walk-in, readers for all three forms (`/baca/<slug>`, with page mode and an ad before reading when the
  publisher turns it on), email-and-password accounts (with forgotten password, emailed through Brevo; tested only against a stand-in) and Google sign-in (never use or print `backend/client_secret*.json`: it is a secret and not needed), the writer's dashboard and editors
  for all three forms (text with chapters and pages for Cyber Literature, and a node editor, genres, edit after a rejection), the publisher's tools (review and
  publish, works, genres, settings, page builder phase 1, inbox), the public text pages (Publikasi, Tentang, Kontak,
  Syarat, Privasi, Comfy Read, 404), recommendations with consent, cover pictures at Cloudinary (the Cloudinary keys are in the git-ignored `backend/.env`; never print or repeat the API secret), the reader's own page `/pembaca` with favorites, reading history, ratings and comments (Rekomendasi, Comfy Read and its payment stay INSIDE that page for a logged-in reader), the sorted list `/jelajah` (the library shelves show only the most read works), and Midtrans payments (sandbox keys are in `backend/.env`; the real sandbox made a payment page, but no payment was completed and the notification was tested only against a
  local stand-in; Cloudinary was tested for real). Never print or repeat the Midtrans keys.
- Decided but **not built**: page builder phase 2 (layout and wording), the
  writers' share of ad income, Google AdSense (not checked). Only cerpen and puisi: no novels.
- The look follows Kanzul's mockups (cream paper, royal green `#123524`, pen-ink line art). Rejected
  items are listed in `docs/PROJECT.md` section 5.5: do not bring them back.
- Reply to Kanzul in simple English. Never invent facts (use `TODO(kanzul)`). Say what was tested and
  what was not. Do not add Tailwind, shadcn or animation libraries, and do not commit, without asking.
- Verify motion by watching frames (`docs/tools/shots.mjs`), at 1440, 768 and 390 pixels, in night
  mode, and with reduced motion.
