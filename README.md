# Hussayni Editor

**Hussayni** is a browser-based editor and typesetter for Arabic poems. You write poems in a simple tag-based markup, see them laid out live as A4 pages, and export them as PDF, Microsoft Word (DOCX), header slide images (PNG/JPG) or plain text. It is an installable, offline-capable PWA, and keeps your poems in a local Library that can optionally sync to the cloud.

## Key Features

1. **Simple Arabic markup**: `H` (header), `B` (body), `F` (footer line under a body) and `P` (page break) tags. Blocks can span several lines.
2. **Live A4 preview**: pages are laid out from real browser measurements. The whole poem uses one consistent font size: the largest, between your minimum and maximum font size settings, at which its pages fit.
3. **Two output modes**:
   - **P (Poem)**: paginated A4 pages.
   - **H (Header)**: 1920×1080 slides, one for each header, in a dark or light theme.
4. **Exports**:
   - PDF through the browser's print dialog
   - Word documents built in the browser
   - PNG/JPG header slides
   - the raw `.txt` markup
5. **Page footers**: an optional Hijri year on the left (defaults to the current Hijri year), poet name on the right, page numbers in the centre, adjustable footer size, and Western or Arabic-Indic digits.
6. **Editor helpers**:
   - line numbers and colour-coded H/B/F/P lines (can be turned off in Settings)
   - a live compilation log: click an error to jump to its line
   - on desktop, click any line in the preview to find it in the editor
7. **Library**: save poems with metadata (poet, year, occasion, person, date, event) as Saved or Drafts. A Recently Deleted bin keeps poems for 30 days.
8. **Storage and backup**:
   - the poem you're working on autosaves to `localStorage`
   - the Library is stored in IndexedDB using RxDB
   - JSON backup and restore, with a configurable backup reminder
   - optional cloud sync with Google sign-in through Appwrite
9. **Themes**: Slate, Warm Sepia, Cosmic Dark and Monochrome.

### Keyboard shortcuts (desktop)

| Shortcut | Action |
| --- | --- |
| `Ctrl`/`Cmd` + `S` | Save the poem to the Library |
| `Ctrl`/`Cmd` + `P` | Print / save as PDF (opens export options in Header mode) |

---

## Markup Syntax Guide

| Tag | Meaning |
| --- | --- |
| `H` | Header shown at the top of the page. It stays in effect until the next `H`. |
| `B` | Body block: a verse or paragraph. |
| `F` | Footer line belonging to the body before it (every `B` needs an `F`). |
| `P` | On a line by itself, forces a page break. |

Write each tag on its own line, with its text on the following line(s):

```markup
H
بسم الله الرحمن الرحيم
B
الحمد لله رب العالمين، الرحمن الرحيم،
ملك يوم الدين
F
سورة الفاتحة

P

H
بسم الله الرحمن الرحيم
B
قل هو الله أحد، الله الصمد، لم يلد ولم يولد، ولم يكن له كفوا أحد.
F
سورة الإخلاص
```

For compatibility with older poems, the single-line form `TAG = text` (for example `F = سورة الفاتحة`) is still accepted, but the format above is the recommended one.

## Validation & Errors

The compilation log under the editor updates as you type and shows the line number of each problem. Click an entry to jump to that line. It reports:
- Text outside any `H`, `B` or `F` block
- A body without a following `F` (also before a page break or at the end of the document)
- An `F` without a preceding `B`
- Empty header, body or footer text
- A section with no header
- Lines too wide for the page even at the minimum font size

---

## Local Development

### Prerequisites

Node.js 18 or newer.

### Setup and running

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Run the development server**:
   ```bash
   npm run dev
   ```
   Then open `http://localhost:3000`.
3. **Type-check**:
   ```bash
   npm run lint
   ```
4. **Build for production**:
   ```bash
   npm run build
   ```
   The output goes to `dist/`. It's a static site, so you can upload `dist/` to any static host.

### Cloud sync (optional)

Sync stays disabled until these variables are set in a `.env` file:

```
VITE_APPWRITE_ENDPOINT=
VITE_APPWRITE_PROJECT_ID=
VITE_APPWRITE_DATABASE_ID=
VITE_APPWRITE_COLLECTION_ID=
```

You need an Appwrite project with Google enabled as an OAuth2 provider, a database, and a `poems` collection matching `PoemDoc` in `src/utils/db.ts`. Each synced poem carries its owner's `userId`. Per-user document permissions need a server-side Appwrite Function, which isn't included in this repository.

### Project layout

| Path | Contents |
| --- | --- |
| `src/App.tsx` | App state, handlers and page layout |
| `src/components/` | Header, editor, toolbars, settings drawer, dialogs and Library screens |
| `src/lazyComponents.ts` | Screens and dialogs that load on first use |
| `src/utils/parser.ts` | Markup parsing and validation |
| `src/utils/paginator.ts` | Measurement-based A4 pagination |
| `src/utils/renderer.tsx` | A4 page and header-slide rendering |
| `src/utils/docxGenerator.ts` | Word export (loaded on demand) |
| `src/utils/db.ts`, `appwriteSync.ts` | Local Library database and cloud sync |
