# Period Pal REST API

The Express API verifies Supabase access tokens and uses a request-scoped Supabase client for all data queries. Except `GET /api/health`, every route requires `Authorization: Bearer <Supabase access token>`. The server derives the owner from verified `auth.getUser(token)`; body and URL `user_id` values are ignored. PostgreSQL RLS independently enforces the same ownership boundary.

Successful APIs use `{ "success": true, "data": ... }`; errors use `{ "success": false, "error": "..." }`. The compatibility `GET /api/data` shape is `{ "data": UserData, "initialized": true }`. Dates are `YYYY-MM-DD`; JSON request bodies are limited to 10 MB.

## Public and account APIs

| Method | URL | Request | Response |
|---|---|---|---|
| GET | `/api/health` | None; public liveness only | `{success:true,status:"ok"}` |
| GET | `/api/data` | None | Existing `UserData` snapshot for the token owner |
| PUT | `/api/data` | `{data: UserData}` | Validated snapshot merged by record ID; omitted history is retained |
| DELETE | `/api/data` | None; destructive reset | Deletes this user's records and resets their blank profile/settings |
| GET | `/api/profile` | None | User profile |
| PUT | `/api/profile` | `{profile:{name,diet,weight,height,age,healthConditions}}` | Updated profile; optional strings up to 500 chars |
| GET/PUT | `/api/preferences` | Allergy/dislike string arrays and budget `any`, `low`, or `medium` | User's nutrition preferences |
| GET/PUT | `/api/settings` | Setup state and completed/saved suggestion arrays | User's app settings |
| GET | `/api/dashboard` | None | User's cycle estimates, history and wellness/PCOS/student analytics |
| GET | `/api/nutrition/recommendations` | None | Current phase and Indian meal suggestions filtered by user preferences |
| GET | `/api/export` | None | `{success,exportedAt,data}` with this user's complete snapshot, notes and assessment history |
| POST | `/api/backup` | None | `{success,createdAt,backup:{version,userId,data}}`; account-specific JSON backup payload |
| POST | `/api/restore` | `{backup:{data}}` or `{data}` from a Period Pal JSON export/backup | Validates and merges by ID into the authenticated account; any imported owner field is ignored |

Reset deletes only the owner UUID's rows and is protected by authentication/RLS. The frontend confirms before sending reset. Backup/restore are JSON snapshots rather than PostgreSQL physical backup operations; manage Supabase's project backups separately.

## Record collections

All collections support `GET /api/:collection?from=YYYY-MM-DD&to=YYYY-MM-DD&limit=500`, `POST /api/:collection` with `{record:{...}}`, `GET /api/:collection/:id`, `PUT /api/:collection/:id` with `{record:{...}}`, and `DELETE /api/:collection/:id`. Create returns 201; reads/updates return 200; missing records return 404; duplicate creates return 409; invalid data returns 400. `limit` accepts 1-1000. User ownership is always applied server-side and by RLS.

| Collection aliases | Record fields |
|---|---|
| `cycles` | `id`, `startDate`, `endDate`, optional `flow` (`Light`, `Medium`, `Heavy`), `pain` 0-10, symptoms, mood, energy, notes, sleep, stress, exercise, discharge |
| `logs`, `daily-logs`, `dailyLogs`, `student-checkins` | `id`, `date`, symptoms, mood, energy, pain, concentration, stress, sleep, productivity, exercise, discharge, notes |
| `wellness-checkins`, `wellnessCheckins` | `id`, `date`, mood, energy, concentration, stress, sleep, pain, productivity, symptoms, notes |
| `pcos-entries`, `pcosEntries` | `id`, `date`, symptom objects `{name,severity,trend}`, notes, mood, energy, sleep, exercise, nutrition, water, medication |
| `student-events`, `studentEvents` | `id`, `date`, non-empty title, category (`Exam`, `Assignment`, `Presentation`, `Submission`, `Travel`, `Event`) |
| `saved-meals`, `savedMeals` | `id`, `name`; optional `date`, `meal`, `notes` |

Compatibility aliases are also mounted under `/api/records/:collection`. Date-range filtering is supported for dated collections; saved meals have no date range.

## Notes and PCOS assessments

| Method | URL | Request |
|---|---|---|
| GET | `/api/notes` | None |
| POST | `/api/notes` | `{id,date,text}` |
| PUT | `/api/notes/:id` | `{date,text}`; note text up to 10,000 characters |
| DELETE | `/api/notes/:id` | None |
| GET | `/api/pcos/assessment` | Latest assessment |
| GET | `/api/pcos/assessments` | Historical assessments |
| POST | `/api/pcos/assessments` | `{assessment:{score,band,answers,other,completedAt}}`; score 0-7; band `few`, `some`, `several`; boolean answers |
| DELETE | `/api/pcos/assessments/:id` | Removes the selected assessment belonging to the caller |

## Ask Period Pal

`POST /api/ask` accepts `{question,includeCycleContext?,conversationHistory?}` and retains the `{success,answer,source,sources}` response fields. Ask Period Pal is a local knowledge assistant; it does not call an AI provider or require API keys. Replies may include additive metadata (`status`, `topicId`, `sections`, `relatedQuestions`, and `personalObservation`) for the chat interface. The backend searches the curated knowledge modules using phrase, synonym, keyword, and confidence scoring. The frontend may pass prior messages and the last matched topic ID to support short follow-up questions. Saved cycle and symptom data is read only for the authenticated user and only when `includeCycleContext` is explicitly true; free-text notes and identifying profile fields are excluded from the summary. The same knowledge module powers the public-reference MCP search tool.

The optional local MCP server is started with `npm run mcp:health`. It exposes a read-only `search_health_knowledge` tool over stdio and has no access to user data. See README for MCP host setup and privacy notes.

## PostgreSQL and migration

Apply `supabase/migrations/202612130001_initial_period_pal.sql` in Supabase SQL Editor before using the app. It creates the 13 existing logical tables, indexes, account initialization trigger, owner-scoped RLS policies, and trusted import marker RPC functions. RLS requires `auth.uid() = user_id` for each CRUD operation. See the project README for Auth email/redirect setup, environment variables and the one-time `npm run migrate:supabase -- --user-id=<UUID>` importer. The normal Express runtime uses only a publishable key with the verified request token; the secret key is confined to the explicit import script.

## Tests and verification limits

`npm run test:api` uses mock Supabase clients to exercise API authentication and per-user behavior; those tests do not prove real PostgreSQL RLS. `npm run test:rls` runs against a configured Supabase project with two existing test-account tokens and tests SELECT/INSERT/UPDATE/DELETE isolation. Live RLS tests, applying migrations, and SQLite import require real project credentials and have not been claimed as verified unless explicitly run.
