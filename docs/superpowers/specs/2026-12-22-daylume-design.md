# Daylume Design Specification

**Date:** 2026-12-22  
**Stack:** SvelteKit 3, Svelte 5 (runes), Tailwind CSS v4, shadcn-svelte (Bits UI), Drizzle ORM, Cloudflare D1, Cloudflare Workers  
**Package Manager:** Bun

## 1. Overview

Daylume is a multi-user web application deployed on Cloudflare Workers that displays live countdowns to upcoming Google Calendar events. Users register and sign in with email/password (hashed with `bcryptjs`), connect one or more Google accounts via OAuth 2.0, choose which calendars to include, and view a single merged chronological stream of countdowns covering both regular **events** (`eventType: 'default'`) and **birthdays** (`eventType: 'birthday'`).

## 2. Goals & Non-Goals

### Goals
- Multi-user signup, login, and logout with `bcryptjs`-hashed passwords and D1-backed sessions.
- Multi-account Google OAuth 2.0 linking per user; OAuth tokens encrypted at rest in Cloudflare D1 and automatically refreshed.
- Store each linked account's calendar list and enabled/disabled toggle in D1; fetch upcoming events live from Google Calendar API v3.
- Support both `event` (`default`) and `birthday` event types with distinct visual badges, filtering, and proper all-day timezone handling.
- Live ticking hero countdown (pinned event, or next upcoming event by default) and responsive countdown grid using `shadcn-svelte`.
- Graceful partial-failure handling when one linked Google account's token is revoked or expires.

### Non-Goals
- Caching/mirroring calendar events into D1 or running background cron sync jobs.
- Creating, editing, or deleting Google Calendar events (read-only scope).
- Team/shared calendars across different Daylume users.

## 3. Data Model (Cloudflare D1 + Drizzle)

Schema file: `src/lib/server/db/schema.ts` (replaces starter `task` table).

- **`users`**
  - `id`: text PK (UUID)
  - `email`: text, unique, not null (stored lowercased)
  - `passwordHash`: text, not null (`bcryptjs` hash)
  - `name`: text, not null
  - `createdAt`: integer (unix ms), not null
  - `updatedAt`: integer (unix ms), not null
- **`sessions`**
  - `id`: text PK (SHA-256 hex digest of the raw cookie token)
  - `userId`: text FK → `users.id` (`onDelete: 'cascade'`), not null
  - `expiresAt`: integer (unix ms), not null
- **`googleAccounts`**
  - `id`: text PK (UUID)
  - `userId`: text FK → `users.id` (`onDelete: 'cascade'`), not null
  - `googleSub`: text, not null
  - `email`: text, not null
  - `displayName`: text
  - `avatarUrl`: text
  - `encryptedAccessToken`: text, not null
  - `encryptedRefreshToken`: text (nullable if Google omits on non-forced refresh, kept if previously stored)
  - `tokenExpiresAt`: integer (unix ms), not null
  - `scope`: text
  - `needsReconnect`: integer (boolean), not null, default `false`
  - `createdAt`: integer (unix ms), not null
  - `updatedAt`: integer (unix ms), not null
  - Unique index: `(userId, googleSub)`
- **`googleCalendars`**
  - `id`: text PK (UUID)
  - `googleAccountId`: text FK → `googleAccounts.id` (`onDelete: 'cascade'`), not null
  - `calendarId`: text, not null
  - `summary`: text, not null
  - `backgroundColor`: text
  - `timeZone`: text
  - `isPrimary`: integer (boolean), not null, default `false`
  - `isEnabled`: integer (boolean), not null, default `true`
  - `updatedAt`: integer (unix ms), not null
  - Unique index: `(googleAccountId, calendarId)`
- **`pinnedEvents`**
  - `id`: text PK (UUID)
  - `userId`: text FK → `users.id` (`onDelete: 'cascade'`), not null
  - `googleAccountId`: text FK → `googleAccounts.id` (`onDelete: 'cascade'`), not null
  - `calendarId`: text, not null
  - `eventId`: text, not null
  - `createdAt`: integer (unix ms), not null
  - Unique index: `(userId, googleAccountId, calendarId, eventId)`

## 4. Security & Cloudflare Workers Compatibility

- **Password hashing:** `bcryptjs` (pure JavaScript, no native addons). Cost factor `10`. Cloudflare Workers Paid plan is recommended for bcrypt CPU time headroom; documented in README.
- **Session cookies:** Random 32-byte base64url token in `daylume_session` cookie (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production). Only its SHA-256 digest is stored in D1. Session lifetime: 30 days.
- **OAuth token encryption:** AES-256-GCM via Web Crypto (`crypto.subtle`) with random 12-byte IV per encryption, stored as `ivB64:cipherB64`. Key derived/imported from `TOKEN_ENCRYPTION_KEY` (32-byte hex or base64 secret in Worker env).
- **OAuth CSRF protection:** Random `state` stored in short-lived `HttpOnly`, `SameSite=Lax` cookie (`daylume_oauth_state`) and verified in `/auth/google/callback`.
- **Environment variables:**
  - `GOOGLE_CLIENT_ID`
  - `GOOGLE_CLIENT_SECRET`
  - `GOOGLE_REDIRECT_URI`
  - `TOKEN_ENCRYPTION_KEY`
  - Existing D1 bindings: `DB` in `wrangler.jsonc`, plus `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_DATABASE_ID`, `CLOUDFLARE_D1_TOKEN` for `drizzle-kit`.

## 5. Server Modules & API Routes

### Core Server Modules (`src/lib/server/`)
- `db/schema.ts`, `db/index.ts` — Drizzle schema and `getDb(d1)`.
- `crypto.ts` — `sha256Hex`, `randomToken`, `encryptSecret`, `decryptSecret` (Web Crypto AES-256-GCM).
- `auth.ts` — `hashPassword`, `verifyPassword`, `createSession`, `validateSession`, `invalidateSession`, cookie helpers.
- `google.ts` — OAuth URL builder, token exchange, token refresh (updating D1 + flagging `needsReconnect` on `invalid_grant`), token revocation, `fetchCalendarList`, `fetchCalendarEvents` (`singleEvents=true`, `orderBy=startTime`, `eventTypes=default&eventTypes=birthday`).
- `events.ts` — Parallel aggregation across enabled calendars using `Promise.allSettled`, normalization into unified `CountdownEvent` objects, chronological sorting, warning extraction.

### Shared Client/Server Utilities (`src/lib/countdown.ts`)
- `parseEventTargetMs(event)`: Converts timed ISO strings directly via `Date.parse`, and date-only strings (`YYYY-MM-DD`) into local midnight in the viewer's timezone so birthdays and all-day events never shift by a day.
- `formatCountdownParts(targetMs, nowMs)`: Returns `{ days, hours, minutes, seconds, isPast, isOngoing }`.

### Routes
- `src/hooks.server.ts` — Injects `locals.db` (from `platform.env.DB`), `locals.env`, `locals.user`, and `locals.session`.
- `GET/POST /login` — Email/password login form action.
- `GET/POST /signup` — Name/email/password registration form action.
- `POST /logout` — Deletes session from D1 and clears cookie.
- `GET /auth/google` — Requires logged-in user; initiates Google OAuth (`access_type=offline`, `prompt=consent`, `openid email profile https://www.googleapis.com/auth/calendar.readonly`).
- `GET /auth/google/callback` — Verifies `state`, exchanges code, encrypts & upserts `googleAccounts`, syncs `googleCalendars`, redirects to `/accounts`.
- `GET /api/events?days=90&type=all` — Returns `{ events, warnings, fetchedAt }` with `Cache-Control: private, max-age=60` (bypassed when `?refresh=1`).
- `POST /api/events/pin` — Toggles pin state for `{ googleAccountId, calendarId, eventId }`.
- `POST /api/accounts/[id]/disconnect` — Revokes token (best effort) and deletes account (cascades calendars and pins).
- `POST /api/calendars/[id]/toggle` — Updates `isEnabled` for a calendar owned by the current user.
- `POST /api/accounts/[id]/sync-calendars` — Re-fetches the calendar list from Google and upserts into D1.

## 6. UI & Pages (`shadcn-svelte` + Tailwind v4)

- **Design system:** `shadcn-svelte` initialized with Tailwind v4 CSS variables (clean neutral palette, crisp borders, subtle accent for birthdays).
- **`/login` & `/signup`:** Centered card layout with email/password fields, inline validation errors, and link between login/signup.
- **`/` (Dashboard):**
  - Header with Daylume brand, navigation (`Countdowns`, `Accounts`), and user menu (`Sign out`).
  - Filter bar: **All / Events / Birthdays** tabs, time range select (**30 days / 90 days / 1 year**), search input, **Refresh** button.
  - Reconnect warning banner if any linked Google account requires re-authentication.
  - **Hero Countdown Card:** Shows pinned event (or earliest upcoming event if none pinned) with live ticking `Days / Hours / Minutes / Seconds`.
  - **Event Grid:** Responsive cards with live compact countdown, event type badge (`Event` vs `Birthday` with cake icon), calendar color dot + account email, pin/unpin button, click-to-open detail **Dialog** with description, location, formatted local date/time, and link to Google Calendar.
  - Empty state prompting user to connect a Google account on `/accounts`.
- **`/accounts`:**
  - "Connect Google Account" primary action (supports multiple accounts).
  - Card per linked account with avatar, email, reconnect/sync calendars/disconnect controls, and `Switch` toggles for each calendar (color swatch + primary badge).

## 7. Testing & Verification

- **Unit tests (`bun test`):**
  - `src/lib/server/crypto.test.ts` — AES-256-GCM round-trip, wrong-key failure, SHA-256 hex digest.
  - `src/lib/server/auth.test.ts` — `bcryptjs` hash & verify (valid & invalid passwords).
  - `src/lib/countdown.test.ts` — Countdown parts calculation, past/ongoing states, all-day/birthday local date parsing.
  - `src/lib/server/events.test.ts` — Normalization of `default` vs `birthday` Google Calendar events and chronological merge sorting.
- **Static & build verification:**
  - `bun run check` (`svelte-check`)
  - `bun run build` (`vite build` with `@sveltejs/adapter-cloudflare`)
  - Generate Drizzle migration SQL with `drizzle-kit generate` (using sqlite dialect offline or documenting D1 apply command).
