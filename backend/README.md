# Omprengin API

REST API for the Omprengin MVP: one kitchen, one school, daily menus, QR sessions, and container pickup and return tracking.

## Requirements

- Node.js 24.12 or newer
- PostgreSQL available through `DATABASE_URL` in `.env`

## Run locally

1. Copy `.env.example` to `.env`, replace `YOUR_POSTGRES_PASSWORD` in `DATABASE_URL` with the PostgreSQL password, and set `JWT_SECRET`. URL-encode reserved characters such as `@`, `:`, `/`, or `#` in the password.
2. Install dependencies: `npm install`
3. Apply the migrations: `npm run db:migrate`
4. Start the server: `npm run dev`

`npm run dev` runs `prisma generate` first so the generated Prisma Client is available before the server starts.

The server listens at `http://localhost:5000`. `GET /api/health` does not require authentication.

Interactive API documentation and requests are available at `http://localhost:5000/api-docs`. The OpenAPI document is available at `http://localhost:5000/api-docs/openapi.json`. Use **Authorize** in Swagger UI and enter a JWT to try protected endpoints.

## Create operational accounts

Public registration creates meal recipients only: students, teachers, and staff. Create supervisor and kitchen administrator accounts with the local command so users cannot assign themselves elevated roles. Set `NEW_USER_NAME`, `NEW_USER_EMAIL`, `NEW_USER_PASSWORD`, and `NEW_USER_ROLE` (`supervisor` or `kitchen_admin`), then run `npm run user:create`.

Students register with `POST /api/auth/register` using `name`, `email`, `password`, and `class_id` (create classes first through the supervisor API or Prisma Studio). Teachers and staff register with `role: "teacher"` or `role: "staff"` and no `class_id`; they have no class and record one container for themselves per day.

## Endpoints

All endpoints except health, registration, login, and class listing require `Authorization: Bearer <JWT>`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check |
| GET | `/api/classes` | Public | List classes for registration |
| POST | `/api/classes` | `supervisor` | Create a class and set its capacity |
| GET | `/api/enrollments?class_id=1` | `supervisor` | List active students in a class |
| POST | `/api/enrollments/promote` | `supervisor` | Move a student to another class |
| POST | `/api/auth/register` | Public | Create a student account and enrollment |
| POST | `/api/auth/login` | Public | Authenticate and issue a JWT |
| GET | `/api/auth/me` | Authenticated | Get the current account profile |
| GET | `/api/menus/today` | Authenticated | Get today's menu and food safety information |
| POST | `/api/menus` | `kitchen_admin` | Create or update a menu |
| POST | `/api/menus/:id/image` | `kitchen_admin` | Upload or replace the menu photo (`multipart/form-data`, field `image`) |
| DELETE | `/api/menus/:id/image` | `kitchen_admin` | Remove the menu photo |
| PATCH | `/api/menus/:id/logistics` | `kitchen_admin`, `supervisor` | Update menu logistics status |
| POST | `/api/qr/generate` | `supervisor` | Create a pickup or return QR session |
| GET | `/api/distributions/my-class` | `student` | Get today's class distribution and logs |
| GET | `/api/distributions/mine` | `teacher`, `staff` | Get today's personal distribution and logs |
| POST | `/api/distributions/claim` | `student`, `teacher`, `staff` | Record a container pickup |
| POST | `/api/distributions/return` | `student`, `teacher`, `staff` | Record a container return |
| POST | `/api/distributions/close-day` | `supervisor` | Flag classes with missing containers as `DISCREPANCY` |
| GET | `/api/admin/recap?date=YYYY-MM-DD` | `kitchen_admin`, `supervisor` | Get the school distribution recap |

Example QR request: `{ "type": "PICKUP" }` or `{ "type": "RETURN" }`.

Example pickup or return request: `{ "qr_token": "...", "quantity": 12 }`. `distribution_id` is optional; the API creates a distribution for the class and menu date when it is omitted. There is one distribution per class per day, plus one personal distribution per teacher or staff member per day (capacity 1). Pickups are blocked when the total reaches `student_capacity` and once any return has been recorded. Validation and writes run in one transaction that locks the class's distribution row (`SELECT ... FOR UPDATE`), so concurrent requests cannot exceed class capacity.

Return status is `PARTIALLY_RETURNED` until every container is back (`RETURNED`). A supervisor calls `POST /api/distributions/close-day` at the end of the day to mark remaining shortfalls as `DISCREPANCY`; a later return that settles the total still changes it to `RETURNED`.

The raw QR token is returned only when the session is created; the database stores its SHA-256 hash. Creating a new session for the same date and type expires the previous active session.

## Menu images

`POST /api/menus/:id/image` accepts one JPEG, PNG, or WebP file up to 5 MB in the `image` form field. The server checks the real file content with `sharp` (the client MIME type is only a first filter), re-encodes it to WebP with a maximum of 1200 px per side, and drops all metadata, including EXIF/GPS. A typical phone photo becomes about 100–200 KB. Files are saved under `UPLOAD_DIR` (default `backend/uploads/`) with random names. `image_url` stores only the public path (`/uploads/menus/<random>.webp`), and the old file is deleted when the image is replaced or removed. `/uploads` is served with `Cache-Control: immutable` and `Cross-Origin-Resource-Policy: cross-origin`, so the PWA can display images from another origin by prefixing the API base URL.

`POST /api/menus` without `image_url` keeps the current image; `null` removes it; a URL replaces it with an externally hosted image.

> On hosts with an ephemeral disk (for example Render free or Railway without a volume), uploaded files disappear on redeploy. Mount a persistent volume at `UPLOAD_DIR`, or move storage to object storage (Cloudflare R2, Supabase Storage) by replacing `src/utils/menu-images.js`.

## Security

- Passwords are hashed with Node's native `crypto.scrypt` (runs on the thread pool, so logins do not block other requests).
- Login is rate limited per IP + email (10 failed attempts per 15 minutes); registration per IP; the whole API has a broad per-IP limit. Set `TRUST_PROXY` when running behind a reverse proxy so the real client IP is used.
- `helmet` sets security headers. Swagger UI is disabled when `NODE_ENV=production` unless `API_DOCS=true`.
- Environment variables are validated at startup in `src/config/env.js`.

## Schema notes

The Prisma schema is in `prisma/schema.prisma`. The single-school scope does not use a `schools` table or `school_id` columns. `distribution_logs` stores `qr_session_id` to audit which QR session was used. Class `student_capacity` is the pickup limit; the API does not record attendance. A partial unique index guarantees at most one `ACTIVE` enrollment per student, and `CHECK` constraints enforce non-negative totals, `total_returned <= total_picked_up`, that each distribution belongs to exactly one class or one user, and that personal distributions never exceed one container.
