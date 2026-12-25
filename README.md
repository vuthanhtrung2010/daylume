# Daylume

Multi-user Google Calendar countdown dashboard built with **SvelteKit 3**, **Svelte 5**, **Tailwind CSS v4**, **shadcn-svelte (Bits UI)**, **Drizzle ORM**, and **Cloudflare D1 / Workers**.

## Features

- Email/password **Sign up & Login** with `bcryptjs` password hashing and D1-backed sessions.
- **Multiple Google accounts** per user via Google OAuth 2.0 (`offline` access + automatic token refresh).
- OAuth access & refresh tokens **encrypted at rest (AES-256-GCM)** in Cloudflare D1.
- Toggle individual Google calendars on/off per account and merge them chronologically.
- Supports both **Events** (`eventType: default`) and **Birthdays** (`eventType: birthday`) with distinct badges, filter tabs, and timezone-safe all-day countdowns.
- Live ticking **Hero Countdown** (pin any event or auto-selects the next upcoming event), search, range selector (30d / 90d / 1y), and detail dialog with Google Calendar links.

## Local Development

### 1. Install dependencies

```bash
bun install
```

### 2. Apply local D1 migration (Miniflare)

```bash
bun run db:migrate:local
```

### 3. Configure local secrets (`.dev.vars`)

Create `.dev.vars` (not committed) with:

```env
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
TOKEN_ENCRYPTION_KEY="" # generate with: openssl rand -hex 32
```

### 4. Build & preview locally

```bash
bun run build
bun run preview
```

## Production Deployment (Cloudflare Workers)

### 1. Sign in to Cloudflare

```bash
bunx cf auth login
```

### 2. Configure D1 database

Update `cloudflare.config.ts` with your D1 `name` and `id` (binding stays `DB`), and set `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_DATABASE_ID`, and `CLOUDFLARE_D1_TOKEN` in `.env` (see [.env.example](.env.example)).

### 3. Run production D1 migration

```bash
set -a && source .env && set +a
CLOUDFLARE_API_TOKEN="$CLOUDFLARE_D1_TOKEN" bun run db:migrate:prod
```

*(Or run `bun run db:migrate:prod` directly when logged in via `cf auth login` with `d1:write` scope.)*

### 4. Set Google OAuth & encryption secrets

1. In [Google Cloud Console](https://console.cloud.google.com/), enable **Google Calendar API**.
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Add authorized redirect URIs:
   - `http://127.0.0.1:4173/auth/google/callback` (local preview)
   - `https://<your-worker-domain>/auth/google/callback` (production)
   - No `GOOGLE_REDIRECT_URI` env var is needed — Daylume derives it automatically from the request origin.
4. Generate a 32-byte encryption key:
   ```bash
   openssl rand -hex 32
   ```
5. Upload the 3 secrets to the Worker:
   ```bash
   bunx cf workers secrets update GOOGLE_CLIENT_ID --body '{"text":"<value>","type":"secret_text"}'
   bunx cf workers secrets update GOOGLE_CLIENT_SECRET --body '{"text":"<value>","type":"secret_text"}'
   bunx cf workers secrets update TOKEN_ENCRYPTION_KEY --body '{"text":"<value>","type":"secret_text"}'
   ```

> **Note on bcrypt in Cloudflare Workers:** `bcryptjs` is pure JavaScript and runs cleanly in Workers. Because bcrypt is CPU-intensive (cost factor `10`), the **Cloudflare Workers Paid plan** is recommended to avoid free-tier CPU time limits during sign up / login.

### 5. Deploy

```bash
bunx cf deploy
```

`cf deploy` runs `vite build` automatically and deploys both the Worker and static assets.

## Scripts

```bash
bun test              # Run unit tests
bun run check         # Type-check with svelte-check
bun run build         # Build for Cloudflare Workers
bun run preview       # Preview built Worker locally with Miniflare D1
bun run db:migrate:local
bun run db:migrate:prod
bun run lint          # Check formatting with Prettier
```
