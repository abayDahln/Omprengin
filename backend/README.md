# Omprengin API

REST API for Omprengin: daily MBG menus, staff QR sessions, and approval-based pickup and return of meal containers (*ompreng*) at one school served by one kitchen. Pickup and return only work while the day's logistics status is `arrived`.

## Prerequisites

- Node.js 24.12 or newer (`node --version`)
- PostgreSQL 14 or newer, with a database you can connect to
- npm (bundled with Node.js)

## 1. Install

```bash
cd backend
npm install
```

## 2. Configure the environment

Copy the example file and edit it:

```bash
cp .env.example .env
```

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | — | `postgresql://USER:PASSWORD@HOST:5432/omprengin_db?schema=public`. URL-encode reserved characters in the password (`@` → `%40`, `:` → `%3A`, `/` → `%2F`, `#` → `%23`). |
| `JWT_SECRET` | yes | — | Random string of at least 32 characters. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`. |
| `JWT_EXPIRES_IN` | no | `30d` | Login token lifetime (`12h`, `30d`, `4w`). |
| `HOST` | no | `localhost` | Bind address. |
| `PORT` | no | `5000` | API port. |
| `CORS_ORIGIN` | no | — | Comma-separated allowed origins, e.g. `http://localhost:5173`. |
| `QR_SESSION_TTL_MINUTES` | no | `3` | How long a generated QR stays valid. |
| `TRUST_PROXY` | no | `0` | Number of reverse proxies in front of the API (set `1` behind Nginx/Cloudflare). |
| `UPLOAD_DIR` | no | `uploads` | Where menu photos and avatars are stored, relative to `backend/`. |
| `DATABASE_POOL_MAX` | no | `10` | PostgreSQL connections per API process. |
| `API_DOCS` | no | on outside production | Set `false` to disable Swagger UI. |

`.env` must never be committed; only `.env.example` is tracked.

## 3. Set up the database

Create an empty database first (for example `createdb omprengin_db` or via pgAdmin), then apply the migrations:

```bash
npm run db:deploy
```

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm run prisma:generate` | Regenerate the Prisma Client (also runs automatically before `npm run dev`). |
| `npm run db:migrate` | Create/apply a migration while developing the schema. |
| `npm run db:deploy` | Apply pending migrations (used in production). |
| `npm run db:studio` | Open Prisma Studio to inspect data. |

## 4. Seed demo data

```bash
npm run db:seed
```

This is idempotent and creates 21 classes, 1 Admin Dapur, 5 Staff Sekolah, and one demo student per class.

Optional richer datasets:

| Command | Contents |
| --- | --- |
| `npm run db:seed:users` | Admin, 8 named staff, and named demo students spread across the 21 classes (password `12345678`). |
| `npm run db:seed:menu` | 21 classes plus 12 daily menus around the current date. |
| `npm run db:seed:distributions` | Past-day distributions, requests, and logs (run after the two above). |
| `npm run db:seed:transactions` | A longer generated history (weekdays only). |

## 5. Run

```bash
npm run dev     # node --watch, regenerates Prisma Client first
npm start       # plain production start
```

The server listens on `http://localhost:5000`.

- Liveness: `GET http://localhost:5000/api/health`
- Readiness (also checks PostgreSQL): `GET http://localhost:5000/api/health/ready`
- Interactive API docs (Swagger UI): `http://localhost:5000/swagger`

`GET /swagger/openapi.json` returns the spec and requires no authentication.

## Demo accounts

`npm run db:seed` creates these (password `Omprengin123!`):

| Role | Username | Email |
| --- | --- | --- |
| Admin Dapur | `admin` | `admin@omprengin.local` |
| Staff Sekolah | `staff-1` … `staff-5` | `staff-1@omprengin.local` … |
| Siswa | `kelas-10-rpl` (pattern `kelas-<class>`) | `kelas-10-rpl@omprengin.local` |

`npm run db:seed:users` uses password `12345678` with shorter usernames (`admin`, `wawan`, `andi`, …).

To create a single account, including staff or admin:

```bash
npm run user:create
```

## Roles and rules

- **Admin Dapur** — manages the daily menu, nutrition, photo, total produced, safe-to-eat deadline, and logistics status; reads the recap. Cannot request or receive meals.
- **Staff Sekolah** — manages classes and students (create/edit, no delete), generates their own QR, submits requests for themselves or other students/staff, reviews requests created from their own QR, and reads the recap.
- **Siswa** — public self-registration only (class must exist; no staff/admin registration), scans a staff QR to request pickup/return, views class distribution and request history.

Request rules:

- Pickup and return are only open while `logisticsStatus` is `ARRIVED`. Leaving `ARRIVED` closes active QR sessions and expires pending requests.
- `POST /api/qr/generate` creates one QR per staff per day, valid for `QR_SESSION_TTL_MINUTES`. Generating a new QR expires the previous active one. The token is returned once and stored as a SHA-256 hash.
- A QR is **not** single-use: it can serve several recipients until it expires. The database enforces one pending request per QR per recipient.
- Request approval locks the menu, class, and distribution rows, then checks capacity:
  - student pickup: capped by the class `student_capacity` and closed once returns start;
  - staff pickup: no per-person limit, capped by the day's total produced;
  - total pickups for the day can never exceed `total_produced`;
  - returns cannot exceed what was picked up.

Student-facing responses never include email addresses; staff and admin responses keep contact details.

## Endpoints

All routes are prefixed with `/api`. Except for health, student registration, login, the class list, and today's menu, every route requires `Authorization: Bearer <token>`.

**Auth** (`/auth`)

| Method | Path | Access |
| --- | --- | --- |
| POST | `/register` | public (students only) |
| POST | `/login` | public |
| GET | `/me` | authenticated |
| PATCH | `/me` | authenticated |
| POST | `/me/avatar` | authenticated (multipart `image`, ≤ 5 MB, JPEG/PNG/WebP) |
| DELETE | `/me/avatar` | authenticated |
| POST | `/change-password` | authenticated |
| POST | `/logout` | authenticated (revokes existing tokens) |

**Classes** (`/classes`)

| Method | Path | Access |
| --- | --- | --- |
| GET | `/` | public |
| POST | `/` | Staff Sekolah |
| PATCH | `/:id` | Staff Sekolah |

**Menus** (`/menus`)

| Method | Path | Access |
| --- | --- | --- |
| GET | `/today` | public |
| GET | `/` | Admin Dapur (`?date=YYYY-MM-DD`) |
| GET | `/history` | Admin Dapur (`from`, `to`, `limit`) |
| POST | `/` | Admin Dapur (upsert by date) |
| PATCH | `/:id/logistics` | Admin Dapur |
| POST | `/:id/image` | Admin Dapur (multipart `image`, ≤ 5 MB) |
| DELETE | `/:id/image` | Admin Dapur |
| DELETE | `/:id` | Admin Dapur (soft delete) |

**QR** (`/qr`)

| Method | Path | Access |
| --- | --- | --- |
| POST | `/generate` | Staff Sekolah |
| POST | `/validate` | Siswa, Staff Sekolah |

**Distribution requests** (`/distribution-requests`)

| Method | Path | Access |
| --- | --- | --- |
| POST | `/` | Siswa, Staff Sekolah |
| GET | `/` | Staff Sekolah (queue for their own QR) |
| GET | `/mine` | Siswa, Staff Sekolah |
| GET | `/my-status` | Staff Sekolah |
| GET | `/class` | Siswa |
| GET | `/pending-count` | Staff Sekolah |
| GET | `/pending-count/stream` | Staff Sekolah (SSE) |
| POST | `/:id/approve` | Staff Sekolah (QR owner) |
| POST | `/:id/reject` | Staff Sekolah (QR owner) |

**Distributions** (`/distributions`)

| Method | Path | Access |
| --- | --- | --- |
| GET | `/my-class` | Siswa |
| GET | `/recap` | Staff Sekolah, Admin Dapur (`date`, `class_id`) |

**Students** (`/students`)

| Method | Path | Access |
| --- | --- | --- |
| GET | `/` | Staff Sekolah (`class_id`, `q`, `limit`, `offset`) |
| GET | `/:id` | Staff Sekolah |
| POST | `/` | Staff Sekolah |
| PATCH | `/:id` | Staff Sekolah |

**Staff** (`/staff`)

| Method | Path | Access |
| --- | --- | --- |
| GET | `/` | Staff Sekolah (`q`, `limit`, `offset`); excludes Admin Dapur |

**Health**

| Method | Path | Access |
| --- | --- | --- |
| GET | `/api/health` | public |
| GET | `/api/health/ready` | public |

## Security notes

- Passwords are hashed with scrypt (OWASP profile) and upgraded on login when the parameters change.
- JWT is signed with HS256 and carries a token version, so change-password and logout revoke earlier tokens immediately.
- Rate limits: whole-API (per hashed token or IP), registration per IP, and two login limits.
- Uploaded images are re-encoded by `sharp` to bounded WebP with metadata (EXIF/GPS) stripped. Uploads never keep the original file.
- `helmet` sets security headers; authenticated responses are sent with `Cache-Control: no-store`.

## Production checklist

- Set `NODE_ENV=production` and a real `JWT_SECRET`.
- Set `CORS_ORIGIN` to the frontend origin and `TRUST_PROXY=1` when behind a proxy.
- Run `npm run db:deploy` on every release.
- Keep `UPLOAD_DIR` on persistent storage; it is excluded from Git.
- Ensure `instances × DATABASE_POOL_MAX` stays below PostgreSQL `max_connections`.

## Data model

Defined in `prisma/schema.prisma`:

- `User` — id, name, unique lowercased `username`, optional unique `email`, `avatarUrl`, `passwordHash`, `role` (`ADMIN_DAPUR` | `STAFF_SEKOLAH` | `SISWA`), `tokenVersion`, optional `classId`.
- `Class` — id, unique `name`, `studentCapacity`.
- `DailyMenu` — unique `date`, `menuItems`, nutrition, `totalProduced`, `safeUntil`, `logisticsStatus`, `imageUrl`, `createdBy`, `deletedAt` (soft delete).
- `QrSession` — `generatedBy`, `date`, unique hashed `qrToken`, `expiresAt`.
- `DistributionRequest` — `qrSessionId`, `requesterId`, `scannedById`, `classId`, `type` (`PICKUP` | `RETURN`), `quantity`, `status` (`PENDING` | `APPROVED` | `REJECTED` | `EXPIRED`), `reviewedById`, `rejectionReason`.
- `Distribution` — one per class per day or one per staff per day: `totalPickedUp`, `totalReturned`, `status`.
- `DistributionLog` — audit trail: `actionType`, `quantity`, `recordedAt`.

All schemas live in one PostgreSQL database, so multi-instance deployments share locks and rate-limit data correctly.

## Project layout

```
src/
  app.js            Express app and route wiring
  server.js         HTTP server and graceful shutdown
  config/           env validation, Prisma client
  middleware/       auth, error handling, rate limiting
  modules/          feature folders (routes + service)
  utils/            shared helpers (date, password, images, domain)
  docs/openapi.yaml Swagger source
  scripts/          seed and account-creation scripts
prisma/
  schema.prisma     data model
  migrations/       SQL migrations
```
