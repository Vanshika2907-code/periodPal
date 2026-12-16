<<<<<<< HEAD
﻿# Period Pal

Period Pal is a React, TypeScript and Vite menstrual wellness application with an Express API. Supabase Auth provides email/password accounts; Supabase PostgreSQL stores the existing 13-table logical schema and Row Level Security (RLS) scopes records to the authenticated account. Features include cycle history and estimates, calendar, daily wellness, PCOS journals and assessments, student events/check-ins, Indian nutrition preferences and saved meals, dashboard analytics, Ask Period Pal, JSON export, account backup/restore, and date-range PCOS PDF reports.

The interface keeps Period Pal's ivory, sage, strawberry, azalea and evergreen palette. Ask Period Pal provides educational information, not diagnosis or treatment.

## Prerequisites

- Node.js 22.18 or newer and npm.
- A Supabase project.
- No AI provider key is needed for Ask Period Pal; its curated health guide works without paid APIs or an internet AI service.

## Supabase project setup

1. Create a Supabase project. In **SQL Editor**, apply [`supabase/migrations/202612130001_initial_period_pal.sql`](supabase/migrations/202612130001_initial_period_pal.sql). It creates the 13 logical tables, date indexes, account initialization trigger, RLS policies, and importer marker functions.
2. In **Project Settings > API**, copy the project URL and publishable key. Never use a secret/service-role key in a `VITE_` variable.
3. In **Authentication > Providers**, enable Email. Configure email confirmation as desired. In **Authentication > URL Configuration**, set the Site URL to the frontend origin and add its exact development/production origins to Redirect URLs (for local Vite, `http://localhost:5173` and/or `http://127.0.0.1:5173`). Configure a working SMTP/email provider before relying on confirmation or password reset emails.
4. Copy `.env.example` to `.env` and configure the matching values:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

The browser values are public project configuration. The backend uses the publishable key with each verified user's bearer token. `SUPABASE_SECRET_KEY` is used only by the one-time importer; do not configure it in the deployed web runtime. `.env` is gitignored.

Ask Period Pal uses a curated local health knowledge guide. It does not call NVIDIA, Gemini, Groq, Anthropic, or another AI provider, and it needs no AI API keys. Old provider variables in a local `.env` file are ignored; do not add provider keys to `VITE_` variables. The guide uses phrase, synonym, keyword, topic, and confidence matching and returns linked educational references. Conversation context is kept in the current chat; saved cycle and symptom data is summarized only after the user opts in.

## Run locally

```sh
npm install
npm run dev
```

The command runs the API and Vite frontend. Open the local Vite URL. The API defaults to `127.0.0.1:8787`; set `HOST=0.0.0.0` only for a container or hosting platform that requires it. Without Supabase URL and publishable key, the app displays setup instructions and the API refuses to start rather than falling back to SQLite.

## Deploy on Render

Deploy this repository as one **Web Service**, using the included [`render.yaml`](render.yaml) Blueprint. It builds the Vite frontend and starts Express with `npm start`; Express serves both `dist/` and the authenticated `/api/*` routes on Render's `$PORT`. A Render Static Site alone cannot serve the account API and will return 404 for `/api/data` and record writes. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Render to your project URL and public publishable/anon key. These are read at build time and the backend reuses the same public values, so trigger a new deploy after changing them. `VITE_SUPABASE_ANON_KEY` is accepted as a legacy key-name alternative. Never use a Supabase secret/service-role key in a `VITE_` variable.

Users can register, confirm their email, sign in, request a reset email, update a reset password, and sign out. Supabase JS restores and refreshes the auth session. Health records are not kept in browser localStorage; the browser stores only the Supabase auth session managed by the SDK. When a user signs out, the account-scoped React state unmounts.

## PostgreSQL schema and ownership

The migration maps the 13 existing SQLite tables: `users`, `profiles`, `cycles`, `daily_logs`, `wellness_checkins`, `pcos_results`, `pcos_symptoms`, `student_events`, `nutrition_preferences`, `saved_meals`, `user_notes`, `app_settings`, and `app_state`. User-owned tables use UUID `user_id` foreign keys to `public.users`, which references `auth.users`. Existing record IDs, dates, JSON payloads, and timestamps are retained where compatible. Profile and app-state singleton IDs become the authenticated UUID; all historical record IDs are retained.

Every table has RLS enabled, and authenticated `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies require `auth.uid() = user_id` (including insert/update checks). The public `users` table is not directly granted to browser users. A trigger creates a user's `users`, default profile, nutrition preferences and empty app state at signup. Express verifies each bearer token with Supabase Auth and creates a request-scoped client using the publishable key and that token. Runtime API queries never use the secret key.

## Import existing SQLite data

Keep the SQLite database and its backups as a recovery copy until the imported counts and actual account history are verified. The importer opens SQLite read-only and does not run on application startup.

1. Create the first account through the Period Pal registration screen and confirm its email if confirmation is enabled.
2. Find its UUID in Supabase **Authentication > Users**.
3. Temporarily add `SUPABASE_SECRET_KEY` to the local ignored `.env`; the importer uses it to verify the account and perform trusted imports. Never paste the key into chat or deploy it.
4. From the project directory, run:

```sh
npm run migrate:supabase -- --user-id=YOUR_AUTH_USER_UUID
```

Use `--db=PATH` after `--` to select another SQLite file. The script checks SQLite integrity/foreign keys, hashes its source rows, checks for destination conflicts, upserts the 13 table sets in dependency order, verifies destination row counts, and reports counts without printing health contents. Same-source retries resume safely after partial failure; a different source hash or existing unrelated user data is refused. The profile's local sentinel ID maps to the account UUID; historical record IDs remain unchanged. Remove the temporary secret from `.env` after import.

Sign in as that account, review cycle and journal history, compare the script's verified counts, and download a JSON export before treating the move as complete. Do not delete the SQLite file until you have confirmed recovery and the account's records.

## Backup, restore, export and reset

JSON export and Settings backup return only the authenticated account's records. The backup downloads a JSON snapshot; it is not a physical PostgreSQL database backup. Restore accepts a Period Pal JSON export or backup, validates records, ignores any owner ID in the file, and merges rows by record ID into the signed-in account. Reset asks for confirmation and deletes only rows owned by the authenticated UUID, then recreates that account's blank profile/state. Supabase project backups are configured separately in the Supabase dashboard; keep provider backups and the original SQLite recovery copy protected.

PDF reports read the authenticated account's export endpoint and include only the selected account's records. Ask Period Pal retrieves educational answers from a local curated knowledge base with linked WHO, NHS, Office on Women’s Health, and ICMR–NIN references. It does not call an external AI provider. Saved cycle dates and symptom names are summarized only after the user opts in; identifying profile fields and free-text notes are excluded.

The optional `npm run mcp:health` command starts a local stdio MCP server exposing only the read-only `search_health_knowledge` tool. It contains no Supabase credentials and cannot read personal records. Configure that command in an MCP host to use the reference search tool. The website's chat currently uses the same retrieval function directly in the backend; the standalone MCP endpoint is for MCP-capable hosts. MCP standardizes tool access; it does not reduce model inference by itself and extra tool rounds can increase usage.

## Tests

```sh
npm run test:api
npm run test:rls
npm run build
npm run lint
npm audit
```

	est:api covers mocked bearer authentication, user-separated API behavior, record CRUD paths, local matching and follow-ups, consent-only personal summaries, knowledge retrieval and MCP stdio, JSON/PDF helpers, and static RLS/schema safeguards. These mocks do **not** verify real PostgreSQL RLS. 	est:rls uses two existing Supabase test-account access tokens and exercises RLS against the configured project. The SQLite importer requires a real Supabase project and account UUID. The production build can warn that the main JS chunk exceeds Vite's 500 KB suggestion; lint can report existing render-time Date purity warnings.

## Privacy, deployment and remaining verification

No Supabase credentials are stored in the repository. The project owner reports that all 13 SQL tables were created in Supabase; RLS isolation across two actual accounts and the SQLite import have not been verified in this environment. Do not claim public deployment readiness until you verify all RLS policies, configure email/redirect URLs, import and compare the real data if needed, and pass `npm run test:rls` with two test accounts.

Before public deployment, use HTTPS, a restricted network/runtime secret store, correct Supabase Auth redirect/SMTP settings, monitored backups and restore drills, production rate limits, and a privacy/legal review for health records. Keep the service-role/secret key restricted to the trusted importer. Ask Period Pal does not send questions or saved health history to an external AI provider. Exports/backups are sensitive downloaded files and must be stored securely.
=======
# periodPal
Period Pal is a PCOS-aware menstrual health and wellness platform that helps users track their cycles, understand hormonal health, access personalized self-care and nutrition guidance, and manage period-related challenges with an integrated Student Mode. Built to make menstrual health tracking smarter, simpler, and more accessible.
>>>>>>> 82c8872ac3e24e0f4bee580caa46780b94beb053
