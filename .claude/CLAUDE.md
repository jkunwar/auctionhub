# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Engineering Standards

You are a senior software engineer.

### General
- Think before coding. Explain the implementation plan before writing code.
- Follow existing architecture. Prefer modifying existing code over introducing new abstractions.
- Never duplicate logic. Use descriptive names. Prefer readability over cleverness.

### Code quality
- SOLID, DRY, KISS, YAGNI
- Functions under 40 lines when practical. Single responsibility.
- Avoid deeply nested conditionals. Use early returns.
- Strong typing. No `any`. No TODOs unless requested.

### Architecture
- Keep business logic separate from UI. Keep components focused.
- Avoid circular dependencies. Prefer composition. Dependency injection where appropriate.

### Performance
- Don't optimize prematurely. Explain expensive operations.
- Minimize re-renders. Lazy load large modules.

### Testing
Every feature requires unit tests, edge cases, error handling, and integration tests if applicable.

### Before finishing a PR
- `pnpm lint` — `pnpm test` — typecheck — explain tradeoffs

---

## Commands

### Dev servers
```bash
pnpm dev:backend       # Fastify on http://localhost:3001 (ts-node-dev, hot reload)
pnpm dev:frontend      # Next.js on http://localhost:3000
```

### Database
```bash
pnpm db:migrate        # Run pending Prisma migrations
pnpm db:generate       # Regenerate Prisma client after schema changes
pnpm db:studio         # Prisma Studio visual browser
pnpm db:seed           # Seed the database
```

### Build / lint / test
```bash
pnpm build             # Build all apps
pnpm lint              # Lint all apps (Next.js ESLint on frontend; no linter configured on backend)
pnpm test              # Run backend Vitest suite

# Backend only (from apps/backend/):
pnpm test              # vitest run (single pass)
pnpm test:watch        # vitest (watch mode)
pnpm test:coverage     # vitest run --coverage

# Run a single test file:
pnpm --filter @auctionhub/backend exec vitest run src/routes/auth.test.ts
```

### Infrastructure
```bash
docker compose up -d   # Start Postgres (port 5434) + Redis (port 6379)
docker compose ps      # Check health
```

Environment is loaded from the root `.env` file (copy from `.env.example`). All `dev`/`migrate`/`test` scripts use `dotenv-cli` to inject it automatically — do not set env vars manually.

API docs: http://localhost:3001/docs (Swagger UI, dev only)

---

## Architecture

### Monorepo structure
```
apps/backend/          # Fastify API (@auctionhub/backend)
apps/frontend/         # Next.js 16 App Router (@auctionhub/frontend)
infrastructure/database/  # Prisma schema + migrations + generated client (@auctionhub/database)
packages/shared/       # Shared TypeScript types that mirror Prisma enums (@auctionhub/shared)
```

`@auctionhub/database` exports the Prisma client from a custom output path (`infrastructure/database/generated/client/`). Import it as `import { PrismaClient, Prisma } from '@auctionhub/database'` — never from `@prisma/client` directly.

`@auctionhub/shared` holds TypeScript union types that mirror Prisma enums (e.g. `RoleName`, `ListingStatus`). Keep it in sync when adding enums to the schema.

---

### Backend (Fastify)

**Entry point:** `src/index.ts` → `buildApp()` in `src/app.ts`

**Plugin registration order in `app.ts`** (matters — each plugin can only access what's registered before it):
1. `@fastify/env` — validates and exposes `fastify.config` (typed `AppConfig`)
2. `@fastify/helmet`, `@fastify/cors`, `@fastify/cookie`, `@fastify/rate-limit`
3. `@fastify/swagger` + `@fastify/swagger-ui` (dev only)
4. `prismaPlugin` — decorates `fastify.prisma`
5. `authPlugin` — decorates `fastify.authenticate` (preHandler guard)
6. Routes: `healthRoute`, `authRoutes` (prefix `/auth`)

**Zod type provider:** `fastify-type-provider-zod` is wired at the app level (`validatorCompiler`, `serializerCompiler`). All routes use `FastifyPluginAsyncZod` — `request.body` is auto-typed from the Zod schema; no `as {}` casts needed. Schemas live in `src/schemas/`.

**Error handling:** All route handlers throw typed subclasses of `AppError` (defined in `src/lib/errors.ts`). The global error handler in `app.ts` converts them to `{ error, message, fields? }` JSON. The hierarchy:
- `ValidationError` → 422 (field-level errors, always includes `fields`)
- `BadRequestError` → 400
- `UnauthorizedError` → 401
- `ForbiddenError` → 403
- `NotFoundError` → 404
- `ConflictError` → 409
- `ServiceUnavailableError` → 503

Prisma errors are also caught globally: `P2002` → 409, `P2025` → 404, `PrismaClientInitializationError` → 503.

**Auth flow (JWT + HttpOnly cookie):**
- Access token: short-lived (15m), sent as `Authorization: Bearer <token>`, verified per-request by `fastify.authenticate`
- Refresh token: long-lived (30d), stored in `HttpOnly; path=/auth/refresh` cookie, only sent to `/auth/refresh`
- Email/reset tokens: signed with separate secrets (`EMAIL_VERIFY_SECRET`, `PASSWORD_RESET_SECRET`) to prevent cross-use
- Password reset tokens embed a nonce (`passwordHash.slice(-8)`) — becomes invalid after password change (stateless single-use)
- Login timing attack prevention: `DUMMY_HASH` is pre-computed at plugin startup so bcrypt always runs at full cost even for unknown emails

**Testing pattern (Vitest):**
- `buildApp()` is called in `beforeAll`; Prisma plugin is mocked via `vi.hoisted` + `vi.mock` before imports
- Email service is mocked to prevent real sends
- Set `process.env` at the top of each test file before any imports
- `src/routes/auth.test.ts` — 70 tests covering all auth endpoints, including edge cases (timing safety, nonce reuse, etc.)

---

### Frontend (Next.js App Router)

**Auth state:** Zustand store at `src/store/auth.ts` (`useAuthStore`). The store is a client-side singleton. It manages `{ accessToken, user, initialized }` and writes a `has_session=1` plain cookie on `setAuth`/`refresh` (readable by middleware) and clears it on `clearAuth`.

**API client:** `src/lib/api.ts` exports `api.get/post/put/patch/delete`. It's configured once via `configureApiAuth({ getToken, onUnauthorized })` — called in `AuthInitializer` using `useAuthStore.getState()` to avoid circular imports. On a 401 from any non-`auth/` endpoint, it calls `onUnauthorized` (which calls the store's `refresh()`) and retries once. Throws `ApiError` (from `src/lib/errors.ts`) which carries `code`, `message`, `fields`, and `status`.

**Auth initialization:** `AuthInitializer` (`src/components/AuthInitializer.tsx`) is mounted in the root layout. Its `useEffect` runs once, calls `configureApiAuth`, then calls `useAuthStore.getState().refresh()` only if `!useAuthStore.getState().initialized` — reading directly from `getState()` (not React state) to avoid re-triggering on remounts.

**Route protection middleware** (`src/middleware.ts`): Edge runtime, reads the `has_session` cookie (set by the store, readable by middleware unlike the HttpOnly `refresh_token`).
- `AUTH_ONLY` routes (`/login`, `/register`, etc.) → redirect to `/` if session exists
- `PROTECTED` routes (`/dashboard`, `/profile`, etc.) → redirect to `/login?redirect=<path>` if no session

**Route groups:**
- `(auth)/` — centered layout, unauthenticated pages (login, register, verify-email, forgot-password, reset-password)
- Root layout — Navbar + AuthInitializer + footer

**Forms:** React Hook Form + Zod resolver (`@hookform/resolvers/zod`). All form schemas in `src/schemas/auth.ts`. Field-level API errors are mapped via `setError(fieldName, { message })` from `ApiError.fields`; top-level errors via `setError('root', { message })`. The `FormField` component at `src/components/ui/FormField.tsx` is a `forwardRef` wrapper compatible with RHF's `register()`.

**Preventing email enumeration:** `forgot-password` page always shows a success state regardless of whether the email exists (API error is swallowed client-side; backend also always returns 200).

---

### Database (Prisma)

Schema at `infrastructure/database/prisma/schema.prisma`. Key design decisions:
- All prices stored as integers (NPR paisa) — no floats
- All IDs are UUIDs (`gen_random_uuid()`)
- Roles as a separate `roles` table (not boolean flags) — users can have multiple roles simultaneously
- `sellers` table is separate from `users` — supports v1.1 self-serve KYC without schema changes
- Anti-sniping: 2-min trigger before auction end → auto-extends by 5 min (unlimited extensions)

After changing the schema: `pnpm db:generate` to regenerate the client, then `pnpm db:migrate` to create a migration.
