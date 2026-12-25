# Omprengin frontend

Mobile-first web app and installable PWA for recording MBG meal-container (*ompreng*) pickup and return at one school served by one kitchen. Three roles share the same API:

- **Admin Dapur** — daily menu, nutrition, photo, production total, logistics status, read-only recap.
- **Staff Sekolah** — classes and students, own QR, scanning/requests for themselves, students, or other staff, request review, and a recap summary on the home page. The navigation shows a realtime pending-request badge on desktop and mobile.
- **Siswa** — today's menu, class distribution status, scan a staff QR to request pickup/return, request history, and profile.

## Prerequisites

- Node.js 24.12 or newer
- The backend API running (see [`../backend/README.md`](../backend/README.md))

## 1. Install

```bash
cd frontend
npm install
```

## 2. Configure the environment (optional)

Copy the example file if you want to override the defaults:

```bash
cp .env.example .env
```

| Variable | Default | Notes |
| --- | --- | --- |
| `VITE_API_URL` | `/api` | API base used by the built app. **Include the `/api` suffix**, e.g. `https://api.sekolah.id/api`. Leave empty to use the Vite dev proxy. Menu photos are served from the URL origin, not under `/api`. |
| `VITE_PROXY_API_ORIGIN` | `http://localhost:5000` | Dev-only proxy target for `/api` and `/uploads`. Never used by `npm run build`. |

Only `VITE_*` variables reach the browser. Never put secrets in them. In development the frontend proxies `/api` and `/uploads` to `VITE_PROXY_API_ORIGIN`, so `VITE_API_URL` can stay at the example value or be left unset.

## 3. Run

The API must run first (`cd ../backend && npm run dev`, port 5000).

```bash
npm run dev      # http://localhost:5173, proxies /api and /uploads to :5000
npm run lint     # oxlint
npm run build    # tsc -b && vite build → dist/
npm run preview  # serve the production build (required to test the PWA)
```

Demo accounts from the backend seed (password `Omprengin123!`): `admin`, `staff-1`…`staff-5`, `kelas-10-rpl`… (one student per class). Login accepts either username or email.

## Stack

Vite 8, React 19, TypeScript (strict), Tailwind CSS v4, React Router 7, [shadcn/ui](https://ui.shadcn.com) components (Radix primitives + `class-variance-authority`, `lucide-react`, `tw-animate-css`), Inter font (`@fontsource-variable/inter`), `qrcode` (rendering), `@zxing/browser` (camera scanning). No state-management library: data lives in feature hooks backed by a single fetch wrapper. `components.json` tracks shadcn configuration; shared UI primitives live in `src/components/ui/`.

## Structure

```
src/
  app/            router, 404
  components/     RoleShell (desktop/mobile nav with realtime request badge), AuthLayout, QuickLink, Icon, PageHeader, FormField, feedback, ui/ (shadcn)
  features/
    auth/         AuthProvider, guards, role redirects, login/register
    profile/      profile edit, avatar, password change
    menu/         Admin menu editor, MenuCard, logistics badge, today-menu hook, transaction window, API
    admin/        Admin home + recap wrapper
    staff/        Staff home + recap summary, staff directory API
    student/      Student home, scan, history, request form
    qr/           MyQrPanel, QrScanner, ScanPanel, StaffQrPage
    requests/     Staff request queue, status badge, pending-count SSE stream, shared API
    classes/      Class and student managers
    distributions/ Shared recap view, summary stats, API
  lib/            http, types, dates, labels, format, auth-storage
```

## Decisions and conventions

- **One fetch wrapper** (`lib/http.ts`): attaches the bearer token, parses JSON safely (proxy HTML error pages do not crash it), throws `ApiError` with status/details, and turns a 401 into a global session clear + `omprengin:unauthorized` event — except `/auth/change-password`, where 401 means "wrong old password".
- **Session in localStorage** (MVP trade-off): the token and user are validated on boot (shape + JWT `exp`); `/auth/me` refreshes the user on mount. This is vulnerable to XSS, so it must move to httpOnly cookies before production.
- **Dates follow Asia/Jakarta**, matching the backend: `jakartaToday()`, `formatDateLong`, `toJakartaInput`/`fromJakartaInput` (the latter appends `+07:00`). Never use `new Date().toISOString().slice(0, 10)` for "today".
- **API shapes**: request bodies are snake_case; responses are camelCase. Nutrition decimals arrive as **strings** and are formatted with `formatNumber`; `totalProduced` is a number.
- **QR**: the backend returns the raw token only once and the QR is reusable until it expires. `MyQrPanel` renders it with `qrcode`, caches the session in `sessionStorage` keyed by user + date, and silently regenerates it when it expires while the page stays open. Scanning uses `BrowserQRCodeReader` with the rear camera; a manual token input is always available as fallback. Camera access requires a secure context (HTTPS or localhost).
- **Role routing**: `RequireAuth roles=[…]` guards each shell; `RootRedirect` sends an authenticated user to `/admin`, `/staff`, or `/siswa`, and `RedirectIfAuthed` keeps logged-in users off login/register.
- **Realtime request badge**: `RoleShell` opens a server-sent event stream (`GET /api/distribution-requests/pending-count/stream`) and updates only the staff navigation badge. It reconnects on drop, and the server wakes the stream when a QR session expires, so pending counts do not stay stale.
- **Transaction window and request expiry**: pickup/return UI is gated by `transactionsOpen(menu)` (`logisticsStatus === "arrived"`). The backend rejects QR generate/validate, request create, and approve while MBG is not arrived, and pending requests become `EXPIRED` — shown as "Kedaluwarsa" — when their QR session ends or MBG leaves arrived.
- **Errors**: 403/404/409 responses are mapped to Indonesian messages at the feature level (for example, opening a QR that already authorized a request shows "Request untuk QR ini masih menunggu persetujuan."). Unexpected failures fall back to `errorMessage()`.
- **Privacy**: student request and distribution responses carry only names, never email addresses.
- **Request deadlines**: `apiFetch` aborts after 30 seconds by default so a stalled connection cannot leave a screen loading forever; menu photo uploads override this to 120 seconds.
- **Large lists**: the student manager and the staff scan picker search and page on the server (`limit`/`offset`, 100 and 50 rows) with a 300 ms debounce, so a school with thousands of students never downloads the whole directory to a phone. "Load more" discards a page that arrives after the filter changed.

## Phase status

| Fase | Scope | Status |
| --- | --- | --- |
| 0 | API contract audit per role | done |
| 1 | Scaffold, layout, API client, auth guard, login/register | done |
| 2 | Profile email, role shell, navigation, role redirect | done |
| 3 | Admin Dapur menu CRUD (upsert per date), image upload, recap | done |
| 4 | Staff Sekolah classes/students, QR generate/display, scan, requests, recap | done |
| 5 | Siswa dashboard, scan/request, history, profile | done |
| 6 | Polish: error boundary/offline banner, PWA manifest + service worker, per-role E2E, route-level code splitting | done |

## PWA

`vite-plugin-pwa` generates `manifest.webmanifest` and a Workbox service worker at build time. Icons live in `public/icons/` (regular + maskable + Apple touch). The worker precaches the app shell and hashed assets, so an installed app opens offline; `/api/` is `NetworkOnly` and `/uploads/` uses a 7-day `CacheFirst` cache for menu photos. Navigation falls back to `index.html` except for those two paths. The service worker is disabled in `npm run dev`; test it with `npm run build && npm run preview`.

Route-level `React.lazy` keeps the QR scanner out of the entry bundle: `QrScanner` (~481 kB, 126 kB gzip) loads only when a scan page opens, while `StaffQrPage` pulls `qrcode` in its own chunk.

## E2E

A headless-Chrome smoke suite covers all three roles against a running API and dev server:

```bash
# from the repo root, with backend (:5000) and frontend (:5173) running
node e2e/run.mjs
```

It logs in as the seeded `admin`, `staff-1`, and a temporary student, then verifies:

- **Admin** — home, menu page (creates today's menu only when absent), recap.
- **Staff** — home, QR generation, scanning for a student, realtime desktop request badge appearing and clearing after approval, request approval, recap summary on home.
- **Siswa** — home, scan with the staff token, pending history, staff approval, approved history, profile.

The suite creates its own class and student, creates a menu only if today has none, and removes everything it created in a `finally` block (requests, distribution logs/rows, QR sessions, student, class, owned menu). The E2E folder is developer tooling and is kept out of the submitted tree. Override `E2E_BASE_URL`, `E2E_API_URL`, `E2E_PASSWORD`, or `CHROME_PATH` when needed; a failure screenshot is written to `e2e/artifacts/failure.png`.

## Known limitations

- No unit or component tests; coverage is the per-role E2E smoke suite plus manual checks.
- The camera itself cannot be exercised in headless Chrome, so E2E submits the raw token; camera permission/error paths are only checked manually.
- The session still lives in localStorage (see above), so the PWA must not be considered production-ready for auth until cookies are used.
- The realtime badge stream is in-process: it works for a single API instance. Multiple instances would need a shared pub/sub (for example Redis) so every instance sees request changes.
