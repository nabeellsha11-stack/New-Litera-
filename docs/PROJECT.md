# NewLitera: project guide

Read this file first after a context reset. It says what the project is, what has been decided,
what is built, what is not, and the traps found on the way.
Last updated: 2026-12-23. Owner: Kanzul (see section 12 for how to work with him).

Sections: 1 What it is · 2 Who it is for · 3 Product rules · 4 Status · 5 Look and feel ·
6 Pages · 7 Motion · 8 Code · 9 Content and assets · 10 Backend · 11 Verifying ·
12 Working with Kanzul · 13 Open questions · 14 Next steps · 15 Words · 16 History

---

## 1. What it is

**NewLitera** is an Indonesian website for **reading and publishing digital literature**:
short stories (*cerpen*) and poems (*puisi*). Tagline: *Read. Write. Publish.*

It has three forms of literature, each read differently:

| Form (label on the site) | What it is | How it is read |
| --- | --- | --- |
| **Cyber Literature** | Plain text stories and poems. | The text opens right under its title, on the same page. |
| **Hypertext** | Texts joined by links. Subcategories: **Hyperfiction** (stories) and **Hyperpoetry** (poems). | Own reader page; the reader clicks links to move between parts. |
| **Interactive Fiction** | Stories with choices and different endings. | Own reader page with choices. |

"Cyber Literature" here is the site's own label for plain-text works. It is not a claim about
the academic meaning of the term.

Goals: make literature easy to reach, show new digital forms, and give writers a place to publish.

## 2. Who it is for

- **Reader.** Reads every published work for free, with ads. No account is needed to read.
  An account is only for buying "Comfy Read" and for personal recommendations.
- **Writer.** Has a separate login and a dashboard to write and edit manuscripts and send them
  to the publisher. Earns a share of the ad income of their work (share not decided).
- **Publisher** (Kanzul's side). Reviews manuscripts, publishes them, and runs the site from an
  admin workspace that also controls how the site looks and moves.

The site language is **Indonesian**. The site and the docs speak to Indonesian readers; the
conversation with Kanzul is in English (see section 12).

## 3. Product rules (decided by Kanzul)

These replace the very first description (a `.txt`), which said "send manuscripts by email" and
"pay first". Do not use that old flow.

**Reading and search**
- Reading is free. Login is not needed to read.
- Search is by **title only**, across all works. No search by author.

**Writer flow**
1. The writer logs in (writer login is different from reader login) and writes in a dashboard.
2. The writer sends the manuscript to the publisher.
3. The publisher reviews it first.
4. **Rejected** → the writer pays nothing.
5. **Accepted** → text-only works publish **free**. A work that uses **premium features**
   (choices/decisions, images, hyperlinks and similar) costs **one fixed fee per work**,
   paid after acceptance. Then it is published.
- Premium feature list and the price are **not decided** (`TODO(kanzul)`).

**Payments**
- Provider: **Midtrans**, on the site itself. Start in sandbox. A business account and keys are
  needed later.

**Ads (reader side)** — Google AdSense was chosen, with a risk (below).
- No ads while someone browses or scrolls lists.
- An ad shows **only when a reader presses read**, **before the text opens**.
- No ads while reading, until the end.
- Cooldown **5 minutes** (a setting in admin): if the reader opens another work within 5 minutes
  of the last ad, no ad is shown. After 5 minutes, the next "read" shows an ad first.
- A skip button after a few seconds is an assumption, not confirmed.
- **Risk:** AdSense may not allow a custom ad gate before the text, and Google decides how often
  its full-screen ads appear. Own banners managed in admin would be easier to control. Check the
  AdSense rules before building.
- **Writers earn from ads** (Kanzul: "the manuscript is their work"). Needs per-work views and
  ad tracking, a revenue share percentage and payout rules. All undecided. AdSense has no built-in
  per-author split.

**Comfy Read**
- Paid with Midtrans. Needs a reader login. Switches **all ads off** for that account for
  **1 to 3 months** (three plans, prices undecided, set in admin).

**Login and recommendations**
- Reader login saves what the reader likes and reads, so a "recommendation" page can show
  more of it (for example a reader who often reads romance gets romance).
- Tracking only after the reader agrees (a short privacy notice; Indonesian personal data law).
- Genres are chosen by the publisher; a writer picks 1 to 3 per work. (Assumption, not confirmed.)
- Assumption: one email can have both a reader account and a writer account, with separate
  login pages.

**Admin ("publisher workspace")**
- Kanzul chose a **full page builder**: the publisher can change the whole system, colours,
  animation, and the layout of sections. This is very large. Build in phases.
- Suggestion that was made but not yet accepted: give the publisher a short list of ready-made
  motions, and lock the reader pages to quiet motion so the reading flow cannot be broken.

**Database (decided by Kanzul from the start)**
- **MongoDB in the cloud (MongoDB Atlas)**, used through **Mongoose**. Not PostgreSQL.
- Details and a suggested data model are in section 10.

**Reader pages (planned rules)**
- Normal vertical scrolling by default. An optional "page mode" (arrow keys, buttons, swipe)
  for a turning-page feeling. **No horizontal scroll hijacking in text.**
- Reader has **light mode and night mode** only (no sepia).
- Motion on reader pages must be quiet and must never move across text being read.
- Ad slots must have a fixed size so text never jumps (not needed for the pre-read gate).

**Publication page (planned)**
- Tone: short and warm. The publish call on the home page is only a short closing section.
  Example copy: "Ingin menulis sendiri? Terbitkan karyamu!"
- Rules of the old description that still hold: originality, category fit, no hate or illegal
  content, basic spelling quality, the author keeps the copyright, the publisher may edit
  language but respects the author's meaning, and a review does not guarantee publishing.

## 4. Status

Built means "exists in code and was checked in headless Chrome". Nothing was tested on a real phone.

| Area | State |
| --- | --- |
| Home page (hero, library door, About with magic book, writers' invitation, footer) | **Built** |
| Light and night mode | **Built** |
| Library page `/perpustakaan` (bookcases, search, reading card) | **Built (v1, sample data)** |
| Door-to-library walk-in transition | **Built** |
| Tiny router (history based) | **Built** |
| Reader page `/baca/<slug>` for Cyber Literature (poems, stories) | **Built (v1)**: vertical scroll, text size A−/A+, night mode, progress line |
| Readers for Hypertext (hyperfiction, hyperpoetry) and Interactive Fiction | **Built (v1)**: one node at a time, back, restart, followed links marked, endings found are counted. 5 sample works have nodes; the other 5 show a note and their opening lines |
| Optional page mode (Cyber Literature) | **Built (v1)**: "Halaman" button, pages cut to the window, buttons and arrow keys. Since 2026-12-23 each chapter and each page of the writer starts a new screen page (`break-before: column` on `.reader__chapter` and `.reader__pagebreak`) |
| Chapters and pages (Cyber Literature only, 2026-12-23, Kanzul's request) | **Built, tested in Chrome only.** Stored inside the one text like pictures: a line `{{bab:<title>}}` starts a chapter, a line `{{halaman}}` starts a page (`frontend/src/lib/chapters.ts`; `splitBlocks` in `lib/inlineImages.ts` reads them too). A text without these lines is one page, stored exactly as before, so old works and the backend need no change. **Writer** (`components/writer/ChapterPages.tsx`, used for the Cyber text in Indonesian and in English): each page is its own writing page with pictures; "+ Tambah halaman", "+ Tambah bab", "✂ Potong halaman di kursor" (cut at the caret), "Gabung ke halaman/bab sebelumnya" (joining never deletes words), a chapter title (may be empty: shown as "Bab 2"). **Reader** (`components/reader/ChapteredText.tsx`): a text with chapters or pages is read one page at a time (scroll mode) with ← / → buttons, "Halaman 2 dari 4", a "Daftar isi" (table of contents, only with 2+ chapters), the chapter name as a small running head on later pages, the page remembered on the device (`localStorage` `reader-page:<slug>`), the end link only on the last page. The publisher's review page shows chapter titles and page breaks (`TextBlocks`). Tested with a fake work answered inside the browser tab (not a published work), at 1440 and 390 px, night mode. Not tested: Firefox/Safari, a real phone, the publisher's work editor with a real work (since 2026-12-24 it uses `ChapterPages` too, so it no longer shows the raw `{{bab:...}}` lines), the reading progress line (it follows the scroll of the current page only). This replaces the old answer "no chapters are needed" (section 13, item 14) |
| The ad shown before the text opens | **Built (v1, 2026-11-11)**: the publisher's own text ad (`AdGate`), off until turned on in `/penerbit/pengaturan`; Google AdSense is NOT used (its rules are unchecked) |
| Reader and writer accounts (email and password) | **Built (v1)**: sign up, log in, log out, separate reader and writer pages `/masuk` and `/masuk-penulis`, header shows the name |
| Sign in with Google | **Built (v1, 2026-11-12)** on `/masuk` and `/masuk-penulis` (not for the publisher). Tested with a local stand-in for Google's keys; **a real Google sign-in was not done by me** (it needs a real Google account in a browser at an authorised address) |
| Reader's own page `/pembaca` | **Built (v1, 2026-11-13)**: a different look from the home page (dark green side menu). Readers land here after login. Pages: home, all works, favorites, reading history, ratings and comments |
| List of all works with sorting `/jelajah` (and `/pembaca/semua`) | **Built**: sort by highest rated, most read, newest, A to Z; search; filter by form and genre |
| Library shelves | **Changed**: the shelves hold only the **most read** works that fit (13 per shelf); the rest are in the list. One library only |
| Cover pictures (free for writers) | **Built and tested with the real Cloudinary** (again on 2026-12-23 on localhost; since then the cover can be picked before the first save: the draft is saved by itself first, `ensureSaved` in `Editor.tsx`): stored at Cloudinary, size limit set by the publisher, shrunk in the browser first |
| Pictures inside the text (all three forms) | **Built (2026-11-29), tested only against a local stand-in for Cloudinary and a throw-away database, not with the real Cloudinary**: **Changed 2026-11-29 to one writing page (like Word):** the text and its pictures are one editable page (`TextWithImages.tsx`, a plain `contenteditable`, no library), not separate boxes. The writer clicks where the picture should go and presses "Tambah gambar"; it appears there, even in the middle of a sentence. Every text (the Cyber Literature text, each part of a Hypertext or Interactive Fiction story, the English text) is such a page. A picture has a description field, ↑ ↓ buttons (move by paragraph, the words are never changed), **"⌖ Pindah ke kursor" (moves it to the last caret spot in the text; 2026-12-23) and drag with the mouse (press the picture, drag, let go: a green line shows where it lands; Escape cancels; pointer events, not HTML drag and drop, which the contenteditable page handled badly; not with a finger, so a finger still scrolls on a phone) — tested with a real mouse drag in Chrome, a picture only moves inside its own text (not from one part to another)**, and "Hapus gambar" (deletes it for good). Backspace right under a picture (or Delete right above it) only takes it out of the text, and Ctrl+Z / Ctrl+Y have their own undo history for the page (the browser's own undo is not used). Paste is plain text only, except that **a picture on the clipboard (a screenshot, "copy image") is added at the caret by Ctrl+V** (if the clipboard also holds words, the words win), and **a picture file dropped on the page goes where it is dropped** (`onPaste`, `onDrop`, `addPicture` in `TextWithImages.tsx`; the same upload, size limit and 12-picture limit as the button; a GIF or other type shows the error "Pilih gambar JPG, PNG, atau WebP."). The page is read back into the stored text after every change (`linesOf`) and drawn again from it when the text changes from outside (`buildPage`); the pictures are React components drawn into figure blocks with portals. Up to 12 pictures per manuscript in all, same size limit as the cover. **Tested in Chrome only** (typing, Enter, adding a picture mid-line, Backspace, Ctrl+Z, move, description, link from selected words, picture in a part, phone width); not tested in Firefox or Safari, with a phone keyboard, or with an IME (Chinese, Japanese). The old block helpers (`toChunks`, `insertImageAt`, ...) were removed. In the stored text a picture is a line `{{gambar:<id>}}` of its own; the description is shown under it. Stored in `images` of the manuscript and the work; readers, page mode and the publisher's review show them. Pictures the text does not point to are dropped when the manuscript is sent. **Not counted as premium** (`TODO(kanzul)`, see `backend/lib/premium.ts`). **Publisher's work editor (2026-12-24):** `/penerbit/karya/<slug>` now uses the same writing page (`ChapterPages` for Cyber Literature, `NodeEditor` with pictures for the other forms), so the publisher adds a picture where the caret is, moves it, describes it and deletes it, like the writer. New routes `POST /api/catalog/<slug>/images` and `DELETE /api/catalog/<slug>/images/<id>` (same checks as the writer's: size limit, real type, 12 pictures); `PUT /api/catalog/<slug>` also stores the descriptions and drops pictures no text points to. A published work shares its stored pictures with the writer's manuscript, so a picture is deleted at Cloudinary only when no manuscript still uses it (`forgetImage` in `routes/catalog.ts`). Deleting a picture takes its line out of every text of the work at once (also the English one); a new picture is seen by readers after "Simpan perubahan". Tested only with a stand-in API in Chrome (add at the caret, move to the caret mid-sentence, description, save, delete); the backend routes were type-checked, not run against a database or Cloudinary |
| Ready list of genres | **Built (2026-11-29), tested against a throw-away database**: 28 default genres (`backend/lib/defaultGenres.ts`, `TODO(kanzul)`: names not checked by you). The publisher adds them with "Tambahkan genre bawaan" on `/penerbit/genre`, or `npm run seed-genres` in `backend/` (also part of `npm run setup`). It only adds missing ones; it never renames or deletes. **Nothing was added to the real database yet.** Once the list exists, a manuscript needs at least one genre to be sent |
| Rating (1 to 5 stars), comments, favorites | **Built**: under every text; favorites and the reading history need no consent; a rating or comment needs a reader account |
| Site language, Indonesian or English (2026-11-29, **step 4 of 4: every page of the site is now translated, and since 2026-11-29 so are the server's own messages (151 texts in `backend/messages/`, with the `lang` cookie, see section 8.8); only the works themselves are not (they have the optional English version)**) | **Step 4 added: the reader's own pages `/pembaca...` (`components/me/*`, `MeShell`, `WorkList`, `WorkCard`), `/jelajah`, Comfy Read and its checkout, the payment result pages, Recommendations, About, Contact, Publish, Terms, Privacy and the 404 page. `FORM_LABEL`, `KIND_LABEL`, `STATUS_LABEL` and `SHOWN_LABEL` (in `data/works.ts` and `lib/submissions.ts`) are no longer used: the pages use the `form.*`, `kind.*` and `status.*` keys. TODO(kanzul): delete them if you agree. The English texts of Terms and Privacy are translations of an unreviewed draft. The Publish and Terms pages still say online payment is "not active yet" although Midtrans is built (the Indonesian text says the same; TODO(kanzul): update both).** Step 3 added: all the publisher's pages (incoming manuscripts, review, works, work editor, genres, settings, appearance, messages), the writer's editor (`Editor`, `NodeEditor`, `TextWithImages`, `CoverField`, `GenrePicker`), the payment page `PayPremium`, and the story checks in `lib/nodes.ts` and picture errors in `lib/images.ts` (they use `tr()`).** **Built for: the shared header and footer, home page, library (`/perpustakaan`), log in / sign up, forgotten and new password, the reader page `/baca/...` (with Engagement, Pager, AdGate, NodeReader, the back link), and the writer's shell and dashboard `/penulis` (also the shared `Paging` and `Stars`). Dates follow the language (`locale()` in `i18n`, used by `formatDate`), so the dates on the pages not yet translated also change.** No library: `src/i18n/` has `id.ts` and `en.ts` (same keys; the type checker finds a missing one), `useT()` for components and `tr()` for helpers. The ID / EN buttons (`LangToggle`) sit in the top bars; the choice is kept in `localStorage` (`lang`) and sets `<html lang>`. Default is Indonesian. **Not translated:** a work's own title and text (the writer's English version covers that); the messages of Mongoose or Node itself if they ever reach a visitor (none seen); and these older notes: `/jelajah`, the public text pages, the publisher's pages, and **messages that the server sends** (for example "Email atau kata sandi salah."). Works (title, text) are not translated. Next: a writer can add an English version of a manuscript (decided by Kanzul, not built) |
| English version of a work (2026-11-29) | **Built.** The writer can add an English version in the editor (tabs "Bahasa Indonesia" / "Bahasa Inggris", `EnglishFields.tsx`). It is optional. Cyber Literature: title, excerpt, text. Hypertext and Interactive Fiction: the words of each part (found by the part's id), the English label of each choice (same order) and the name of each ending; the structure (which part leads to which) and the pictures and cover are the Indonesian ones. Stored as `en` on `Submission` and on `Work` (`englishSchema` in `models/Work.ts`), copied when the publisher publishes. Rules (`backend/lib/english.ts`, mirrored live in `frontend/src/lib/english.ts`): if the writer starts it, it must be complete before sending (title, excerpt, text, every part, every choice label, every ending name, links that point to real parts and at least one link where the Indonesian part has links), or be cleared. The reader shows it when English is chosen (`titleOf`, `excerptOf`, `localizeText`), falling back to Indonesian for anything missing; the library search finds both titles; lists only carry `en.title` and `en.excerpt`. The publisher sees it on the review page. **Limits:** the publisher's work editor (`/penerbit/karya/<slug>`) edits only the Indonesian text, so an Indonesian edit can drift from the English one, and renaming a part in the editor loses that part's English text (the parts are matched by id); picture descriptions (`alt`) have no English; the writer's own lists and the publisher's lists show the Indonesian title. Tested with the API (half-written English refused, complete accepted, bad link, no link, missing ending name, unknown part dropped, publish, shelf list, search by English title) and in the browser (Cyber Literature and Hypertext read in both languages, switching language in the middle of a story, the editor's English tab: typing, live check, saving). Not tested: Interactive Fiction in the browser, pictures inside an English text, a real phone. |
| Email notifications about manuscripts (2026-11-29) | **Built, tested only against a local stand-in for Brevo (the stand-in recorded the emails; no real email was sent).** `backend/lib/notify.ts`: **the writer** gets an email when the publisher **accepts** (says if the premium fee is due, with a link to pay) or **rejects** (with the publisher's note) a manuscript, and when it is **published** (link to read it); **every publisher account** gets an email when a writer **sends** a manuscript (link to review it). Not sent: "in review", payments, reader accounts, contact messages (decided with Kanzul: only these three). Each person has a switch "Terima notifikasi lewat email" (`EmailSwitch.tsx`, on the writer's page `/penulis` and the publisher's page `/penerbit`; `User.notifyEmail`, on unless turned off; `PUT /api/auth/notifications`). The language of an email is the language its reader last used on the site (`User.lang`, saved at log-in and by `GET /api/auth/me` from the `lang` cookie; Indonesian when unknown). Texts are the `mail.*` keys in `backend/messages/`. A failed email never breaks the action (`sendMail` never throws). **Without `BREVO_API_KEY` and `SENDER_EMAIL` in `backend/.env` nothing is sent: in development the email is printed in the server terminal** (see `lib/mail.ts`); `APP_URL` makes the links. TODO(kanzul): put the Brevo key and a verified sender in `backend/.env`, and set `APP_URL` to the real address, before the site opens. Gotcha: a Mongoose query run with `void` does nothing; add `.exec()` |
| Accounts, searching and paging (2026-11-29) | **Built, NOT fully tested on screen.** **Tested with the API (all passed):** `backend/routes/users.ts` (publisher only): list with search (name or email), filter by kind, pages, counts per kind, last log-in (only logins still valid, 30 days) and manuscript count; create; edit (name, email, kind, new password, which ends that account's logins); delete (removes logins, reset links, favourites, ratings (averages worked out again), comments, and a writer's unpublished manuscripts with their pictures; published works and payment records stay). The server refuses deleting yourself, changing your own kind, and removing or changing the last publisher (that last guard was not tested: the real publisher accounts exist). The lists of manuscripts now come from the server one page at a time with a title search: `GET /api/submissions` (writer) and `GET /api/review?group=` (publisher, with `counts` per group; a manuscript with the fee paid now counts in "accepted", before it showed in no tab); `GET /api/genres/usage` has search and pages too (`backend/lib/paging.ts`, `frontend/src/hooks/usePagedList.ts`). **Seen on screen:** the accounts page `/penerbit/akun` (menu "Akun"/"Accounts") loads with the tabs, counts and search box. **Not yet tried on screen:** typing in the search, the page buttons, adding, editing and deleting an account, the writer's and publisher's manuscript lists with paging and search, the genre page with search and paging, and the search box in the genre picker (it shows from 8 genres on, at most 30 chips at once). TODO(kanzul): the library and `/jelajah` genre filters are still drop-down lists of every genre; with thousands of genres they need a search too. Gotcha: after a script rewrites a file, Vite may keep an empty copy and the page goes blank: `touch` the file |
| Writer dashboard `/penulis` and manuscript editor for all three forms | **Built (v1)**: list with status, write, save draft, send to publisher, delete draft. Cyber Literature is one text; Hypertext and Interactive Fiction use the node editor. **The writer can change the author name** (2026-11-29, "Nama penulis · Ubah nama" on `/penulis`, `PUT /api/auth/me`, 2 to 60 letters): it also renames the works the writer already published (found through `Submission.workSlug`), so a name the publisher set by hand on such a work is replaced. Tested with curl and in headless Chrome; the test data was deleted |
| Publisher account, review (accept / reject with a note) and publishing a manuscript as a work in the library | **Built (v1)**: `/masuk-penerbit`, `/penerbit`, `/penerbit/naskah/<id>` |
| Publisher: manage works (edit, take down, put back) | **Built (v1)**: `/penerbit/karya`, `/penerbit/karya/<slug>` |
| Genres | **Built (v1)**: list edited at `/penerbit/genre`; writers pick up to 3; library filter. **A writer can add a genre while writing (2026-11-29):** "Tidak ada yang cocok? Tambahkan genre sendiri" under the chips in the editor (`GenrePicker.tsx`, `POST /api/genres/propose`, also open to the publisher). The new genre is in the shared list for everyone at once and is picked for the writer (if fewer than 3 are picked). Rules: 2 to 30 characters; letters, numbers, spaces and `- ' & /` only; a name that already exists (any capitals, or the same slug) is not added again, the existing one is picked; at most 10 new genres an hour for each person (in memory, starts again when the server restarts). `Genre.source` (`writer` or `publisher`) and `addedBy` say who added it; the publisher's genre page shows "added by a writer" and can rename or delete it like any genre (deleting takes it off every work). There is no approval step (decided by Kanzul: the writer picks at once). The genres of a manuscript are now shown in the writer's list (`/penulis`), the publisher's list (`/penerbit`) and the review page. The limit of 3 per work was not changed. **Letters (Kanzul's rule, 2026-11-29): a genre name is always SAVED in lowercase** (whoever adds it, a writer or the publisher, and also when the publisher renames it: `lowercase: true` in `models/Genre.ts`, `.toLowerCase()` in `routes/genres.ts` and `lib/defaultGenres.ts`), **and always SHOWN in capitals** (`showGenre()` / `genreName()` in `frontend/src/hooks/useGenres.ts`: the picker, the static labels, the lists, the review page, the library filter, the publisher's genre page). So a new place that shows a genre name must call `showGenre` or `genreName`. Names saved before the rule were converted with `npm run lowercase-genres` (safe to run again). `scripts/cleanTestData.ts` finds test genres with `/^uji/i`. **A manuscript that can no longer be changed (sent, accepted, published) shows only the genres it uses**, as plain labels, not the whole list as faded checkboxes (`GenrePicker.tsx`, `disabled`); the hidden checkbox of a chip that cannot be picked, and the hidden file buttons of the cover and the pictures, are kept invisible by `.writer .genres__chip input:disabled` and `.writer .coverfield__file:disabled` in `writer.css` (the general rule for disabled boxes used to show them as small squares). Tested with the API (add, same name in other capitals, bad characters, limit, reader refused) and on screen (add with Enter, picked, saved, shown in the lists). Possible next: a profanity check, or approval by the publisher for genres from writers |
| Publisher settings (premium fee, Comfy Read prices, ad and its cooldown, NewLitera's Instagram and X addresses) | **Built (v1)**: `/penerbit/pengaturan`. The Instagram and X addresses (2026-12-24, `social` in `models/Settings.ts`, public in `/api/settings/public`) must be `https://(www.)instagram.com/<name>` and `https://x.com/<name>` (or twitter.com); the footer shows an icon only when its address is set. Set on 2026-12-24 at Kanzul's request: `https://www.instagram.com/the_new_litera` (changed the same day from `thenewlitera`) and `https://x.com/NewLitera` (the X address came from Kanzul's share.google link) |
| Page builder | **Phase 1 built**: `/penerbit/halaman` (accent colours with a contrast check, motion level, home sections). Layout and wording are NOT editable yet |
| Midtrans payments (premium fee, Comfy Read) | **Built; sandbox keys are in `backend/.env`; the real sandbox accepted a payment page, but nobody has paid one yet**: `/penulis/naskah/<id>/bayar`, `/comfy-read/bayar`, `/pembayaran/hasil` |
| Ads and the 5-minute rule | **Built (v1)**: once before a work opens, cooldown in settings (default 5 min), none for Comfy Read |
| Recommendations, consent notice | **Built (v1)**: `/rekomendasi`, like button in the reader; nothing is remembered without a yes |
| Header search icon | Links to the library, where the title search lives |
| Publikasi, Tentang, Kontak, Syarat, Privasi, Comfy Read pages and a 404 page | **Built (v1, 2026-11-11)**: see "Public text pages" below. Comfy Read shows the plan only (buying is off); Syarat and Privasi are first drafts, not checked by a lawyer |
| Forgotten password | **Built**: `/lupa-sandi`, `/atur-ulang-sandi?token=...`. The email goes out through Brevo (tested only against a local stand-in; no real email sent by me yet) |
| Contact form and the publisher's inbox | **Built (v1)**: `/kontak` saves a message; the publisher reads it at `/penerbit/pesan` |
| One-command database setup | **Built**: `npm run setup` in `backend/` (collections, indexes, sample works) |
| Backend | Connected to MongoDB Atlas; `Work` model, seed script, `GET /api/works`; the library page reads it (see section 10) |

## 5. Look and feel

### 5.1 Where it comes from

- The first concept (a "catalogue card" idea from the design skill) was **rejected**.
- Kanzul then gave **two mockup images** (Home, and "Perpustakaan Digital" with cards). They
  decide the look: warm cream paper, near-black royal green, serif type, thin rules, small
  tracked capitals, a torn-paper photo collage, and **botanical line art in pen ink**.
- Kanzul said the first bright green was "terrible"; it must be darker, "more black, or dark
  royal green".
- The mockups **override the design skill's house rules** (no eyebrows, no hairlines, no
  shadows, no gradients). Run the inspector with `--allow` for those (section 11).
- Later requests changed the library page: it must look like a **real library**, not a normal
  web layout.

### 5.2 Tokens (`frontend/src/index.css`)

Light: `--bg #eeeade`, `--surface #e8e3d4`, `--paper #f5f1e6`, `--ink #15251b`,
`--muted #5b6256`, `--rule #cdc7b6`, `--green #123524` (hover `#0a2318`), `--on-green #f5f1e6`,
`--gold #b98a2b`.
Night (`:root[data-theme='dark']`): `--bg #121a15`, `--surface #18211b`, `--paper #1b251e`,
`--ink #ece7d8`, `--muted #a9ae9f`, `--rule #34403a`, `--green #e6e0cf` (buttons turn cream),
`--gold #e3c06a`.
The theme is set before first paint by an inline script in `index.html` (saved choice in
`localStorage` key `theme`, else the system setting). A faint paper grain (`body::before`) covers
the page.

### 5.3 Type

- **Cormorant Garamond**: display (headings, quotes, plates).
- **EB Garamond**: body text.
- **La Belle Aurore**: old handwriting inside the magic book (`--font-hand`).
- **Allura**: the hero headline (Kanzul asked for it by a sample picture, 2026-11-18). Set at
  108 px with `letter-spacing: 1px` and `word-spacing: 14px`.
- Replaced headline fonts, in order: **Great Vibes** ("like a wedding invitation"),
  **Cedarville Cursive** (changed again by request), **Playwrite ID** (replaced by Allura by
  request). Other candidates compared: La Belle Aurore, Homemade Apple, Caveat, Nothing You Could
  Do, Reenie Beanie.
- Fonts load from Google Fonts in `index.html`.

### 5.4 Line art and paper

- Plants are **drawn in code** (`src/art/`): leaves, five-petal flowers, curved stems, as SVG path
  data from a seeded random generator. Variants: `hanging`, `spray`, `sprig`, `edge`.
  The ink look (wobble and grain) comes from SVG filters `#ink` and `#ink-text` defined once in
  `InkFilter` (rendered in `App.tsx`). The same component defines `#rust` and `#leather` for the
  book cover.
- The generated plants are simpler than the hand-drawn art in Kanzul's mockup. If he supplies real
  line-art SVGs, only `Botanical.tsx` needs to change.
- The hero image `src/assets/photos/web/books-hero.png` is **Kanzul's own file** (512×600,
  transparent). It has an English note baked in ("Every story deserves a place."). He supplies hero
  assets himself: do not replace it with found pictures.

### 5.4b The logo (2026-11-13)

The mark was a plain letter N in the display font. Now it is an **N made of real twigs** (`components/Logo.tsx`, `LogoMark`). Each stroke is a filled
shape, not a line: it is thick at the base, thins toward the tip, sways a little, has knots (small swellings), and the ends are pointed or forked like
a twig, never flat. The shapes come from a generator, `docs/tools/make_logo.py` (a swept curve with a width rule, fixed random seed 7; `--svg` prints a
test picture, the default prints the paths). To change the look, edit the control points in the script, run it, and paste the paths into `TWIGS_FULL` in `Logo.tsx`
(and copy the same paths into `public/favicon.svg`).
There is **one drawing on every page and every size** (Kanzul asked for it, and to remove the gold leaf): the three twigs (two stems and a diagonal), small
roots at the feet, shoots with buds and forked tips, and six small leaves. It is drawn in the text colour (`currentColor`), so it follows light and night
mode (on the library's dark wood it is the cream/gold of that header). The browser tab icon (`public/favicon.svg`) is the same full drawing, cropped close (dark green on a light tab, cream on a dark tab; it replaced Vite's purple bolt). At 16 px the twigs are small, but the N still reads. It is a copy of the paths in `Logo.tsx`: if the logo changes, copy them again. CSS: `.logomark` in `App.css`; the size is a width (`.wordmark__n` 3.4rem, 3rem on phones; library header and reader side menu 3rem). Used in the header, the footer, the login pages, the
writer's and publisher's bar, the library header and the reader's side menu. Leaves have no `id`s or `<defs>`, so several marks on one page do not clash. Checked in screenshots: header, library header, login page in night mode, and phone width. Not checked on a real phone or in a real browser tab strip.
Standalone files of the logo: `public/logo.svg` (green `#123524`, for light backgrounds) and `public/logo-cream.svg` (cream `#e6e0cf`, for dark ones), made from the same paths. `public/icons.svg` (Vite's unused sprite) was deleted with Kanzul's OK.

**Work taken down (2026-11-12):** a manuscript stays `published` in its own record, but the publisher can take the work down in the
catalog. The writer's lists and pages and the publisher's review screens must not say "Terbit" then. `backend/lib/workStatus.ts`
(`withWorkStatus`) adds `workStatus` (the work's own status) to published manuscripts in `GET /api/submissions`, `/api/submissions/:id`,
`/api/review` and `/api/review/:id`; it is read live, never copied. The frontend (`shownStatus` and `SHOWN_LABEL` in `lib/submissions.ts`)
shows "Diturunkan" (the grey chip), hides the "Baca di perpustakaan" link and says the publisher took it down.

### 5.5 Rejected or removed (do not bring back without asking)

- The "catalogue card" concept and the bright green.
- The magic light beams from the book to the word "NewLitera". (A soft steady glow and sparkles on
  the word stay.)
- Scroll-driven writing, looped writing, and the zoom/pinned scroll in the About section.
- Flowers on the book's left page (now handwriting).
- The fruit painting (Pissarro) in the About section.
- The old three-drawer reading demo, the Comfy Read section and the opening-window book page on
  the home page.

## 6. Pages

Routes: `/` (home), `/publikasi`, `/tentang`, `/kontak`, `/syarat`, `/privasi`, `/comfy-read`, `/lupa-sandi`, `/atur-ulang-sandi`, `/penerbit/pesan` (the inbox), `/penerbit/karya` and `/penerbit/karya/<slug>`, `/penerbit/genre`, `/penerbit/pengaturan`, `/penerbit/halaman`, `/penulis/naskah/<id>/bayar`, `/comfy-read/bayar`, `/pembayaran/hasil`, `/rekomendasi`, `/jelajah`, `/pembaca` (and `/pembaca/semua`, `/pembaca/favorit`, `/pembaca/riwayat`, `/pembaca/aktivitas`, `/pembaca/rekomendasi`, `/pembaca/comfy-read`, `/pembaca/comfy-read/bayar`, `/pembaca/pembayaran/hasil`), `/perpustakaan` (library), `/baca/<slug>` (reader), `/masuk` (reader login), `/masuk-penulis` (writer login), `/penulis` (writer's list), `/penulis/naskah/baru` and `/penulis/naskah/<id>` (the editor), `/masuk-penerbit` (publisher login), `/penerbit` (manuscripts that were sent) and `/penerbit/naskah/<id>` (review one). The publisher login is not linked from the public site on purpose. Anything starting with `/perpustakaan` is the
library. A path like `/baca/<slug>` shows the reader. Any other path shows the 404 page (`NotFoundPage`).

**Reader (`ReaderPage.tsx`, `reader.css`):** a top bar (back to the library, text size A− / A+ in six steps, 85% to 175%, saved in
`localStorage` as `reader-size`; the page announces the size and A+/A− grey out at the ends; night mode toggle) with a **twig progress
bar** on its lower edge (2026-11-13; it first was a leaf vine, then Kanzul asked for wood, no leaves): a wooden twig that grows to the right
as the reader goes on. `lib/twig.ts` makes it from the work's address, so every work has its own twig and the same work always has the same one:
a stem that bends a little and gets thinner towards the tip, and 18 to 26 small pieces at uneven distances (side shoots with forks and buds, buds,
knots, thorns, nodes, tendrils; no leaves; at most two in a row on the same side; pieces above the stem are smaller so they stay off the bar's
buttons). `components/reader/Twig.tsx` draws it. The stem is shown up to the CSS variable `--read` (0 to 1, set by `ReaderPage` when scrolling or
by `Pager` in page mode), each piece appears once the reader has passed it, and a gold bud sits at the tip, so scrolling does not re-render the
page. Colours: `--wood` (dark wood on paper, pale wood at night). On a screen up to 520px wide every other piece is hidden. The old line-art sprig
under the text was removed; the end of a text is only the way back. The text size applies to everything that is read:
the text, the choices, the note and the opening lines of a work with no full text, the endings, and the comments (before 2026-11-13 the
note and the opening lines kept a fixed size, so the buttons seemed to do nothing on such a work). Poems keep their line breaks (a blank
line starts a new stanza); stories have first-line indents and a large first letter. States:
loading, not found (404), server off (with a reload button). Cyber Literature only for now: the other
forms are read with `NodeReader` (below). Verified in headless Chrome at 1440 and 390 px, light and
night, with reduced motion, and with the backend off; the click path library, card, reader, back works.

**Page mode (`Pager.tsx`):** the "Halaman" button in the reader bar (Cyber Literature only; saved as
`reader-mode` in `localStorage`; scrolling is the default) lays the title and text out in CSS columns, one page
wide and as tall as the window (`100svh - 11rem`, at least 18rem), and shows one column at a time. Pages change
with "Sebelumnya" / "Berikutnya" and the left and right arrow keys, with a 250 ms fade (none with reduced
motion). It does **not** take over scrolling or swiping (rule: no horizontal scroll hijack). The text is cut
again when the window, the text size or the fonts change. All text stays in the document for screen readers and
find-in-page; tabbing to a link on another page turns to that page. The progress line follows the page. On
screens up to 520px the bar's back link shows only the arrow. Verified: 3 pages at 390x640, 4 at the largest
size, keys and buttons, no horizontal scroll, switching back, the bar fitting at 390, 360 and 320 px. Not
verified: a real Tab key press (the headless browser has no window focus; the handler was checked with a
simulated event), real touch devices.

**Node format (Hypertext and Interactive Fiction)**, stored in `Work.nodes` and typed in `lib/nodes.ts`:
`{ id, text, choices?: [{ label, to }], ending? }`. The first node is the start. In `text`, a link is written
`[[what the reader sees|id of the next node]]` (Hypertext); `choices` are buttons below the text
(Interactive Fiction); `ending` names an ending and ends the story. The reader shows one node, has
"Kembali" and "Baca dari awal", marks links already followed, and (Interactive Fiction) counts endings found
("Akhir ditemukan: 1 dari 4", saved on the device as `endings:<slug>`). A new node fades in (off with reduced
motion). `npm run seed` refuses a node that points to a missing id. A work with no nodes shows a note.
The older home-page demos (`data/stories.ts`, `ChoiceSample.tsx`, `HyperSample.tsx`) were deleted on
2026-11-09, with Kanzul's yes.

**Public text pages (built 2026-11-11):** `components/site/` with the frame `SitePage.tsx` (header, one text column,
footer; styles in `site.css`; the class is `textpage`, because `.page` already belongs to the magic book on the
home page). `PublikasiPage` (steps, the three forms, fees, rules; the rules come from section 3), `TentangPage`,
`KontakPage` (a form; the messages are stored in the `messages` collection), `LegalPages` (`SyaratPage`,
`PrivasiPage`: first drafts, marked as such on the page), `ComfyReadPage` (three plan cards, prices "segera
diumumkan", the buttons are off), `NotFoundPage`. The header and footer links are now real routes (they were `#`
placeholders), so the menu no longer scrolls the home page; the home sections still exist.
No fact was invented: the price, the premium feature list, the contact email, the social links and who is behind
NewLitera are `TODO(kanzul)` and shown as "akan diumumkan" or left out.
**Forgotten password:** `POST /api/auth/forgot` always answers the same sentence, whether the email exists or not;
if it does, a one-time token (32 random bytes, only its SHA-256 hash is stored in `passwordresets`, valid 60
minutes, removed by MongoDB's TTL) is put in a link `APP_URL/atur-ulang-sandi?token=...` and emailed by `lib/mail.ts` through **Brevo**'s
transactional API (`POST /v3/smtp/email`, header `api-key`; plain text and a small HTML version with a button). Env in `backend/.env`:
`BREVO_API_KEY` (secret), `SENDER_EMAIL` (must be a sender verified in Brevo), `SENDER_NAME` (default "NewLitera"); `BREVO_API_URL` only for
tests. `sendMail` never throws and is not awaited by the route, so the answer is the same (and as fast) for any email, and a Brevo error
(for example an unverified sender) only shows in the server log. Without the key or the sender, development prints the mail in the terminal;
with `NODE_ENV=production` nothing is printed and a warning is logged. Tested by `docs/tools/mail_test.mjs` (14 checks, against a stand-in
for Brevo on port 5995: the request Brevo expects, one-time token, same answer for an unknown email, Brevo refusing). On the live site set
`APP_URL` to the real address, or the link in the email points to localhost. `POST /api/auth/reset` uses the token once (found and deleted in one step), sets the new password, and
ends every login of that account. Limits: 5 requests an hour per visitor (in memory).
**Contact:** `POST /api/contact` (no login; name, email, topic, text 10 to 2000 letters; 5 an hour per visitor, in
memory); the publisher lists, marks read and deletes at `/api/contact` (`/penerbit/pesan` in the site).
Tested with curl and headless Chrome (1440 and 390 px, light and night; test data deleted afterwards).

**Money, genres, ads, recommendations and the publisher's tools (built 2026-11-11).**
- *Settings* (`models/Settings.ts`, ONE document, `routes/settings.ts`): `premiumFee`, `comfyPlans` (1, 2, 3 months),
  `ads`, `theme`. A price that is empty (null) means "not decided". `GET /api/settings/public` is read by every page
  (`hooks/useSettings.ts`); the publisher reads and changes everything at `/api/settings`. The server checks every
  value (money 0 to 100,000,000 whole rupiah; ad link must be http(s); colours must be `#rrggbb` AND readable:
  contrast at least 4.5 with the text on them, 3 for the gold).
- *Genres* (`models/Genre.ts`, `routes/genres.ts`, `components/GenrePicker.tsx`): works and manuscripts keep the slug, so a
  rename changes everywhere; deleting a genre takes it off every work and manuscript. A writer picks 0 to 3; once a
  genre list exists, SENDING a manuscript needs at least one. Publishing copies the genres to the work. The library
  has a genre drop-down in the card catalogue that dims the other books. No genre list is invented: the publisher makes it.
- *Catalog* (`routes/catalog.ts`): the publisher edits a published work (title, author name, excerpt, genres, text or
  parts; form, kind and address stay), takes it down (`status: unpublished`, hidden from readers and the library) and puts
  it back. Editing the work does not change the writer's manuscript.
- *Payments* (`lib/midtrans.ts`, `routes/payments.ts`, `models/Order.ts`): **Midtrans Snap by plain HTTP, no package.**
  Premium fee: a writer pays for an ACCEPTED manuscript with premium features (Hypertext and Interactive Fiction;
  Cyber Literature is free; `lib/premium.ts`) when a fee above 0 is set; paying moves it `accepted` -> `paid`, and the
  publisher can only publish it after that (409 before). With no fee set, nothing is charged and it publishes as before.
  Comfy Read: a reader account buys a plan; `User.comfyUntil` is extended by 30 days a month, counted from the end of
  the plan the reader still has. An order becomes `paid` ONLY by Midtrans' signed notification (`POST
  /api/payments/notification`, SHA-512 signature + the amount must match) or by this server asking Midtrans' status
  API (`GET /api/payments/orders/<id>`); the page the payer returns to is never trusted. Handing over the purchase is
  separate (`Order.delivered`) and retried if it fails, and happens once however many times Midtrans repeats itself.
  Needs in `backend/.env`: `MIDTRANS_SERVER_KEY` (sandbox key first), `APP_URL`; optional `MIDTRANS_IS_PRODUCTION=true`.
  Without the key, paying answers "belum diatur" (503). In Midtrans' dashboard set the "Payment Notification URL" to
  `<server>/api/payments/notification`.
  Kanzul's sandbox keys (`SB-Mid-...`, `MIDTRANS_IS_PRODUCTION=false`) are in `backend/.env` (also `MIDTRANS_MERCHANT_ID` and
  `MIDTRANS_CLIENT_KEY`; the code does not need those two: it sends the payer to Midtrans' own page (`redirect_url`), so no Snap script runs
  on our pages). **Checked against the real sandbox (2026-11-12):** Snap made a payment page; a test-card payment was made; the order became
  `paid` and the reader's Comfy Read plan was set (3 months). Two things learned:
  1. **Midtrans signs notifications with the dashboard's "Signature Secret Key", not the server key** (a real notification did not match the
     server key, client key or merchant id). Put it in `backend/.env` as `MIDTRANS_SIGNATURE_KEY` (`lib/midtrans.ts` uses it, and falls back to
     the server key). The formula `SHA-512(order_id + status_code + gross_amount + key)` is unchanged.
  2. **The status API (`GET /v2/<order>/status`) answered 403 "Access denied" for this server key** (a wrong key gives 401, so the key is
     known). Cause not found (maybe a limit on the new server key). The code logs it (`[midtrans] The status call ... was refused`) and
     treats it as "still pending", so the notification is what completes an order. For local tests, use ngrok (`ngrok http 5000`) and put
     `https://<name>.ngrok-free.dev/api/payments/notification` in the dashboard (Settings > Payment > Notification URL). The dashboard's
     "Test notification URL" button shows "Test failed" on purpose: it sends a sample payment with a sample signature, and we answer 403.
  Not proven: that the notification alone (without the "Periksa lagi" button) marks an order paid: the order became paid just after a restart
  and I could not see how. Comfy Read prices are empty until the publisher sets them in `/penerbit/pengaturan` (an unpriced plan answers
  409). TODO(kanzul): the real prices, the refund rule, the production keys (a business account), and the real notification URL after deploying.
- *Ad before reading* (`components/reader/AdGate.tsx`, in `ReaderPage.tsx`): when the publisher turned it on, shown once
  after the work loads and before its text, marked "Iklan", with a "Lanjut membaca" button after N seconds (default 5,
  an assumption). The cooldown is stamped in `localStorage` (`ad:last`) when the ad APPEARS, so another work within
  the cooldown (default 5 min) shows none. Never for a reader with Comfy Read. Never in the middle of a text. It is a text
  ad of the publisher's own; AdSense is not used (see open question 1). A browser that blocks storage may see the ad again.
- *Recommendations* (`routes/me.ts`, `lib/recommend.ts`, `components/site/Recommendations.tsx`): for a logged-in READER only. The
  reading history and the favorites are the reader's own lists (see below). NewLitera only USES them to suggest works after the
  reader says yes (`PUT /api/me/consent`); "no" only stops the suggestions (the lists stay); "Hapus semua data saya" deletes the
  history, the answer, the favorites and the history switch, and asks again. Suggestions are a plain tag score (genres 3, kind 2,
  form 1; a favorite counts 3 times a read) with the reason ("Karena kamu membaca ..."); with nothing to go on, the newest
  works. Not a model, no outside service.
- *Page builder, phase 1* (`components/publisher/Builder.tsx`, `components/ThemeApplier.tsx`): accent colours (`--green`,
  `--gold`, light and night) become CSS variables for the whole site; the hover colour is made from the chosen one.
  Motion: Penuh (everything), Tenang (no falling leaves, shimmer or sparkles), Diam (Tenang, and no page fade).
  The drawing of the headline and the opening book are content, so only the visitor's own "reduce motion" turns them
  off. The home page can hide the writers' invitation and the About section. Not built: editing the layout or the
  words, and image uploads.
- *Publisher menu* (`WriterShell`): Naskah masuk, Karya, Genre, Pengaturan, Tampilan, Pesan.
- Tested with `docs/tools/api_test.mjs` (109 checks, all passed) and in headless Chrome (all pages at 1000 and 390 px; the
  two payment flows end to end through the stand-in; the ad once and not again; Comfy Read removes it; the genre filter;
  consent, like and recommendations; the theme on the home page). Test data was deleted afterwards and the 17 sample
  works were checked against `seed/works.json`. Not tested: a real Midtrans sandbox, a real phone, real money.

**Sign in with Google (built 2026-11-12).** The button is `@react-oauth/google` (`components/auth/GoogleButton.tsx`, text
"Lanjutkan dengan Google": it signs in an existing account or makes a new one). Google gives the page a signed ID token;
`POST /api/auth/google { role, credential }` (`routes/auth.ts`) checks it in `lib/google.ts` with plain Node crypto and Google's
public keys (RS256 only, the key must be on Google's list and is looked up again once if unknown, the audience must be OUR
client ID, the issuer, the expiry, and Google must say the email is verified), then starts the same cookie login as a
password does. Rules:
- Only the **public client ID** is used (`GOOGLE_CLIENT_ID` in `backend/.env`, `VITE_GOOGLE_CLIENT_ID` in `frontend/.env.local`;
  Vite reads it when it starts, so restart `npm run dev` after changing it). The **client secret is not needed**; it is not used.
- The page chooses the account kind (reader or writer). A Google account of another kind gets the same 403 message as a
  password login. The publisher cannot sign in with Google (publisher accounts are made with `npm run make-publisher`).
- Same Google person = same account (`User.googleId`), even if their Google email changes.
- An account that already exists with that email and a password is **linked**, and then its password is replaced by a random one
  and all its logins end. Reason: no one confirms an email at sign-up, so someone could have registered a stranger's email first;
  Google proves who really owns it. The owner can set a new password with "Lupa kata sandi?".
- A new Google account gets a random password nobody knows (the `passwordHash` field is required).
- Authorised JavaScript origins in Google Cloud now: `http://localhost:5173` and `http://localhost`. **Add the real domain** before
  the site goes live; a preview on another port (for example 4173) shows the button but Google refuses the sign-in.
- Tested with `docs/tools/google_test.mjs` (34 checks, passed three times; one early run failed and was not explained):
  bad signature, unknown key, `none`/HS256, wrong audience, expired, wrong issuer, unverified email, future `iat`, a new reader and
  writer, the same person again, a changed email, a kind mismatch, linking and the end of the old logins, a publisher email, key
  rotation. In headless Chrome the real button renders on `/masuk` and `/masuk-penulis` (390 and 1000 px) and is absent on
  `/masuk-penerbit`.
- **SECURITY:** Google gives a file `client_secret_*.json` that holds the client secret. It was in `backend/` and was not git-ignored.
  `backend/.gitignore` now ignores `client_secret*.json`. It was never committed. Best: move it out of the project folder (keep it
  somewhere private); nothing here reads it. If it ever leaves your computer, create a new secret in Google Cloud.

**Covers, the reader's page, ratings and comments (built 2026-11-13).**
- *Covers* (`lib/cloudinary.ts`, `PUT/DELETE /api/submissions/:id/cover`, `components/writer/CoverField.tsx`, `lib/images.ts`): a writer
  adds a cover to a saved draft for free. The browser shrinks the picture first (to fit 900 x 1350 px, WebP, lowering the quality
  until it is under the limit). The page sends the picture as the request body; the server refuses it if it is over the limit
  (`Settings.coverMaxKb`, default 700, set by the publisher in `/penerbit/pengaturan`, 50 to 5000), if its first bytes are not a real
  JPEG, PNG or WebP (the header is not trusted), or over 6 MB (before reading it). Only then it goes to Cloudinary (a signed upload by
  plain HTTP, no package). A replaced, removed or deleted cover is deleted at Cloudinary too, so the storage does not fill up.
  The picture button is the site's own (`label.btn` in front of a hidden file input; the browser's English "Choose File / No file chosen" is not shown),
  and says "Pilih gambar", then "Ganti gambar" once there is a cover. A sent manuscript keeps its cover (409). Publishing copies the cover to the work. Lists show a smaller copy that Cloudinary makes
  from the address (`thumb()`), and a plain paper cover with a big first letter when there is no picture.
  Needs in `backend/.env`: `CLOUDINARY_URL=cloudinary://<key>:<secret>@<cloud>` or the three parts (`CLOUDINARY_CLOUD_NAME`,
  `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`). **The keys were added to `backend/.env` on 2026-11-13, at Kanzul's explicit request**
  (`CLOUDINARY_URL`, git-ignored). Their API secret had been shown in a screenshot in the chat; Kanzul chose not to rotate it
  ("tidak terlalu memikirkannya"). It is still a good idea to make a new secret in Cloudinary before going live.
  **Tested for real on 2026-11-13** through the backend with the real keys: upload (stored at `res.cloudinary.com` in `newlitera/covers/`),
  the picture online, the small copy made by `thumb()`, replacing a cover (the old picture is deleted and gone), and deleting a draft
  (its picture is deleted and gone). The delete call sends `invalidate=true`, which clears Cloudinary's CDN copies; without it the old
  picture kept showing for a while. Also tested against the local stand-in (`docs/tools/fake_cloudinary.mjs`, 85 checks). The test
  pictures were deleted. Without keys, adding a cover answers "belum diatur" (503).
  **The publisher sees the cover** (2026-11-13): on the review page (`/penerbit/naskah/<id>`, with "Penulis belum menambahkan sampul." when there is none), as a
  thumbnail in the writer's list, the publisher's manuscript list and works list, and in the publisher's work editor. The publisher cannot change a cover yet (TODO).
- *Placeholders while loading* (2026-11-13; `components/CoverImage.tsx`, `components/Skeleton.tsx`, `skeleton.css`): every cover picture (`Cover`, the reader page,
  the editor preview) sits in a box of its final 2 : 3 shape that shimmers until the picture has downloaded, then fades in (a cached picture shows at once; a picture
  that cannot be loaded falls back to the plain cover). A list that is still loading shows grey cards of the right shape (`SkeletonCards`: the public list and the
  reader's favorites and history) or grey rows (`SkeletonRows`: the writer's and publisher's lists, the inbox, the reader's ratings and comments), instead of the
  text "Memuat...". Screen readers hear "Memuat daftar...". The shimmer stops for a visitor who asked for less motion and at the publisher's "still" level.
  Tested with `docs/tools/fake_cloudinary.mjs`, which now delays pictures on request (`GET /__delay/<ms>`): the list showed 10 grey cards, then the real cards with
  shimmering boxes for the pictures still on the way, then the pictures; the writer's rows showed grey rows. Light, night and 390 px, no sideways scroll.
- *Ratings, comments, reads* (`routes/engage.ts`, `models/Rating.ts`, `models/Comment.ts`, `components/reader/Engagement.tsx`): 1 to
  5 stars, one per reader per work (the same star again removes it); the work keeps the average and the count. A comment is 2 to
  1000 letters, 5 per 10 minutes per reader, shown as plain text, deleted by its writer or by the publisher. Only a READER account
  rates and comments; anyone can read. A work is counted as opened once its text is on the page, once per visitor per half hour
  (kept in memory: TODO move to the database). Under the text only in scroll mode (not in page mode).
- *Favorites and the reading history* (`routes/me.ts`): the heart in the reader bar, and the list at `/pembaca/riwayat`. **Neither
  needs consent: they are the reader's own lists, shown only to them.** The history keeps the last 100 works, newest first, one
  entry per work, and is saved by default for a reader account; the reader can turn the saving off ("Berhenti menyimpan riwayat",
  `User.historyOff`) and delete it, on the Riwayat page. (Before 2026-11-13 the history was saved only after a consent given on
  another page, which looked like a bug.) Ratings and comments are public contributions and are removed one by one.
- *The reader's page* (`components/me/`): `MeShell` (side menu), `MePages` (home with the numbers, Comfy Read and recommendation
  panels, "Rekomendasi untukmu" when the reader agreed, "continue reading" from the history, the most read and the newest; all
  works; favorites; the reading history with its switch and delete button; the reader's ratings and comments with delete),
  `WorkList` + `WorkCard` (search, sort, filters), `Stars`. **The list keeps its choices** (2026-11-13): the search, the order, the form and the genre are written into the address
(`?cari=...&urut=reads&bentuk=hypertext&genre=...`, by `replaceState`, so no extra history entries) and read from it when the list is
drawn, so they are still there after the reader opens a work and comes back, after a reload, and in a shared link; clearing a choice removes it
from the address. The same applies to `/jelajah`, `/pembaca/semua`, favorites and the history. **Back also restores the scroll position**
(`lib/router.tsx`: `navigate` stores `scrollY` in the page's history entry before leaving; `scrollForNewPage()` in `App.tsx` puts a page reached by
the browser's Back/Forward where it was, trying again for about a second while a list is still loading; a page reached by a link starts at the top).
Login as a reader (password or Google) goes to `/pembaca`. The header
  menu has "Halaman saya" for readers.
- **A reader never leaves their page for Rekomendasi, Comfy Read or a payment** (2026-11-13). The same content is drawn in two
  frames by `components/site/PageFrame.tsx`: inside `MeShell` at `/pembaca/rekomendasi`, `/pembaca/comfy-read`,
  `/pembaca/comfy-read/bayar` and `/pembaca/pembayaran/hasil`, and on the public site at `/rekomendasi`, `/comfy-read`,
  `/comfy-read/bayar` and `/pembayaran/hasil`. A logged-in reader who opens a public address is sent to the one in their page
  (`hooks/useReaderRedirect.ts`, with `replace`, so the back button works and the query stays). Visitors, writers and
  publishers still see the public pages. A Comfy Read payer is sent back by Midtrans to `/pembaca/pembayaran/hasil`
  (`routes/payments.ts` chooses the address by the kind of order); a writer who paid a premium fee returns to `/pembayaran/hasil`.
- *Library capacity*: each shelf holds the 13 most read works of its kind (a tie keeps the older first). The card catalogue says "N
  karya lain ada di daftar" and links to `/jelajah`, with the search and genre carried over, so a work that is not on a shelf can still
  be found. TODO(kanzul): when there are thousands of works, sort and page the list on the server.
- *Privacy page* now lists favorites, ratings, comments, reading history (only with consent) and Cloudinary.
- Tested: `docs/tools/engage_test.mjs` (96 checks, with the history switch), `api_test.mjs` (109, updated for the new consent rules), `google_test.mjs` (34),
  all passed; in headless Chrome the reader journey (login lands on `/pembaca`, sorting, search, rating, a comment that stays plain text,
  favorite, favorites, ratings and comments, history asking for consent), the library capacity and the link to the list, the writer
  cover upload (a 10 MB picture became 476 KB WebP, a text file was refused, remove works), and phone width (390 px) with no sideways
  scroll. Test data was deleted and the 17 sample works checked. Not tested: real Cloudinary, a real phone.

**Lists are paged (built 2026-11-13).** Every list of works, manuscripts or messages shows 10 at a time by default, and the reader chooses 5, 10, 20 or
50 ("Per halaman"; the choice is remembered on that device in `localStorage` as `list-per`, and used by every list). Under each list:
"Menampilkan 11-20 dari 57 karya", the page numbers (the first, the last, the current one and its neighbours, "…" only for a gap of two or more) and the size
choice (`components/Paging.tsx`, `paging.css`, `hooks/usePaging.ts`). The page (`hal`) and the size (`per`) are kept in the address, next to the search choices,
so Back, a reload and a shared link show the same page; a new search, order, filter or tab goes back to page 1; changing the size goes back to page 1; the
page scrolls back to the top of the list after a page is chosen.
- **Server-side** for the list that can grow without limit: `GET /api/works/list?cari=&bentuk=&genre=&urut=rating|reads|new|title&hal=&per=`
  (`routes/works.ts`, public). The server searches (title, any case, special characters are plain text), filters, sorts (rated works first, the best first; unrated
  after), cuts the page (`skip`/`limit`) and returns `{ items, total, page, per, pages }`. A page size missing, not a number or below 1 means 10; above 50 means 50;
  a page past the end returns the last page. Cards carry no text. Used by `/jelajah` and the reader's `/pembaca/semua` (`<WorkList remote />`; the search is sent
  250 ms after typing stops; the old page stays dimmed while the next loads).
- **Paged on the screen only** (the data is fetched once, then cut): the reader's favorites, reading history, ratings and comments, the writer's manuscripts, the
  publisher's manuscripts and works (each tab pages on its own) and the inbox. TODO(kanzul): page these on the server too when they grow into the thousands
  (the history is already limited to 100). The library shelves still fetch the full list (`GET /api/works`), because they place the most read works.
- `npm run setup` / `setup-db` now also gives works made before the counters existed `reads`, `ratingAvg` and `ratingCount` = 0 (the 17 sample works had none, which
  broke exact sorting). It was run once on the real database on 2026-11-13.
- Also fixed: the public pages underlined every link, including the titles and covers in a list; now only links in sentences and lists are underlined.
- Tested: 119 checks in `docs/tools/engage_test.mjs` (the paged list: defaults, size limits, bad pages, every page together equals the whole list in the same order,
  each sort, filters, search with special characters, no text in the cards); `api_test.mjs` 109 and `google_test.mjs` 34 still pass. Browser: `/jelajah` pages, Back,
  reload, a filter returns to page 1, sizes 5 and 50, the size remembered on a fresh visit, an empty search; favorites (12) and all works inside the reader's page; the
  writer's list (12 manuscripts); the publisher's catalog with tabs; phone width and night mode. Not tested: a real phone.

### 6.1 Home (`HomePage.tsx`)

Order: **Header → Hero → Library door (`#perpustakaan`) → Writers' invitation (`#terbit`) →
About (`#tentang`) → Footer.** The sections follow the menu order: Beranda, Perpustakaan,
Publikasi, Tentang. Keep them in step if the menu changes.

**Header** (`SiteHeader.tsx`): N logo and "NewLitera"; plain nav (Beranda, Perpustakaan,
Publikasi, Tentang) with a sliding underline; night-mode toggle; search icon (placeholder);
a menu button that opens a small panel with the nav (on phones) and "Masuk sebagai pembaca /
penulis" (placeholders).

**Hero** (`Hero.tsx`):
- Eyebrow "Ruang literasi digital" (types itself).
- Headline **"Tempat Kata Menemukan Rumahnya."**, three lines, hand-lettered (`HandwrittenTitle.tsx`).
  A pen draws each letter's outline one after another, then it fills with ink. The words are
  real text for screen readers (`sr-only`). The drawing waits until the font has loaded.
- Lead sentence, short rule, one button "Mulai membaca" (scrolls to the door).
- Right side: the collage image, and "Baca. Tulis. Publikasi." (types itself), with a short rule.
- Extras: sparkles near the headline, a light that sweeps over the button, text that blurs in,
  and **falling leaves** over the whole page.
- Copy is a placeholder until Kanzul confirms it.

**Library door** (`LibraryDoor.tsx`, `door.css`): heading "Pintu menuju perpustakaan", one
sentence, a stone arch with two green doors (brass handles) and a sign "Perpustakaan". Through
the doorway you see the real library room, drawn small. The hint "Klik pintunya untuk masuk".
See section 8.4 for how the walk-in works.

**About** (`About.tsx`, `MagicBook.tsx`): a dark section (`#0d1912`). Heading "Tentang NewLitera"
(sparkles on the word), the lead "Lebih dari sekadar tempat membaca.", two short "magic" paragraphs,
a link. On the right an **old rusty book "DUNIA SASTRA"** (leather with rust, worn gold, small
plants). When the section comes into view the book opens by itself (the cover, then pages turn
fast, as if blown by wind). A **quill writes once**: the left page first (four lines), then the
right page (four lines). The poem:
"Dahulu, kata-kata / tidur di rak sunyi, / menunggu seseorang / membuka halamannya." and
"Pada suatu malam, / sebuah kata terbangun / dan menemukan / rumahnya."
The text is a placeholder written by Claude.

**Writers' invitation** (`Invite.tsx`): a big italic quote "Setiap karya punya ruang, setiap
penulis punya suara.", a flower spray, and "Ingin menulis sendiri?" with a short text and the link
"Terbitkan karyamu →". It mentions that text-only works are free and premium features are paid
after acceptance. It does not yet mention ad income (a `TODO`).

**Footer** (`SiteFooter.tsx`): wordmark and "Read. Write. Publish.", nav links, social icons
(Instagram and X from the publisher's settings, hidden while empty; YouTube is still a placeholder link), copyright 2026, motto "Ruang untuk Kata, Cerita, dan
Imajinasi." and a credits line that is empty right now (no found picture is on the home page).

### 6.2 Library (`components/library/`)

A dark, warm reading room, always the same in light and night mode.

- Sign: "PERPUSTAKAAN DIGITAL" (this is the page's `h1`). Hanging lamps.
- **Three tall bookcases**, one per form, each with a brass plate and three shelves. Brass tags
  label the shelves: Puisi, Cerpen (Cyber); Hyperfiction, Hyperpoetry (Hypertext); Cerpen
  interaktif (Interactive). One shelf per bay holds unlabelled old books.
- **Books are spines** with the title running up the side. Real works are spread among plain old
  spines. Hover or focus slides a book out. Click opens the **reading card** (form, kind, title,
  author, excerpt, "Baca naskah", "Kembalikan ke rak"; Escape or a click outside closes it).
- **Card catalogue** at the bottom left: type a title and the matching books light up, the others
  go dark, with a count ("1 naskah"). A reading desk with a lamp sits at the bottom right.
- A header on the wall: the logo and "← Keluar ke beranda".
- Phones: the bookcases stack in one column, and the sign gets room for the header.
- Data: `src/data/works.ts`. The first four titles come from Kanzul's mockup (A. Rahma, F.
  Anindita, D. Satria, C. Laras); everything else is **placeholder** (`TODO(kanzul)`).
- Mockup items replaced by the room: category tabs with icons, Puisi/Cerpen pills, card grid,
  page numbers. Ask whether he still wants any of them.

## 7. Motion

Rules Kanzul set:
- Smooth and not constant. Big effects only on the landing page, the title, and chapter changes.
  Nothing may move across text being read.
- **The pen writes once. No loops for the writing. Not tied to scroll.**
- The door walk-in has **no flashing or sparkles**, only a smooth zoom.
- Everything respects `prefers-reduced-motion`: the finished state is shown, nothing travels.

What moves on the home page:

| Where | Motion |
| --- | --- |
| Hero | Pen draws the headline; eyebrow and "Baca. Tulis. Publikasi." type themselves; lead and button blur in; sparkles twinkle; button shimmer; the collage image settles in and drifts up a little while scrolling (the only scroll-linked animation, Chrome-type browsers) |
| Whole page | Leaves fall slowly, sway, flutter a little while scrolling, and **rest at the bottom of the page** |
| Sections | Parts arrive once, in order (`data-reveal`, 80 ms steps); line-art plants draw themselves (`data-draw`) |
| Header | Underline slides in on hover |
| Door | Doors open outward; hover opens them a crack |
| About | Book opens, quill writes once, specks of light rise once; steady glow, sparkles on the word |

The falling leaves are a canvas (`FallingLeaves.tsx`): 24 leaves, ink outline with a soft fill,
page-long coordinates, landed leaves stay. With reduced motion only 10 landed leaves show.

Known looping bits (small, not writing): the nib's glow, the pen's wobble, sparkles, falling leaves,
the caret blink (stops after a while), the hover shimmer.

## 8. Code

### 8.1 Layout

```
New-Litera-/
  docs/PROJECT.md        this file
  docs/tools/shots.mjs   screenshot tool (section 11)
  CLAUDE.md              short pointer to this file
  frontend/              React app (the real work is here)
  backend/               Express + Mongoose: server.ts, db.ts, models/, routes/, .env.example
  .taste-skill/          created by the inspector; not ignored (no root .gitignore)
```

Frontend (`frontend/src`):

```
main.tsx            entry, imports index.css
App.tsx             picks the page by path; renders InkFilter, the page, EnterOverlay
index.css           tokens, base, night mode, paper grain, reveal rules, .sr-only
App.css             header, hero, headline, about, magic book, invite, footer, all motion
library.css         the reading room (always dark)
door.css            the library door section and the .enter overlay
lib/router.tsx      usePath, navigate, Link (history based)
lib/enter.ts        store for the door walk-in
hooks/useWorks.ts   shared list of works for the shelves (samples, then /api/works)
hooks/useReveal.ts  adds .in to data-reveal / data-draw / data-open elements; stagger()
art/                botanical.ts (path generator), Botanical.tsx (+InkFilter), rng.ts
data/works.ts       sample works and labels
components/         HomePage, Hero, HandwrittenTitle, TypeWriter, SparkleField, FallingLeaves,
                    LibraryDoor, EnterOverlay, About, MagicBook, Invite, SiteHeader,
                    SiteFooter, ThemeToggle
components/library/ LibraryPage, LibraryScene, ReadingCard
components/reader/  ReaderPage (fetches /api/works/:slug; text, size buttons, mode button, progress line),
                    Pager (page mode),
                    NodeReader (Hypertext and Interactive Fiction)
lib/nodes.ts        StoryNode type and splitLinks() for the [[label|id]] links
reader.css          the reader page (uses the site tokens, so night mode is automatic)
assets/photos/web/books-hero.png   Kanzul's hero image (used)
```

### 8.2 Stack and commands

- React 19.3, Vite 8, TypeScript ~7.0, plain CSS (no Tailwind, no UI library, no animation
  library). Only `react` and `react-dom` are runtime dependencies.
- Run from `frontend/`: `npm run dev`, `npx tsc -b`, `npx vite build`, `npx vite preview --port 4173`.
- **ESLint does not run**: `typescript-eslint` does not support TypeScript 7.0 (it was like this
  before our changes).
- Kanzul's usual stack also includes Laravel, Astro, Tailwind, Vue and PostgreSQL, but **NewLitera uses MongoDB Atlas**. Do not add
  Tailwind, shadcn or `motion` without asking (we researched shadcn/Magic UI: Typing Animation,
  Animated Beam, Sparkles Text, Shimmer Button, Blur Fade. There is no falling-leaves component.
  All need Tailwind and `motion`. We ported the ideas to plain CSS and TypeScript).

### 8.3 Router and themes

- `navigate(to, { transition })` pushes history and shows a quick cross-fade with the View
  Transitions API where available (not with reduced motion). `Link` is a normal anchor that
  navigates without reloading.
- Hosting must rewrite unknown paths to `index.html` (Vite dev and preview already do).
- A tiny router was chosen so the door transition has full control. It can be swapped for
  react-router later (reader pages, login, admin will need more routes).

### 8.4 The door walk-in (important and easy to break)

Files: `LibraryDoor.tsx`, `EnterOverlay.tsx`, `lib/enter.ts`, `door.css`.

1. Click the door → `open` class: leaves swing outward (`rotateY ±104deg`, 1 s).
2. The page scrolls the door to the middle; at 700 ms `<html>` gets `overflow: hidden`.
3. At 1250 ms `startEnter({ rect, k })`: `rect` is the doorway's box, `k = doorway height /
   window height`.
4. `EnterOverlay` draws a **copy of the room** clipped to the doorway (same rectangle, same arch),
   then animates (1300 ms, `cubic-bezier(0.65, 0, 0.35, 1)`): the clip grows to the full window,
   the room scales from `k` to 1, and the `.home` wrapper zooms by `1/k` around the doorway.
5. When the animation ends it calls `navigate('/perpustakaan', { transition: false })`.
6. `LibraryPage` calls `markLibraryReady()` on mount; two animation frames later the overlay is
   removed and `<html>` overflow is restored. An 8 s safety timer always clears the overlay.

Why it is seamless: the room in the doorway, the overlay copy and the library page are the **same
`LibraryScene` component**, sized from the window in pixels. Keep these invariants:
- Never make the three copies differ in layout. The page title is an `h1` and the copies use a
  `span`; both have the same `display: block; margin: 0; line-height: 1.2`. A 10 px difference
  breaks the illusion.
- Anything that changes the room (search state, selection) must not be on in the copies.
- The door must be roughly centred and have enough page above and below to scroll to the middle.
- Reduced motion skips all of this and just navigates.

### 8.5 The magic book (`MagicBook.tsx` + "Magic book" section of `App.css`)

- Pages turn with 3D transforms: `.leaf` elements with `translateZ(var(--z0))` →
  `translateZ(var(--z1)) rotateY(-178deg)`. Default (no motion, no script) is the open book.
- The book opens when the `.about__trigger` element (at 45% of the section) passes the bottom of
  the window. A **scroll listener** is used, not an `IntersectionObserver`, because an observer
  never fires if the page is jumped past the trigger (the book stayed shut).
- The pen is in `.pen-layer` (a size container over both pages), moved with `cqw`/`cqh` units. Its
  15-second timeline and the eight `write-N` clip reveals in `App.css` were **generated** from the
  line lengths `len` in `MagicBook.tsx` (8 lines: 58, 65, 62, 65, 54, 67, 46, 29). The formula:
  appear 3%, hop between lines 1.6%, left-to-right page hop 4%, leave 3%, the rest is split among
  lines in proportion to `len`. If the text changes, regenerate the keyframes.
- Fonts matter: the written line widths are measured for La Belle Aurore.

### 8.6 The headline drawing (`HandwrittenTitle.tsx`)

- One SVG `<text>` per line, one `<tspan class="ch">` per letter, animated with
  `stroke-dasharray/offset` then `fill-opacity`, delayed by `--i`.
- Lines `y` and `viewBox` were tuned for **Allura at 108 px** (line steps of 122 units, `viewBox` `0 -8 560 400`). Another font needs new
  numbers: measure with `getBBox()` on each `<text>` in a browser, and also set the same font in
  `App.css` (`.headline text`) and in the `document.fonts.load` call.
- `.headline` is `max-width: 500px` so the button stays on the first screen at 1440×900.

### 8.7 Traps found (read before editing)

1. **React rewrites `className`.** `useReveal` adds `.in` with `classList`. If a React-controlled
   `className` changes on the same element, `.in` is lost and the element disappears. Put
   `data-reveal` on a wrapper (this broke the door once).
2. **One global CSS namespace.** `.book` was used by both the magic book and the library spines
   (the book collapsed to 0 × 0). Library spines are now `.spine`. Scope selectors
   (`.door-section__text h2`, not `.door-section h2`, or it hits the plates in the room).
3. **A missing CSS variable kills the whole `animation` shorthand** with no error (`--ease-in-out`
   was missing once). The tokens are in `index.css`.
4. Scroll-driven CSS animations (`animation-timeline`) need `overflow: clip`, not `hidden`, on the
   ancestors. No scroll-driven animation is used now except the hero collage drift.
5. SVG filters (`#ink`, `#ink-text`, `#rust`, `#leather`) must exist in the document: `InkFilter`
   is rendered in `App.tsx`. Do not remove it.
6. `html.js` is set by the inline script in `index.html`. Hidden starting states only apply under
   `.js` and inside `prefers-reduced-motion: no-preference`, so the page works without script.
7. `pkill -f "vite preview"` kills the calling shell. Use `kill $(lsof -ti:4173)`.
8. Never claim motion works without watching frames (see section 11).
9. **`API_SECRET_KEY` and `FRONTEND_URL` in `backend/.env` (added for Vercel, 2026-11-29) blocked every `/api` call on localhost**
   (403 "Kredensial aplikasi tidak valid", and a CORS error for POST/PUT), because the Vite proxy sends no `x-api-key` and its Origin is
   `http://localhost:5173`. So covers, pictures and logins "did not work" locally. Fixed 2026-12-23 in `backend/server.ts`: the key and
   the strict Origin are only checked when `NODE_ENV=production` (Vercel sets it). Do not set `NODE_ENV=production` in the local `.env`.
10. **The Vercel proxy (`frontend/api/proxy.ts`) broke picture uploads**: it sent `JSON.stringify(req.body)`, and Vercel does not parse an
    `image/*` body at all. Fixed 2026-12-23: a picture's bytes are read from the request and passed on unchanged (tested locally with a
    fake request; **not tested on Vercel itself**).
11. **The publisher's picture limit (`coverMaxKb`) is set to 50 KB now.** The browser used to give up on a detailed photo at that limit
    ("tidak bisa dikecilkan"); `prepareImage` in `lib/images.ts` now goes on shrinking until the longer side would be under 240 px.
12. `tsc` was once run in `backend/` without `outDir`, leaving `.js`, `.d.ts` and `.map` files next to every `.ts` file (not in git).
    `tsx` still loads the `.ts` files, so they do no harm, but they are clutter. TODO(kanzul): delete them if you agree.
13. ESLint cannot run at the moment: `typescript-eslint` refuses TypeScript 7 (installed). `tsc` checks still pass.

### 8.8 Languages: how to add texts (rule for every new feature)

The site has two languages, Indonesian (`id`, the default) and English (`en`). **Rule (Kanzul, 2026-11-29): when a new feature is
developed, write its texts in English first, and add the Indonesian version in the same step. No text may exist in only one language.**
Never write a visible sentence straight into a component or a route.

- **Pages (frontend):** put the text in `frontend/src/i18n/en.ts` and `id.ts` (same key in both; the type checker fails when one is
  missing), then use `const t = useT()` and `t('key', { name })` in a component, or `tr('key')` in a helper that is not a component.
  Dates and numbers use `locale()`. Do not translate a work's own text (title, body): that is the writer's.
- **Server (backend):** put the text in `backend/messages/en.ts` and `id.ts` (same key in both), then use `msg('key', { name })` from
  `backend/lib/i18n.ts` anywhere (a route or a helper). It answers in the language of the request. Emails too (`mail.*` keys).
  Do not write `message: '...'` with a literal sentence.
- **How the server knows the language:** the page sets a cookie `lang` (`id` or `en`) when the visitor switches language
  (`frontend/src/i18n/index.ts`). The browser sends it with every request. Without the cookie the server answers in Indonesian.
- **Check before you finish:** switch the site to English, open the new page and do what a visitor does, including an error (a wrong
  password, an empty form), and read the page text for Indonesian leftovers. Then do the same in Indonesian.
- Two lists with the same keys is the whole system: there is no translation library on purpose.

## 9. Content and assets

**Photos** (all from Wikimedia Commons, downloaded with Kanzul's permission). Any picture shown on
a page needs a credit in `SiteFooter.tsx` (`credits` array, now empty) and its licence recorded in
the `credits.json` next to it.

| File | Licence | Used now? |
| --- | --- | --- |
| `assets/photos/web/books-hero.png` | Kanzul's own | **Yes** (hero) |
| `assets/photos/white-oxeye-daisies-...jpg` (Line Sabroe) | CC BY 2.0 | No (kept for library covers) |
| `assets/photos/sunlight-in-water.jpg` (Asis12345) | CC BY-SA 4.0 | No (kept) |
| `assets/photos/fluh-dried-flowers-...edelweiss.jpg` (Asurnipal) | CC BY-SA 4.0 | No |
| `assets/photos/apples-on-a-tablecloth-...jpg` (Lucien Pissarro) | Public domain | No (removed from About) |
| `assets/found/*` engravings (Wellcome Collection) | CC BY 4.0 | No |
| `assets/found/book-of-hours-...jpg` | Public domain | No |
| `assets/hero.png`, `react.svg`, `vite.svg`, `frontend/README.md` | Vite template | No (leftovers) |

Kanzul prefers that unused files are mentioned, not deleted silently.

**Placeholders to replace** (search the code for `TODO(kanzul)`): sample works, the poem in the
book, the About text, social links, the contact email and publication terms, prices, ad income
share, English text inside the hero image, and all `#` links.

**Never invent** employers, metrics, quotes, reviews, logos or customers. Mark gaps `TODO(kanzul)`.

## 10. Backend

**Status:** a working API (works, accounts, submissions, review, contact). `backend/` has Express 5, `cors`, `dotenv`, **Mongoose 9**, and `tsx`
(dev command: `npm run dev` in `backend/`). `server.ts` loads `.env`, connects to MongoDB through
`db.ts` (`connectDb`, reads `MONGODB_URI`; database name from `MONGODB_DB`, default `newlitera`),
and only then starts listening on port 5000. Routes: `GET /` (message), `GET /health` (`200` if the
database is connected, else `503`) `GET /api/works` (published works, without `body`) and `GET /api/works/:slug` (one published work with its `body`, or 404).
Models live in `backend/models/` (`Work.ts` so far), routes in `backend/routes/`.
`npm run setup` (in `backend/`) creates every collection and index in Atlas (nothing has to be made by hand there
except the Atlas account, the cluster, the database user and the network access) and then runs the seed; `npm run
setup-db` does only the collections. `npm run seed` (in `backend/`) puts the 17 sample works from `backend/seed/works.json` into Atlas as
published works; running it again changes nothing (a copy of `frontend/src/data/works.ts`, so keep
the two in step until the samples are removed). The 7 Cyber Literature works there also carry a short
text (`body`), and 5 Hypertext / Interactive works carry `nodes`. **These texts are placeholders written for testing, not real works** (only the first four
excerpts are Kanzul's own); seeding fills a missing text but never replaces an existing one. `GET /api/works` returns oldest first, because the
shelves place books in that order.

**Accounts (built 2026-11-09; the login method was not decided, so this is a default):** email and
password. Readers and writers sign up and log in on **separate pages**, and an account only works on its own page
(otherwise the message says which page to use). Publishers are not created through the site.
- Routes: `POST /api/auth/register`, `POST /api/auth/login` (both take `role`: `reader` or `writer`),
  `POST /api/auth/logout`, `GET /api/auth/me` (`{ user }`, `user` is null when nobody is logged in).
- Passwords: Node's built-in **scrypt** with a random salt (`lib/password.ts`), stored as `salt:hash`; never
  returned by the API. No new dependencies were added.
- Sessions (`lib/session.ts`, `models/Session.ts`): a random token in the `nl_session` cookie (`HttpOnly`,
  `SameSite=Lax`, `Secure` in production, 30 days). Only the token's **hash** is stored; MongoDB removes expired
  sessions itself (TTL index).
- Rules: name 2-60 letters, valid email, password 8-128 characters. Login says "Email atau kata sandi salah."
  for both a wrong password and an unknown email. After 10 wrong tries for one address and visitor, it answers
  429 for 15 minutes. **That counter is in memory** (resets when the server restarts); move it to the database
  before going live.
- Frontend: `hooks/useAuth.ts` (shared "who is logged in" store, `submitAuth`, `logout`),
  `components/auth/AuthPage.tsx` and `auth.css`. The header menu shows "Halo, name" and "Keluar" when logged in.
  The login cookie is set through the Vite proxy, so it works in `dev` and `preview` on one address.
- Verified with curl and in headless Chrome (test accounts were deleted afterwards): sign up logs in, `me`,
  duplicate email (409), weak password and bad email (400), wrong password and unknown email (same 401), wrong
  page (403), logout, rate limit (429), broken or huge request (400, 413), the stored hash is not the password.
  Not built then (password reset came on 2026-11-11): email confirmation, Google login, the writer dashboard, the publisher account,
  consent for tracking likes.

**Writer side (built 2026-11-09):** `models/Submission.ts` (collection `submissions`), `routes/submissions.ts`,
`requireWriter` in `lib/session.ts`. Status: `draft` -> `submitted` -> `in_review` -> `accepted` / `rejected` ->
`published` (`paid` comes with Midtrans). The writer can reach only their own manuscripts (another writer's id
answers 404, a reader gets 403, nobody logged in gets 401).
- Routes (all need a logged-in writer): `GET /api/submissions` (mine, without text), `POST` (new draft), `GET /:id`,
  `PUT /:id` (draft only, else 409), `POST /:id/submit` (draft only; needs kind, an excerpt and a text of at least
  20 characters), `DELETE /:id` (draft only).
- Limits: title 1-120, excerpt up to 300, text up to 40,000 characters. This route accepts a 400 kb body (the
  rest of the API 100 kb); it is registered before the general JSON reader for that reason.
- All three forms can be written (`form`: `cyber`, `hypertext`, `interactive`). Each form has its own kinds
  (`FORM_KINDS`: cyber puisi / cerpen; hypertext hyperfiction / hyperpoetry; interactive interaktif). Changing the
  form of a draft drops the content of the old form when it is saved. Genres are left out (the list is open).
- Frontend: `components/writer/` (`WriterShell` with the login check, `Dashboard`, `Editor`), `writer.css`,
  `lib/api.ts` (one fetch helper that never throws), `lib/submissions.ts` (types, labels, limits). Sending and
  deleting ask for a second click first. A draft saved for the first time puts its real address in the bar
  (`history.replaceState`) so a reload opens it. Closing the tab with unsaved changes warns (browser), and the
  "<- Naskahmu" link asks first; the logo link does not (known gap).
- Verified with curl and in headless Chrome (test data deleted afterwards): access rules, isolation between two
  writers, the sending rules, size limits (400/413), the full flow in the browser, the logged-out and reader
  views, phone width in night mode. Not built: payment of the premium fee. (The publisher's review, the node
  editor and editing after a rejection were built later; see below.)

**Publisher side (built 2026-11-09):** the publisher is the admin. **Nobody can become a publisher through the
website.** The owner signs up normally (reader or writer), then runs `npm run make-publisher -- <email>` in `backend/`
(`scripts/makePublisher.ts`; no password is typed, so it never reaches the shell history) and logs in at
`/masuk-penerbit`. The login accepts `role: 'publisher'`; registration still refuses it. Note: the account loses its
old role (a writer who becomes the publisher cannot use the writer pages), so use a separate email.
- Routes (`routes/review.ts`, all need a logged-in publisher): `GET /api/review` (everything that was sent, no
  drafts, no text, with the writer's name), `GET /:id` (full text, writer's name and email),
  `POST /:id/decision` (`{ status: in_review | accepted | rejected, note }`), `POST /:id/publish`.
- Allowed moves: `submitted` -> `in_review` / `accepted` / `rejected`; `in_review` -> `accepted` / `rejected`;
  `accepted` -> `published`. The publisher cannot move a rejected or published manuscript (409). A writer can send a
  rejected one again (see "After a rejection" below). A rejection needs a note of at least
  5 letters (the writer reads it); notes are up to 500. Moves are done in one database step, so two clicks at once
  cannot both win.

**After a rejection (built 2026-11-09):** a rejected manuscript can be edited, sent again and deleted by its
writer (`WRITER_CAN_EDIT = draft, rejected` in `routes/submissions.ts`). While the writer edits, the status stays
`rejected` and the publisher's note stays visible (banner in `Editor.tsx`: "Kamu boleh memperbaiki naskah ini,
lalu mengirimnya lagi"; buttons "Simpan perbaikan" and "Kirim lagi ke penerbit"). Sending again runs the same
completeness rules, moves it to `submitted` and clears the old note; the publisher then answers as for any new
manuscript. There is no limit on how many times. TODO(kanzul): decide if a limit or a "version history" is wanted.
Tested with curl and headless Chrome (test data deleted): reject, edit (still `rejected`, note kept), publisher
cannot move it, resend (`submitted`, note empty), resend twice (409), edit while submitted (409), accept and
publish, edit/delete a published one (409), another writer gets 404.
- Publishing makes a `Work` (`status: published`, author = the writer's name as text, slug from the title:
  `langit-uji-kata`, then `-2`, `-3` if taken) and stores `workSlug` on the manuscript. If making the work fails,
  the manuscript goes back to `accepted`. The new work shows in the library at once (the shelves load it) and opens
  at `/baca/<slug>`.
- Frontend: `components/publisher/ReviewList.tsx` (four groups with counts: Perlu ditinjau, Diterima, Ditolak,
  Terbit) and `ReviewPage.tsx` (text, note box, Terima / Tolak / Tandai sedang ditinjau, then Terbitkan). Reject and
  publish ask for a second click. `WriterShell` takes a `role` prop, so the publisher pages share the writer's look
  and `writer.css`. After logging in, a writer lands on `/penulis` and a publisher on `/penerbit`. The writer's list
  shows the publisher's note and a "Baca di perpustakaan" link once published.
- Verified with curl and in headless Chrome (test data, including the test works, was deleted afterwards): the
  script (unknown email, twice, upper-case email), publisher login and the wrong-page messages, 401/403 for others,
  the list and one manuscript, every move above and the refused ones, publishing two works with the same title,
  the work in `GET /api/works`, the library showing 18 books, the reader page, and the writer's view. Not built:
  edits or a second review after a decision, notifying the writer by email, payment of the premium fee (publishing
  is free for text-only works, as decided), unpublishing a work, and an admin page to manage accounts.

**Node editor (built 2026-11-09):** for Hypertext and Interactive Fiction manuscripts. The format is the one in the
"Node format" paragraph of section 6. `Submission.nodes` uses a looser schema than `Work.nodes`, because a draft may
be unfinished.
- Backend: `lib/nodes.ts` has the limits (60 parts, a name of 30 characters, 3,000 characters of text, 6 choices,
  120-character labels), `readNodes` (loose check for drafts: names `a-z0-9-` and unique, sizes; hypertext keeps no
  choices) and `findProblems` (what must be fixed before sending: empty text, a link or choice to a part that does
  not exist, a dead end, no ending in an interactive story, a part that cannot be reached from the first). Sending
  answers 400 with the first problem and the whole list in `problems`. Publishing copies `nodes` to the `Work`.
- Frontend: `components/writer/NodeEditor.tsx` (one card per part: name, text, a "Sisipkan tautan ke..." menu for
  Hypertext that wraps the selected words as `[[words|part]]`, choices for Interactive Fiction, an "akhir cerita"
  switch, "Jadikan bagian awal", delete; "+ Bagian baru" in any menu makes a part on the way), a live list of
  problems, and "Baca sebagai pembaca" (preview, nothing saved). A part's name is cleaned and applied when the field
  is left (or Enter), and renaming follows every link and choice that pointed to it (`renameNode` in `lib/nodes.ts`);
  a name already in use is refused. `lib/nodes.ts` has a copy of `findProblems` for the live list: **keep it in step
  with `backend/lib/nodes.ts`**, which decides. A sent story shows as a read-only reader. The publisher reads the
  story with `NodeReader` on the review page and can follow every path (`remember={false}`: previews and reviews do
  not save "endings found").
- Verified with a script, curl and headless Chrome (test data deleted afterwards): all the draft rules and sending
  rules, changing the form of a draft, publishing an interactive and a hypertext story (3 and 2 parts), the library
  list staying light, writing a story in the browser (new parts from a menu, a rename, a refused duplicate name,
  the preview to an ending, save, send), link insertion around selected words, the publisher reading and
  following both stories, and the public readers for both new works. Phone width in night mode. Not built:
  drag-to-reorder, a map of the story, undo, autosave, writing Hypertext links by typing a name, images.

**Frontend link:** `frontend/src/hooks/useWorks.ts` shares one list of works across the page. It
starts with the sample works, then replaces them with `/api/works` (Vite proxies `/api` to port
5000 in `dev` and `preview`). If the backend is off, the samples stay. `LibraryScene` uses it, so
the doorway, the walk-in and the library page always hold the same books. Verified: renaming a work
in Atlas changed the title on the shelf; the shelf screenshot is identical with and without the backend. If
`MONGODB_URI` is missing or wrong, the server prints the reason and exits. `backend/.env.example`
shows the variables (`PORT`, `MONGODB_URI`).

**Database (decided): MongoDB Atlas (cloud), through Mongoose.**
- The connection string is `MONGODB_URI` in `backend/.env` (copy from `.env.example`). Special
  characters in the password must be URL-encoded.
- `backend/.gitignore` now ignores `.env` and `.env.*` (added 2026-11-08; `.env.example` is allowed, so a
  file with fake values can be committed). Never commit the connection string and never paste it
  into chat.
- Atlas side (to do by Kanzul): a cluster (Atlas has a free tier for development), a database user,
  and the network access list for the machines that connect. Use separate databases for
  development and production.
- Verified 2026-11-09: a real connection to Atlas works, and Mongoose 9 with TypeScript 7 works
  (create, enum validation, read through the API, delete). Atlas Network Access was already set up.

**Still to design:** auth (separate reader and writer logins), manuscripts and review states,
works and genres, orders and payments (Midtrans), ad rules and views, reading history, and the
admin page builder data (themes and sections).

**Suggested collections** (a suggestion, not decided; MongoDB documents fit these well):
- `users`: role (`reader` | `writer` | `publisher`), email, password hash, display name.
- `works`: form (`cyber` | `hypertext` | `interactive`), kind, title, author, genres, status, cover,
  and for Hypertext/Interactive an embedded graph of **nodes** (`id`, `text`, links or choices,
  optional image). `docs` section 8 and `lib/nodes.ts` show the node shape.
- `submissions`: a manuscript on its way: `draft` → `submitted` → `in_review` → `accepted` or
  `rejected` → (`paid` if it uses premium features) → `published`.
- `orders`: Midtrans order id, what was bought (premium publishing or Comfy Read), status.
- `comfyReads`: user, plan (1, 2 or 3 months), `expiresAt`.
- `readingEvents`: user, work, genre, time (for recommendations; only with consent).
- `siteSettings`: ad cooldown, theme, motion presets and the page-builder layout as JSON.

## 11. Verifying

Always build and look. Nothing here replaces a real phone test.

```
cd frontend
npx tsc -b && npx vite build
npx vite preview --port 4173 &        # then stop with: kill $(lsof -ti:4173)
```

- **Covers, ratings, comments test:** `docs/tools/engage_test.mjs` (its own Cloudinary stand-in on port 5996); `docs/tools/fake_cloudinary.mjs`
  serves the pictures back so covers show in a browser. Also delete the test ratings and comments (by reader or by test work).
- **Backend API test (114 checks):** `docs/tools/api_test.mjs` with `docs/tools/fake_midtrans.mjs` (how to run is at the top of the
  file; the test server env must set `PORT=5001`, `MIDTRANS_SERVER_KEY=test-server-key`, an EMPTY `MIDTRANS_SIGNATURE_KEY=` (otherwise the
  real signature key from `.env` is used), the fake Midtrans addresses, and empty `BREVO_API_KEY=` and `CLOUDINARY_URL=`, so nothing real is
  called). It writes to the real database with `@example.test` accounts and "Uji ..." genres; **run `npm run clean-test` in `backend/`
  afterwards** (`scripts/cleanTestData.ts`: removes only those accounts, their data, and "Uji" genres). The test SAVES the real site settings,
  runs on defaults, and puts them back (an earlier version overwrote Kanzul's fee and Comfy Read prices on 2026-11-12; restored by hand;
  the ad text, if there was one, could not be known and is empty).
- **Screenshots at scripted moments:** `node docs/tools/shots.mjs <url> <outDir> <w> <h>
  '<json steps>' [reduce]` (needs Node 22 and Chrome; steps are
  `{ "name", "js"?, "wait"? }`). Use it to film the pen, the door, scroll positions, phone width
  (390×844) and reduced motion. Read the saved images.
- **Inspector:** `node ~/.claude/skills/design-taste-frontend/scripts/inspect.mjs <url> --allow
  eyebrow,micro-label,hairline,shadow,gradient,text-shadow` (writes `.taste-skill/inspect/`).
  Its remaining FAILs are expected from Kanzul's mockups: three-line headline and large quote,
  only one picture on the home page. It also warns about cream ground, 3 fonts, no video. Check
  that `consoleErrors` is empty for both `/` and `/perpustakaan`.
- **Lint script** (`scripts/lint.mjs`) reports many "failures" (gradients, shadows) in the library
  and door styles. They are intended: a real room needs them.
- Widths to check: 1440, 768, 390. Also check night mode and `prefers-reduced-motion`.

## 12. Working with Kanzul

Rules from his global instructions (`~/.claude/CLAUDE.md`):
- He writes Indonesian and learns English on purpose. **Reply in English**, plain words, short
  sentences, no idioms. Give an Indonesian word once in brackets for hard terms. Keep code,
  commit messages and identifiers in English; on-page copy is Indonesian.
- Never invent facts about him or his work. Report honestly what was run and what was not
  ("not tested on a real phone"). Do not say done until built or run.
- Small steps; show the result after each big step. He sends long numbered revision lists:
  handle every item and say clearly if one was skipped.
- When he gives a reference (image, site), follow it closely. When he says he will provide an
  asset, stop working on it.
- Ask before deleting files or downloading files. State filename, source and size.
- Private GitHub repos: names only, never contents.
- Code: TypeScript, small components, no unused dependencies, respect reduced motion, keyboard
  access, readable without script where possible.
- Do not commit or push unless asked. (He committed the work himself: `a03c435`.)

Tools and skills used here: the `design-taste-frontend` skill (direction, house rules, inspector),
`web-design-guidelines`, `vercel-react-view-transitions`, `awesome-design-md` (references:
Claude and Wired editorial type). A memory file with the decisions is at
`~/.claude/projects/-home-kanzul-Documents-NEW-LITERA-NEW-LITERA-FEATURE-CONCEPT-New-Litera-/memory/`.

## 13. Open questions

1. Does AdSense allow the pre-read ad gate, and with which timing? Or own banners?
2. Ad income share for writers, payout method and minimum, tax.
3. Premium features list and the per-work price; Comfy Read plan prices (1, 2, 3 months).
4. Refund rule and turnaround time for paid publishing.
5. Genre list, and who edits it.
6. Login method: email and password is built. **Kanzul said yes to Google login (2026-11-09); built 2026-11-12** (see section 6). Still unanswered: should one email be able to hold both roles? Today one email has one role, so a writer who also reads needs a second email.
7. Admin page builder: how far (blocks, themes, motion presets)? Build in phases.
8. Hero image: replace the English note with Indonesian text? Higher resolution (2×)?
9. Library: keep Puisi/Cerpen pills or page numbers from his mockup? More works per shelf?
10. Hero font: is Playwrite ID final?
11. Real works, social links, contact email, brand text for the About page.
12. ~~After a rejection, may the writer edit and send again?~~ **Yes** (Kanzul, 2026-11-09). Built.
13. ~~Delete the old demo files?~~ **Yes** (Kanzul, 2026-11-09). Done.
14. ~~Novels?~~ **No** (Kanzul, 2026-11-11). **Changed 2026-12-23: Cyber Literature can now have chapters and pages (Kanzul's request; still only cerpen and puisi, see section 4).** Old answer: the site is only for cerpen and puisi. No chapters are needed. Choices (interaction) are for cerpen only. Confirmed the same day: Interactive Fiction is cerpen only; Cyber Literature (plain reading) and Hypertext each allow both cerpen and puisi. This is what `FORM_KINDS` already does, so no code changed.

## 14. Next steps (suggested order)

Done so far: the three readers, accounts (with forgotten password and Google sign-in), the writer's side (node editor, genres, covers, edit after a
rejection), the publisher's side (review, publishing, works, genres, settings, page builder phase 1, inbox), payments (against a stand-in), the
ad before reading, recommendations, the reader's own page with favorites, ratings and comments, the sorted list of all works, and the public
text pages.

0. Cloudinary: keys are in `backend/.env` and a real upload works. Consider a new API secret before going live (the old one was shown in a screenshot).
1. **Pay once in the sandbox** (Kanzul or me with approval): the keys are in `backend/.env`. Run one premium
   payment and one Comfy Read payment with the sandbox test cards, and set the notification URL in the dashboard after deploying.
   Then decide the real prices in `/penerbit/pengaturan`.
2. **Google login: built.** Still to do: try one real sign-in at `http://localhost:5173` (Kanzul), add the real domain in Google Cloud
   before launch, and decide the one-email-two-roles question (open question 6).
3. **Try one real reset email** (Kanzul): ask for a reset on the running site and check the inbox (and the spam folder). Brevo needs the sender verified.
4. **The AdSense check** (open question 1). Until then the ad is the publisher's own text ad.
5. **Page builder phase 2:** edit the layout and wording of pages, and upload images.
6. Writers' share of ad income: per-work views, ad tracking, a share percentage and payout rules (all undecided).
7. Real content: real works and texts, contact email and social links, who is behind NewLitera; a lawyer's check of
   `/syarat` and `/privasi`; credits for any found picture.
8. Test on real phones; check speed (falling leaves canvas, SVG filters); add a root `.gitignore` with `.taste-skill/`.
9. Smaller gaps: the rate limits for login, forgotten password and contact are in memory (move them to the database);
   `frontend/src/lib/nodes.ts` `findProblems` duplicates the backend copy; email confirmation at sign-up.

## 15. Words

| Indonesian | English |
| --- | --- |
| beranda | home |
| perpustakaan (digital) | library (digital) |
| publikasi / terbitkan | publication / publish |
| tentang | about |
| naskah | manuscript (a work) |
| penulis / pembaca / penerbit | writer / reader / publisher |
| cerpen / puisi | short story / poem |
| rak / laci / katalog | shelf / drawer / catalogue |
| tulisan latin | cursive handwriting (school style) |
| Baca naskah | Read the work |
| Kembalikan ke rak | Put back on the shelf |
| Masuk | Log in |

## 16. History (short)

- 2026-11-03: Read the first description. Rules for roles, payments, ads and the admin were decided in
  chat. First home page (rose engraving, drawers) built, then rejected. New mockups arrived; the
  look was rebuilt: cream paper, royal green, line art, torn-paper collage. Typing, falling leaves,
  sparkles. The magic About chapter (zoom, book, pen, light beams) was built, then simplified:
  beams and zoom removed, writing made one time and on both pages. The pen-drawn headline was added
  (Great Vibes → Cedarville Cursive → Playwrite ID).
- Library door, walk-in transition, router and the library page with shelves were built.
- 2026-11-08: Door moved before About. Font changed. This guide was written. Sections reordered to match the menu (Invite before About).
- 2026-12-23: Covers and pictures work again on localhost (the Vercel API key gate, see trap 9) and through the Vercel proxy (trap 10).
  Pictures can be dragged or moved to the cursor. Chapters and pages for Cyber Literature. The door's top panels now follow the arch
  (they were rectangles sticking out over the stone frame): `overflow: hidden` on `.door__leaf` and a curved outer corner on the first panel.
