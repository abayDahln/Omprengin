# Omprengin API

REST API for the Omprengin MVP: one kitchen, one school, daily menus, per-staff QR sessions, and approval-based container pickup and return tracking. Pickup and return are open only while the day's MBG status is `ARRIVED`.

## Requirements

- Node.js 24.12 or newer
- PostgreSQL available through `DATABASE_URL` in `.env`

## Run locally

1. Copy `.env.example` to `.env`, replace `YOUR_POSTGRES_PASSWORD` in `DATABASE_URL` with the PostgreSQL password, and set `JWT_SECRET`. URL-encode reserved characters such as `@`, `:`, `/`, or `#` in the password.
2. Install dependencies: `npm install`.
3. Apply the migrations: `npm run db:deploy`.
4. Insert the 21 classes, 1 Admin Dapur, 5 Staff Sekolah, and 21 demo students: `npm run db:seed`.
5. Start the server: `npm run dev`.

`npm run dev` runs `prisma generate` first so the generated Prisma Client is available before the server starts.

The server listens at `http://localhost:5000`. `GET /api/health` (liveness) and `GET /api/health/ready` (also checks PostgreSQL) do not require authentication. Interactive API documentation is at `http://localhost:5000/swagger`.

## Roles

| Role | Can do |
| --- | --- |
| `ADMIN_DAPUR` | Manage the menu, total MBG, photo, and logistics status. Cannot request or receive MBG. |
| `STAFF_SEKOLAH` | Manage classes and students, generate their own QR, scan for students/other staff, review requests for their own QR, and see the recap. |
| `SISWA` | Request pickup/return for their own class, view their class distribution, and change their own password. |

Public registration creates **SISWA** accounts only, requires a unique `username` and an existing `class_id`, and does not collect an email. There is no public staff/admin registration and no staff-management API. Staff and Admin Dapur accounts are created with the seed or `npm run user:create`.

Users can log in with either their username or email. Email is optional and is only added, changed, or removed from the authenticated profile (`PATCH /api/auth/me`).

## Demo data and accounts

`npm run db:seed` is idempotent. It creates:

- 21 classes (grades 10–12: RPL, BR, BD, MP, ML, AKL 1, AKL 2) with capacity 36.
- 1 Admin Dapur.
- 5 Staff Sekolah accounts.
- 21 demo student accounts, one per class. Staff can add more students through the API.

| Role | Username | Email | Password |
| --- | --- | --- | --- |
| `ADMIN_DAPUR` | `admin` | `admin@omprengin.local` | `Omprengin123!` |
| `STAFF_SEKOLAH` | `staff-1` … `staff-5` | `staff-1@omprengin.local` … `staff-5@omprengin.local` | `Omprengin123!` |
| `SISWA` (10 RPL) | `kelas-10-rpl` | `kelas-10-rpl@omprengin.local` | `Omprengin123!` |
| `SISWA` (12 AKL 2) | `kelas-12-akl-2` | `kelas-12-akl-2@omprengin.local` | `Omprengin123!` |

Student usernames follow `kelas-<class-name>` and emails follow `kelas-<class-name>@omprengin.local` (spaces become hyphens). Demo passwords are for local development only; change or remove them before deploying.

## Create accounts

Passwords must be 8–128 characters. `NEW_USER_USERNAME` is required. `NEW_USER_EMAIL` is optional for initial provisioning; after the account exists, email changes go through `PATCH /api/auth/me`. Create accounts locally:

```bash
# Admin Dapur: menu, total MBG, photo, logistics
NEW_USER_NAME="Admin Dapur 2" NEW_USER_USERNAME="admin2" NEW_USER_EMAIL="admin2@sekolah.id" \
NEW_USER_PASSWORD="password-kuat" NEW_USER_ROLE=admin_dapur npm run user:create

# Staff Sekolah: classes, students, QR, requests, recap
NEW_USER_NAME="Staff 6" NEW_USER_USERNAME="staff-6" \
NEW_USER_PASSWORD="password-kuat" NEW_USER_ROLE=staff_sekolah npm run user:create

# Student: class_id from GET /api/classes; email can be omitted
NEW_USER_NAME="Siswa 10 RPL" NEW_USER_USERNAME="siswa-10-rpl" \
NEW_USER_PASSWORD="password-kuat" NEW_USER_ROLE=siswa NEW_USER_CLASS_ID=1 npm run user:create
```

## Login

Send `identifier` with either the username or the email:

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"admin","password":"Omprengin123!"}'
```

`identifier` accepts either a username or an email address. For compatibility, the API also accepts a `username` or `email` field instead, but only one identifier is allowed per request.

## Profile email

Email is not part of registration and is not editable by staff. Any logged-in user can add, change, or clear their own email:

```bash
curl -X PATCH http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@sekolah.id"}'
```

Send `null` or `""` to remove the email. Emails must be unique when present.

## Endpoints

All endpoints except health, registration, login, the class list, and today's menu require `Authorization: Bearer <JWT>`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Register a student with a username and existing `class_id` |
| POST | `/api/auth/login` | Public | Authenticate with username or email and issue a JWT |
| GET | `/api/auth/me` | Authenticated | Get the current account profile |
| PATCH | `/api/auth/me` | Authenticated | Add, change, or remove the account email |
| POST | `/api/auth/change-password` | Authenticated | Change the password and revoke all old tokens |
| POST | `/api/auth/logout` | Authenticated | Revoke all tokens for the account |
| GET | `/api/classes` | Public | List existing classes (used by registration) |
| POST | `/api/classes` | Staff | Create a class |
| PATCH | `/api/classes/:id` | Staff | Update a class name or capacity |
| GET | `/api/students?class_id=&q=&limit=&offset=` | Staff | List students (paginated, returns `total`) |
| GET | `/api/students/:id` | Staff | Get a student |
| POST | `/api/students` | Staff | Create a student account |
| PATCH | `/api/students/:id` | Staff | Update a student or reset the password (email is not editable by staff) |
| GET | `/api/staff?q=&limit=&offset=` | Staff | List Staff Sekolah accounts (paginated, used when scanning for another staff member) |
| GET | `/api/menus/today` | Public | Get today's menu, photo, nutrition, and logistics status |
| GET | `/api/menus?date=YYYY-MM-DD` | Admin Dapur | Get the menu for one date (editor) |
| POST | `/api/menus` | Admin Dapur | Create or update a menu |
| POST | `/api/menus/:id/image` | Admin Dapur | Upload or replace the menu photo (`multipart/form-data`, field `image`) |
| DELETE | `/api/menus/:id/image` | Admin Dapur | Remove the menu photo |
| PATCH | `/api/menus/:id/logistics` | Admin Dapur | Update the menu logistics status |
| DELETE | `/api/menus/:id` | Admin Dapur | Soft-delete a menu (hidden from reads; kept for history) |
| POST | `/api/qr/generate` | Staff | Create this staff member's pickup or return QR |
| POST | `/api/distribution-requests` | Student/Staff | Create a pending pickup or return request |
| GET | `/api/distribution-requests` | Staff | List requests for QR sessions generated by this staff member |
| GET | `/api/distribution-requests/mine` | Student/Staff | List the current account's requests |
| GET | `/api/distribution-requests/pending-count` | Staff | Today's pending request count for the navigation badge |
| GET | `/api/distribution-requests/pending-count/stream` | Staff | SSE stream of that pending count |
| POST | `/api/distribution-requests/:id/approve` | QR generator | Approve a request and write the distribution |
| POST | `/api/distribution-requests/:id/reject` | QR generator | Reject a request with a reason |
| GET | `/api/distributions/my-class` | Student | Get the student's class distribution for today |
| GET | `/api/distributions/recap?date=YYYY-MM-DD` | Staff, Admin Dapur | Get the school recap, including staff meals |

There is no delete endpoint for classes or students.

## Distribution flow

1. Admin Dapur creates the daily menu and sets `total_produced`.
2. A Staff Sekolah member generates a `PICKUP` or `RETURN` QR. Each staff member has one active QR per date and type; generating a new one expires only that staff member's previous QR.
3. A student scans the QR and posts `{ "qr_token": "...", "quantity": 12 }`. A staff member can scan for a student or another staff member by adding `requester_id`.
4. The request becomes `PENDING` and appears only in the queue of the staff member who generated that QR. A recipient can have only one pending request per QR; a partial unique index enforces this even when two submissions race. Pending requests automatically become `EXPIRED` when their QR session expires or when MBG is no longer `ARRIVED`.
5. Only that staff member can approve or reject. Approval writes the distribution and its audit log.

Pickup and return transactions are only open while the day's menu `logistics_status` is `ARRIVED`. QR generation, QR validation, request creation, and approval are rejected otherwise. When the status leaves `ARRIVED`, active QR sessions are expired and any `PENDING` request for that date becomes `EXPIRED`.

Staff rules:

- A staff member cannot scan for themselves.
- A staff member cannot use their own QR for their own meal. Staff A must use a QR generated by Staff B; Staff B can scan and approve.
- A staff meal always has quantity 1 and counts toward the daily total.
- Admin Dapur cannot request or receive MBG.

## Request badge stream

The staff navigation badge is driven by two small endpoints, both restricted to `STAFF_SEKOLAH`:

- `GET /api/distribution-requests/pending-count` returns `{ "count": n }` for today's pending requests generated by that staff member.
- `GET /api/distribution-requests/pending-count/stream` streams only that count as server-sent events (`data: n` frames). The server pushes a frame when a request is created, approved, rejected, its QR is replaced or expires, or MBG leaves `ARRIVED`.

The stream is in-process: it covers one API instance. Multiple instances would need shared pub/sub for cross-instance updates.

## Hard cap and concurrency

`DailyMenu.total_produced` is the hard cap for all pickups on that date, including staff meals. Approval runs in one transaction that locks:

- the request row, so it cannot be reviewed twice;
- the `daily_menus` row, so concurrent approvals for the same date serialize;
- the class or staff distribution row.

The approval checks both the class capacity (or 1 for staff) and the daily total. Admin Dapur cannot lower `total_produced` below the quantity already picked up. Staff cannot lower a class capacity below the quantity already picked up today.

## Menu payload

`POST /api/menus` creates or updates the menu for a date. `menu_items` is an ordered list of dishes, and nutrition is recorded once for the whole portion.

```json
{
  "date": "2026-12-07",
  "menu_items": ["Nasi Putih", "Ayam Saus Mentega", "Tempe Goreng", "Tumis Buncis", "Anggur"],
  "total_produced": 1347,
  "calories": 675.39,
  "protein": 20.77,
  "carbohydrates": 49.18,
  "fat": 45.33,
  "fiber": 1.55,
  "safe_until": "2026-12-07T13:00:00+07:00"
}
```

- `calories` is energy in kcal; `protein`, `carbohydrates`, `fat`, and `fiber` are grams.
- `menu_items` is stored as a PostgreSQL `text[]`; the array order is the display order.
- `image_url` is optional: omit it to keep the current photo, send `null` to remove it, or send a URL to replace it.
- `logistics_status` is optional: `no_activity`, `cooking`, `in_transit`, `arrived`, or `containers_returned`.

## Menu images

`POST /api/menus/:id/image` accepts one JPEG, PNG, or WebP file up to 5 MB in the `image` form field. The server checks the real file content with `sharp` (the client MIME type is only a first filter), re-encodes it to WebP with a maximum of 1200 px per side, and drops all metadata, including EXIF/GPS. A typical phone photo becomes about 100–200 KB. Files are saved under `UPLOAD_DIR` (default `backend/uploads/`) with random names. `image_url` stores only the public path (`/uploads/menus/<random>.webp`), and the old file is deleted when the image is replaced or removed. `/uploads` is served with `Cache-Control: immutable` and `Cross-Origin-Resource-Policy: cross-origin`, so the PWA can display images from another origin by prefixing the API base URL.

> On hosts with an ephemeral disk (for example Render free or Railway without a volume), uploaded files disappear on redeploy. Mount a persistent volume at `UPLOAD_DIR`, or move storage to object storage (Cloudflare R2, Supabase Storage) by replacing `src/utils/menu-images.js`.

## Security

- Passwords are 8–128 characters and hashed with Node's native `crypto.scrypt` (runs on the thread pool, so logins do not block other requests). Old hashes are automatically upgraded on successful login.
- Usernames are 3–30 characters: lowercase letters, numbers, dots, underscores, or hyphens, starting and ending with a letter or number. Email is optional, must be unique when present, and is managed from `PATCH /api/auth/me`.
- Public student registration is rate limited per IP (300 accounts per hour), which still allows a whole class on one school network. Login is rate limited per IP + username/email (10 failed attempts per 15 minutes) and per IP (50 failed attempts per 15 minutes). The whole API is limited to 600 requests per minute per bearer token (or per IP for anonymous requests), so many students behind one school NAT do not share a single bucket. Set `TRUST_PROXY` when running behind a reverse proxy so the real client IP is used.
- JWTs expire after 8 hours and carry a token version. `POST /api/auth/change-password` and `POST /api/auth/logout` increment that version, so every previously issued token is rejected immediately. A staff password reset also revokes the student's old tokens.
- `helmet` sets security headers. Unauthorized responses include `WWW-Authenticate: Bearer`. Swagger UI is disabled when `NODE_ENV=production` unless `API_DOCS=true`.
- Environment variables are validated at startup in `src/config/env.js`; production refuses the example `JWT_SECRET` placeholder. Responses are gzip-compressed when the client supports it, and authenticated responses are sent with `Cache-Control: no-store`.
- `DATABASE_POOL_MAX` (default 10) caps PostgreSQL connections per API process. Set it so `instances × DATABASE_POOL_MAX` stays below the database's `max_connections`.

## Schema notes

The Prisma schema is in `prisma/schema.prisma`. The single-school scope does not use a `schools` table or `school_id` columns.

- `users.class_id` is not unique: many students can belong to one class. Students must have a class; Staff Sekolah and Admin Dapur must not.
- `distributions` belongs to exactly one class or one staff user. A class distribution is unique per class per day and capped at `student_capacity`; a staff distribution is unique per user per day and capped at 1.
- `distribution_requests` stores the requester, class snapshot, scanner, quantity, QR session, reviewer, status, and rejection reason. Status is `PENDING`, `APPROVED`, `REJECTED`, or `EXPIRED`; pending requests are moved to `EXPIRED` automatically when their QR session ends or MBG leaves `ARRIVED`.
- `distribution_logs.request_id` links an approved request to the distribution log it produced.
- QR sessions are unique in practice per `generated_by + date + type`; the API expires only the same staff member's previous active session.
- `CHECK` constraints enforce non-negative totals, `total_returned <= total_picked_up`, positive quantities, exactly one distribution owner, a staff maximum of 1, and the role/class relationship.
