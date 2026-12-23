# Plan: sign-in, search and a user menu

Built from `intent.md` beside this file, `docs/spec.md` and the area files in `docs/specs/`. The spec says what the product does. This plan says how it's built and in what order.

## Files that change

The files are grouped into five parts. Each file belongs to one part only, so each part can be built by a different agent. Where one part uses another's work, the interface it relies on is named under "Uses". `plan.md` itself is ticked by whoever runs the build, never by a part.

### Part A: backend

Everything under `backend/`, and the Python dependencies.

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `alembic`, `psycopg[binary]`, `pyjwt[crypto]` and `tzdata`. The case for each is under "New dependencies" |
| `backend/settings.py` | `database_url()`: `DATABASE_URL`, with `postgresql://` turned into `postgresql+psycopg://`, or the SQLite file as today. `now()` returns UTC. A context variable holds the viewer's time zone for the request: `today()` is the viewer's date, and `to_viewer()` and `from_viewer()` convert a stored UTC time. `ACCOUNTABLE_NOW` becomes a UTC moment |
| `backend/db.py` | `open_database(url)` for SQLite or Postgres, with SQLite's `autocommit` setting only on SQLite. New `users` table. `created_by`, `updated_at` and `updated_by` on `organizations`, `contacts`, `deals` and `activities`, as `system.md` says |
| `backend/migrate.py` (new) | `prepare(engine)`: runs the migrations, then fills a database that was empty with the sample data. An old SQLite file with tables but no migration record is marked as being at the first migration, then brought up to date. Called when the app starts. `bring_up_to_date` (the migrations alone) and `fill` (the sample data, generated in Los Angeles time and stored in UTC) live here too, so `seed.py` and `prepare` share them without importing each other. `create_current` makes a new database at the latest migration in one step, for the tests. `advance_ids`, called by `fill`, moves Postgres's id counters past the sample data's ids, which came with the rows and don't move the counters |
| `backend/migrations/env.py`, `backend/migrations/script.py.mako` (new) | Alembic's setup, configured from Python, so there's no `alembic.ini`. SQLite uses batch mode, because it can't alter a column in place |
| `backend/migrations/versions/0001_first_tables.py` (new) | The five tables as they are on `main` |
| `backend/migrations/versions/0002_people_and_utc.py` (new) | `users`, the new columns, and every stored time in an existing SQLite file moved from the computer's local time to UTC. A new database has nothing to move |
| `backend/migrations/versions/0003_postgres_ids.py` (new) | Not planned: the first start on Supabase filled it before `advance_ids` existed, so adding a row clashed with a sample id. On Postgres, moves each id counter past the highest id. Nothing on SQLite |
| `backend/migrations/versions/0004_row_level_security.py` (new) | Not planned, from the review: Supabase's Data API served every table to anyone holding the publishable key. On Postgres, turns on row-level security, with no policies, for every table in the schema, `alembic_version` included. The server connects as the tables' owner, which it doesn't bind. Nothing on SQLite |
| `backend/auth.py` (new) | `read_settings()`: Supabase when all three settings are set, local when none are. Fails at start-up, naming what's missing, when only some are, and refuses local whenever `DATABASE_URL` points at Postgres, or when `RENDER` is set, so a deploy with the settings left blank doesn't start. `signed_in`, a dependency that reads the `Authorization` header. It checks a Supabase token against the project's keys, with audience `authenticated` and issuer `<SUPABASE_URL>/auth/v1`, or a local token against the local secret, and gives a `Person` (id, email, name). `remember(connection, person)` keeps the `users` row current, writing only when the row is new or has changed. The name comes from `user_metadata.display_name`, then `full_name`, then `name`, then the email before the @ |
| `backend/routes/session.py` (new) | `GET /api/config`, open to anyone: `{"sign_in": "local"}` or `{"sign_in": "supabase", "supabase_url", "publishable_key"}`. `POST /api/local-sign-in`, local mode only and a 404 otherwise: a token for Local user, signed with a secret kept in `data/local-secret`, which is made on first use. `GET /api/me`: the person, after `remember` |
| `backend/main.py` | Lifespan: `auth.read_settings()` first, so a bad mix stops the start, then `open_database(settings.database_url())`, then `migrate.prepare`. Every router except `session`'s open routes depends on `signed_in`. A plain ASGI middleware, `ViewerTimeZone`, reads `X-Time-Zone` into the context variable, using UTC when it's missing or unknown. Allowed hosts are localhost, plus `RENDER_EXTERNAL_HOSTNAME` when Render sets it. When `frontend/dist` exists (or `ACCOUNTABLE_FRONTEND` names another folder), the app serves its files, and any path not under `/api` gets `index.html` |
| `backend/records.py` | `add()` takes the person and fills `created_by`. A new `changed()` fills `updated_at` and `updated_by`. The lists and opened records add `created_by_name`, `created_at`, `updated_by_name` and `updated_at`, by joining `users` twice. `to_minute()` turns a UTC time into the viewer's local minute |
| `backend/timeline.py` | Activities carry `created_by_name`. Times go out through `to_minute()` |
| `backend/schemas.py` | `happened_at` is read in the viewer's time zone and kept in UTC. "Can't be in the future" compares UTC with UTC |
| `backend/routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Take the person from `signed_in`, add with `created_by` and change with `changed()`. In a move, only the moved deal is marked changed, not the deals that shift around it. A record deleted by someone else is still a 404 |
| `backend/seed.py` | Refuses when `DATABASE_URL` points at Postgres, and says why, before connecting. Otherwise `migrate.bring_up_to_date`, then `migrate.fill`. No more `create_all` |
| `backend/tests/conftest.py` | Autouse: removes the three settings from the environment, and, for the whole session, blocks outgoing network connections: Python's sockets, and psycopg's synchronous `connect`, which goes through libpq in C and so past the sockets, unless every host is this computer's. `AsyncConnection` and `psycopg_pool` aren't guarded, since nothing uses them. `Api` signs in as Local user by default. New helpers: `api.as_person(id, name, email)`, `api.signed_out()` and `api.in_time_zone(zone)` |
| `backend/tests/test_auth.py` (new) | See "Proof" |
| `backend/tests/test_migrations.py` (new) | See "Proof" |
| `backend/tests/test_people.py` (new) | See "Proof" |
| `backend/tests/test_serving.py` (new) | See "Proof" |
| `backend/tests/test_no_network.py` (new) | Not planned, from Deploy's harness review: "Proof" listed a test of the network block, but none had been written. See "Proof" |
| `backend/tests/test_postgres.py` (new) | Not planned, from Deploy's harness review: Postgres behaved in a way the SQLite tests couldn't see twice in this change. See "Proof" |
| `backend/tests/test_settings.py`, `test_startup.py`, `test_records.py`, `test_timeline.py` | Updated for sign-in, UTC and who added a record. `routes/dashboard.py`, `sample_data.py` and the other tests needed no change: `today()` became the viewer's inside `settings.py`, and `migrate.fill` moves the sample times to UTC |

**Uses:** nothing from the other parts.

### Part B: frontend sign-in and who added it

| File | Change |
|---|---|
| `frontend/package.json`, `package-lock.json` | Add `@supabase/auth-js`. Add a `build` script, `vite build` |
| `frontend/src/lib/session.ts` (new) | Reads `/api/config` once, then gives one interface either way: A `Session` class, given to the app by `SessionProvider`. `useSession()` returns `{ view, tryAgain, signIn, signInLocally, signOut }`, where `view.status` is `'loading' \| 'unreachable' \| 'signed-out' \| 'signed-in'`, with `local` and `person`. `SessionProvider` connects the session's `currentToken()` and `ended()` to `api.ts`. `start()` called twice at once, as strict mode does, asks once. `Session.signedInAs(person)` is for tests. Supabase mode uses `@supabase/auth-js`, which keeps the session in `localStorage` and renews it. Local mode keeps the token from `/api/local-sign-in` in `localStorage` |
| `frontend/src/lib/api.ts` | Sends `Authorization: Bearer <token>` and `X-Time-Zone` on every request. A 401 tells `session.ts` the sign-in has ended, through `connectSession({ currentToken, ended })`. `NOT_RESPONDING` becomes "Accountable isn't responding. Check your internet connection, then try again" |
| `frontend/src/lib/people.ts` (new) | `initials(name)` and `addedBy(name)`, which gives "Sample data" for an empty name |
| `frontend/src/lib/types.ts` | `Authored`: `created_by_name`, `created_at`, `updated_by_name` and `updated_at`, on organizations, contacts and deals, and `created_by_name` on timeline activities. `Person` |
| `frontend/src/lib/queries.ts` | A load refused with a 401 isn't tried again, since the sign-in screen is already showing |
| `frontend/src/components/fields.tsx` | `TextInput` takes `signIn: 'email' \| 'password'`, which sets the field's type and what browsers and password managers may fill in |
| `frontend/src/components/messages.tsx` | `Loading` is exported, for `SignedIn` to use while it finds out who is signed in |
| `frontend/src/pages/sign-in.tsx`, `sign-in.module.css` (new) | The sign-in screen in `sign-in.md`, in both modes, with the local variant |
| `frontend/src/components/signed-in.tsx`, `signed-in.module.css` (new) | Shows the sign-in screen until someone has signed in, then its children, at the same address. While it finds out, "Loading"; when the API doesn't answer, the "not responding" message with Try again. On sign-out it clears the query cache. With no menu bar, there's no toggle to follow the computer between light and dark, so it calls `useMode()` itself on those screens. Phase 3 switched it to `useTheme()` |
| `frontend/src/components/added-by.tsx`, `added-by.module.css` (new) | "Added by Dana Reyes, Dec 18" and "Last changed by …", under a record's name |
| `frontend/src/app.tsx`, `app.module.css` | Wraps the layout in `SignedIn`, and imports `TopBar` from Part C in place of the `Header` written here today. Header styles move out to Part C's file |
| `frontend/src/pages/record-page.tsx` | `RecordHead` shows `AddedBy` |
| `frontend/src/pages/organization.tsx`, `contact.tsx`, `deal.tsx` | Pass the who-added fields. The deal page's "Created" row goes, because the added line replaces it |
| `frontend/src/components/timeline.tsx`, `frontend/src/pages/dashboard/recent-activity.tsx` | Show who added each activity: "Call added by Dana Reyes, Dec 14, 3:20 PM" in the timeline, and "Call with Joel Friedman, added by Dana Reyes" on the dashboard |
| `frontend/src/test-app.tsx`, `lib/testing.ts`, `pages/testing.ts` | `renderApp` takes `{ session }`, and starts signed in as Local user with `Session.signedInAs`, so page tests need no `/api/config` or `/api/me` answers. `lib/testing.ts` adds `addedByDana` for test records, and `standInAuth` and `supabaseConfig` to stand in for Supabase |
| Tests: `lib/session.test.ts`, `lib/people.test.ts`, `pages/sign-in.test.tsx`, `components/signed-in.test.tsx`, `components/added-by.test.tsx` (new); `lib/api.test.ts`, `lib/queries.test.tsx`, `app.test.tsx`, `components/timeline.test.tsx`, `pages/*.test.tsx`, `pages/dashboard/*.test.ts`, `pages/pipeline/pipeline.test.tsx`, `records/*.test.tsx` (updated) | See "Proof" |
| `e2e/sign-in.spec.ts` (new), `e2e/problems.spec.ts`, `e2e/timeline.spec.ts` | See "Proof" |

**Uses:** Part A's API shapes above. Part C's `TopBar` from `frontend/src/components/top-bar.tsx`, which takes no props. Part E's `signedIn` option and `api` fixture.

### Part C: the menu bar and the user menu

| File | Change |
|---|---|
| `frontend/src/components/top-bar.tsx`, `top-bar.module.css` (new) | Phase 1: today's `Header` and its styles, moved as they are. Phase 2: adds `SearchBox` between the sections and the actions. Phase 3: `UserMenu` replaces `ModeToggle`, after Add deal at the right end. `top-bar.module.css` needed no change |
| `frontend/src/components/user-menu.tsx`, `user-menu.module.css` (new) | The round initials button and the menu in `common.md`: name and email, Theme (Light, Dark, System, as a single-selection section), Sign out. React Aria's `MenuTrigger` and `Menu`. The name and email are a plain block above the `Menu`, not items, so only Theme and Sign out can be focused. The tick is the existing `CheckIcon`. The ticked theme has the pill's fill, as `look.md` says. The button has a "Your menu" tooltip, as the toggle had. `UserMenu` calls `useTheme()` itself, since it's always in the menu bar, so the theme applies while the menu is closed |
| `frontend/src/lib/mode.ts` | `useTheme()` returns `{ theme: 'light' \| 'dark' \| 'system', mode, choose }`, replacing `useMode` and `choiceAfterClick`. Light or Dark is saved under `accountable-mode`, even when it matches the device, and only System removes the saved choice. The key and its values don't change, so the script in `index.html` stays as it is, and a choice saved by the old toggle carries over. `signed-in.tsx`'s `FollowMode` calls it in place of `useMode` |
| `frontend/src/components/mode-toggle.tsx`, `.module.css`, `.test.tsx` | Deleted |
| `frontend/src/components/icons.tsx` | Sun and moon go. The menu uses the tick already there |
| Tests: `components/top-bar.test.tsx`, `components/user-menu.test.tsx` (new); `lib/mode.test.ts` (updated) | See "Proof" |
| `e2e/mode.spec.ts` (rewritten as the theme in the user menu), `e2e/shell.spec.ts`, `e2e/sign-in.spec.ts` (the sign-out case), `e2e/screens/hide-toggle.css` (renamed `hide-user-menu.css`, named in `e2e/screens/playwright.config.ts`; `screens.spec.ts` needed no change) | See "Proof". `e2e/dashboard.spec.ts` changed one line: its keyboard test tabs from Add deal to the chart, and the initials button now sits between them |

**Uses:** Part B's `useSession()` for the name, email and `signOut`. Part D's `SearchBox` from `frontend/src/components/search-box.tsx`, which takes no props.

### Part D: search

| File | Change |
|---|---|
| `frontend/src/lib/search.ts` (new) | A pure function, `searchRecords(lists, text)`: from the three lists and the typed text, the groups in `search.md`, with names that start with the text first, then alphabetical order, five a group (`shown`, with the rest in `hidden`), and the matched part marked. Case is ignored with `toLocaleLowerCase('en-US')`, keeping the mark in place when lower-casing changes a name's length. Blank text finds nothing |
| `frontend/src/components/search-box.tsx`, `search-box.module.css` (new) | React Aria's `ComboBox` with a section for each group, the detail line, "Show all 9", the keyboard behavior and the "Nothing matches" message. It uses `useOrganizations`, `useContacts` and `useDeals` from `lib/queries.ts`, loaded when the box is first focused: those hooks can't be switched off, so a small component inside the box that calls them is put on the page at the first focus. "Show all 9" is the group's last option, so the keyboard reaches it, and opens the rest in place until the text changes. The box allows custom text, so clicking away keeps it, and so has its own Escape: React Aria's doesn't clear custom text. The list opens only once something is typed, or an empty, focused box would hide the page from screen readers. Typed before the lists are in, it says "Loading", and if one can't load, the "not responding" message, rather than "Nothing matches". A result's detail keeps to one line, at most 60% of the row, and a long organization name ends in an ellipsis |
| Tests: `lib/search.test.ts`, `components/search-box.test.tsx` (new) | See "Proof" |
| `e2e/search.spec.ts` (new) | See "Proof" |

**Uses:** the list queries that already exist. Nothing new from the other parts.

Search runs in the browser, on the lists the tables already load, as the tables' own search does. That makes it the same on SQLite and Postgres by construction: no `LIKE` and no `lower()`, whose handling of letters beyond ASCII differs between the two. It needs no new API. At a few hundred records it's instant. If Accountable grows past a few thousand, search moves to the server.

### Part E: running, deploying, the shared end-to-end setup and docs

| File | Change |
|---|---|
| `package.json`, `frontend/package.json` | `dev:backend` runs `scripts/backend.mjs`. New `dev:local`, at port 5270 with its API at 8270, so it doesn't clash with `npm run dev` (5280) or the end-to-end tests (5281 and up). New `build`, building the frontend with `vite build`, and `start`, `node scripts/backend.mjs --serve`, serving the built app at port 8260 the way Render does |
| `scripts/backend.mjs` (new) | Starts the API with `uv run uvicorn`. It loads `.env` with Node's own `process.loadEnvFile()` when the file exists, and with `--local` it removes the three settings instead. `uv run --env-file` isn't used, because it fails when there's no `.env`. `--serve` uses `PORT` or 8260 in place of `ACCOUNTABLE_API_PORT` or 8280. It listens on 0.0.0.0 only on Render (`RENDER` is set), and on 127.0.0.1 everywhere else. Once the app answers, `--serve` prints its address and how it signs in, since uvicorn says nothing at the warning log level. This replaces the planned `scripts/start.mjs`, which would have repeated it |
| `scripts/dev-local.mjs` (new) | `npm run dev:local`: both servers through concurrently's API, with the ports set for them, since a port can't be set in an npm script in a way Windows also reads |
| `.gitignore` | `local-secret`, the secret beside the local database that signs Local user's tokens |
| `eslint.config.js` | Not planned: ignores `.claude/worktrees/`, where the agents that built phases 2 and 3 kept their copies of the repo, which ESLint read and failed on |
| `frontend/src/styles/tokens.css`, `tokens.test.ts`, `frontend/src/components/button.module.css` | Not planned, found by ui-check: the main button's text in dark mode was Sea Mist, where `look.md` says Midnight in both modes. A new `--action-ink` token, with its contrast checked in both modes |
| `render.yaml` (new) | One free web service. The build installs uv with pip, runs `uv sync --frozen` and `npm ci`, then `npm run build`. The start command is `npm start`, on Render's `PORT`, and the health check is `/api/config`. `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are declared with `sync: false`, so their values are entered in Render's dashboard. `PYTHON_VERSION` is 3.12 and `NODE_VERSION` 24 |
| `playwright.config.ts`, `e2e/environment.ts` | The API server starts with the three settings set to empty, whatever the shell or `.env` holds. `ACCOUNTABLE_NOW` becomes the UTC moment of 10:00 in Los Angeles |
| `e2e/fixtures.ts` | A `signedIn` option, on by default: a token from `/api/local-sign-in` goes into `localStorage` before the first page loads, once only, so signing out and reloading stays signed out. `test.use({ signedIn: false })` starts signed out. An `api` fixture is the API signed in as Local user, in the tests' time zone, for tests that set up data directly. `pipeline.spec.ts` and `problems.spec.ts` use it in place of `page.request` |
| `e2e/helpers.ts` | `menu()` and new helpers for the user menu and search box, so Parts B, C and D share them |
| `.claude/agents/ui-check.md` | Port 5270 in place of 5281 |
| `docs/specs/system.md` | See step 0 |
| `docs/specs/search.md` | One line: it runs in the browser on the lists |
| `docs/TECH_STACK.md` | Supabase and Render are now, not later |
| `.github/workflows/ci.yml` | Not planned, from Deploy's harness review: a Postgres service, `postgres:17-alpine`, and `ACCOUNTABLE_TEST_POSTGRES` set for `npm run check:quick`, so `test_postgres.py` runs on every push |
| `docs/STATUS.md` | How to run each way, the settings, `npm run dev:local`, `npm start`, deploying, and the review section at Deploy |

**Uses:** Part A's `/api/local-sign-in` and the `ACCOUNTABLE_FRONTEND` variable.

### New dependencies

The intent asks for a case for each one.

- **`alembic`:** migrations have to run on start-up, on both SQLite and Postgres. SQLAlchemy Core has no way to add a column without raw SQL, which `TECH_STACK.md` rules out. Alembic is SQLAlchemy's own migration tool, and its batch mode handles SQLite's limited `ALTER TABLE`.
- **`psycopg[binary]`:** SQLAlchemy needs a driver to reach Postgres. psycopg 3 is the one SQLAlchemy recommends. The binary build needs no compiler on Render or on Windows.
- **`pyjwt[crypto]`:** the backend must check each Supabase token itself, against the project's published keys, and checking a signature by hand would mean writing cryptography ourselves. Its `PyJWKClient` fetches and caches the keys. The alternative, asking Supabase about every request, adds a network round trip to each one and fails whenever Supabase is slow.
- **`tzdata`:** the viewer's time zone comes as a name, such as America/Los_Angeles. Python's `zoneinfo` reads names from the system on Mac and Linux, but Windows has no such database. `tzdata` is the official stand-in. It's pure data, with no code.
- **`@supabase/auth-js`:** signing in, keeping the session across reloads and tabs, and renewing the token before it runs out, are what the library does well and what's fiddly to write. It's the sign-in client from inside `@supabase/supabase-js`, without the database, storage and realtime clients we don't use.

## Order of work

Each step ends with `npm run check:quick` passing, and each phase with `npm run check`. Tick each box as its step is done.

### Step 0: the spec matches the plan

- [x] Part E: in `docs/specs/system.md` and `.claude/agents/ui-check.md`, move `npm run dev:local` to port 5270, because the end-to-end tests already use 5281. Give `npm start`'s address, 8260. Note that `/api/config` and `/api/local-sign-in` are the only routes that need no sign-in. Add `/api/config`, `/api/local-sign-in` and `/api/me` to the API table, the five new libraries to the Libraries table, and a line that the top-bar search runs in the browser.

### Phase 1: sign-in and the database

- [x] **1.1 Part A, the database.** `settings.database_url()`, `open_database(url)`, the Alembic setup, migration 0001, and `migrate.prepare` replacing the lifespan's `has_table` check and `seed.py`'s `create_all`. No behavior changes yet. Tests: migration 0001 matches today's tables, and an old file is marked and kept.
- [x] **1.2 Part A, time.** The context variable and the `X-Time-Zone` middleware. `now()` in UTC, `today()` as the viewer's, `to_minute()` and `happened_at` converting, sample data in Los Angeles time. Migration 0002's move to UTC. Existing tests keep passing with UTC as the default zone.
- [x] **1.3 Part A, sign-in.** `auth.py`, `routes/session.py`, every router behind `signed_in`, the settings check at start-up, and allowed hosts. `conftest.py` signs in by default and blocks the network.
- [x] **1.4 Part A, who added it.** Migration 0002's `users` and columns, `remember`, `add` and `changed`, names in the lists, the opened records and the timeline. `seed.py` refuses on Postgres.
- [x] **1.5 Part A, serving the built app.** Static files and the `index.html` fallback.
- [x] **1.6 Part E, running.** `scripts/backend.mjs`, `dev:local`, `build`, `start`, the end-to-end servers started with empty settings, `ACCOUNTABLE_NOW` in UTC, and the `signedIn` fixture. All the existing end-to-end tests pass signed in.
- [x] **1.7 Part C, the top bar moved.** `top-bar.tsx` with today's `Header`, unchanged. Do it with 1.8, since `app.tsx` imports it.
- [x] **1.8 Part B, the frontend.** `session.ts`, `api.ts`, the sign-in screen, `SignedIn`, `test-app.tsx`. Then `people.ts`, `AddedBy`, the record pages, the timeline and recent activity.
- [x] **1.9 Part B, end-to-end.** `sign-in.spec.ts`, plus the updates to `problems.spec.ts` and `timeline.spec.ts`.
- [x] **1.10 Part E, deploying.** `render.yaml` (written, and `npm run build` checked). Then, by hand with the person: set the three settings in `.env`, run `npm run build` and `npm start`, and sign in against Supabase (success criterion 6). Then create the Render service from `render.yaml`, enter the settings, deploy, and sign in at the `onrender.com` address. Done on December 23, 2026, after the merge. The service was made as a Blueprint from `main`, on Render's Python runtime with Node 24 from `NODE_VERSION`. `lefthook install`, which `npm ci` runs, didn't stop the build. The person signed in at the `onrender.com` address with a real Supabase user, and the team's data showed. Checked from outside, signed out: every API route answers 401, `/api/local-sign-in` is a 404, and Supabase's Data API, with the publishable key, reads no row of any table and is refused a new one by row-level security.
- [x] **1.11** `npm run check`, with and without the settings in `.env` (success criterion 1). Then run `npm run dev:local` and have ui-check look at the sign-in screen and every page. Passed with the settings in `.env`, run by the person as well as here. ui-check ran after phases 2 and 3, on the sign-in screen and every page together.

### Phase 2: search

Phases 2 and 3 were built side by side, each by its own agent in a git worktree from the end of phase 1, then brought together in one checkout, where `TopBar` got both the search box and the user menu. So 2.4's check is run with 3.5's.

- [x] **2.1 Part D.** `search.ts` and its tests first, then `SearchBox` and its tests.
- [x] **2.2 Part C.** `TopBar` places `SearchBox`.
- [x] **2.3 Part D, end-to-end.** `search.spec.ts`.
- [x] **2.4** `npm run check`, then ui-check on the search box in both modes.

### Phase 3: the user menu

- [x] **3.1 Part C.** `useTheme()` and its tests, then `UserMenu` and its tests.
- [x] **3.2 Part C.** `TopBar` replaces `ModeToggle` with `UserMenu`. The toggle's files are deleted.
- [x] **3.3 Part C, end-to-end.** `mode.spec.ts` rewritten, `shell.spec.ts`, and the screens check with `hide-user-menu.css` (the baselines are made again by hand, since they're kept only on this computer).
- [x] **3.4 Part E, docs.** `STATUS.md`, `TECH_STACK.md`, and `docs/specs/` wherever the build turned out differently.
- [x] **3.5** `npm run check`, then ui-check on every page with the new menu. The reviewer and ui-check's findings, and what was fixed, are under "Review" in `docs/STATUS.md`.

## Risks

- **Supabase's signing keys.** Checking tokens against published keys works only if the project signs them with asymmetric keys, the default for new projects. An older project that signs with a shared secret publishes no keys, and would have to be switched in Supabase's dashboard under JWT signing keys. Check this before 1.3 is called done, by signing in for real once.
- **The display name's key.** The name Supabase's dashboard sets is read from `user_metadata.display_name`, with `full_name` and `name` as fallbacks. If the dashboard stores it under another key, names fall back to the email. Check it with a real person in 1.10. Not settled there: the name shown matched the start of the person's email, which is also the fallback.
- **Reaching Postgres from Render.** Supabase's direct connection is IPv6 only, and Render's free plan can't reach it. `DATABASE_URL` must be the session pooler's address. The transaction pooler breaks psycopg's prepared statements, so don't use it. `STATUS.md` says which address to copy.
- **Node on Render.** The build needs Node for the frontend and uv for the backend in one service. If Render's Python runtime has no Node 24, `render.yaml` uses a Dockerfile in place of the native runtime. Find out at 1.10, before anything else is deployed. It has: no Dockerfile was needed.
- **Free plans sleep.** Render's free service sleeps after about 15 minutes and takes about a minute to wake, as the spec says. Supabase pauses a free project after a week with no use, and it has to be restored in its dashboard.
- **The time zone context variable.** FastAPI runs sync routes in a thread pool. The variable is set in plain ASGI middleware, not Starlette's `BaseHTTPMiddleware`, so the thread copies it. A test sends two requests in different zones and checks each one's `today`.
- **Moving old times to UTC.** Migration 0002 moves the local SQLite file's times by the computer's offset at the date of each row, which is right except within the hour when the clocks go back. That's acceptable for local sample data. Postgres starts empty, so nothing moves there.
- **The stand-in reaching production.** Local mode turns on only when all three settings are missing. `auth.py` refuses it whenever `DATABASE_URL` points at Postgres, and whenever `RENDER` is set, which Render sets on every service, so leaving the settings blank in Render's dashboard stops the app rather than opening it to anyone. A test checks every combination.
- **Unit test speed.** Each unit test must take under a second on this computer. Alembic on a fresh SQLite file takes around a tenth of a second, so the migration tests are kept few. The `api` fixture keeps using `create_all`. The key-checking tests use a P-256 key made once per test session, because making keys is the slow part. Proof includes checking the slowest tests.
- **Several people saving at once.** The one-writer lock in `db.py` works only within one process, and Render's free service runs one, so it's kept. If the service ever runs several workers, Postgres row locks replace it.
- **Old screens baselines.** The screens check compares pixels, and the menu bar changes in phases 2 and 3, so its baselines are made again at 3.3. That check is run by hand, not by `npm run check`.

## Proof

### Unit tests, backend (pytest)

- **`test_auth.py`:**
  - The mode for every combination of the three settings: all three is Supabase, none is local, and anything in between fails at start-up naming what's missing. Local is refused whenever `DATABASE_URL` is Postgres, and whenever `RENDER` is set.
  - A Supabase token is accepted when it's signed by a key in a stand-in key set, with the right audience and issuer.
  - Refused: an expired token, the wrong audience, the wrong issuer, an `alg: none` token, an unknown key, a local token in Supabase mode, and a Supabase token in local mode.
  - The name comes from `display_name`, then `full_name`, then `name`, then the email.
- **Every route but the open two answers 401 without a sign-in.** The test walks every path in `app.openapi()`, so a new route can't miss it (FastAPI 0.168 doesn't list included routers' routes in `app.routes`), and checks that nothing was written.
- **`/api/config`** gives each mode's answer. **`/api/local-sign-in`** is a 404 in Supabase mode. **`/api/me`** gives the person.
- **`test_people.py`:**
  - A record added by Dana shows Dana, and its changed fields stay empty.
  - Changing it as Sam shows Sam as the last to change it.
  - Moving a deal marks only that deal.
  - Ticking an activity done marks it.
  - Linking a contact doesn't mark its organization.
  - An organization added from a picker is added by the person saving.
  - Sample records have no `created_by`.
  - A `created_by` sent in the request body is ignored.
  - A changed name shows after that person's next request.
  - A removed person's name stays.
- **Time:**
  - `today` follows `X-Time-Zone`, so at 23:30 UTC a viewer in Los Angeles and one in Tokyo get different dates. An unknown zone, or no header, means UTC.
  - `happened_at` sent as 9:00 in Los Angeles is stored as 17:00 UTC and comes back as 9:00.
  - "Can't be in the future" holds across zones.
  - A deal moved to Won gets the viewer's today.
- **`test_migrations.py`:**
  - A new SQLite file is migrated to head, and the result matches `db.metadata` (Alembic's `compare_metadata` finds no difference).
  - A file made with today's `main` tables is marked, then upgraded with its rows kept and their times moved to UTC.
  - Only a database that was empty is filled.
- **`test_startup.py` and `seed`:**
  - The existing fill-once tests pass through `prepare`.
  - `seed` refuses, and changes nothing, when `DATABASE_URL` is Postgres. The URL is never connected to, because the check runs first.
  - Allowed hosts include `RENDER_EXTERNAL_HOSTNAME` only when it's set.
- **`test_serving.py`:** with a stand-in `dist` folder, `/` and `/deals/12` give `index.html`, an asset gives itself, and `/api/nope` is still a 404 from the API. Without a `dist` folder, nothing is served outside `/api`.
- **`test_settings.py`:**
  - `database_url()` with and without `DATABASE_URL`, including turning `postgresql://` into `postgresql+psycopg://`.
- **`test_postgres.py`,** on a throwaway Postgres named by `ACCOUNTABLE_TEST_POSTGRES`, with roles set up like Supabase's: the app owns the tables, and `anon` and `authenticated` are granted every new table and id counter. Skipped without one, except in CI, where it fails. It must be a Postgres you can lose, since it erases the `public` schema and makes or changes the server's roles. So it refuses an address not on this computer, a host, `hostaddr` or service in the address's query string, and a database not named `accountable_test`.
  - A new database is filled at its first start and matches `db.metadata`.
  - A row can be added after the sample data.
  - Every table has row-level security, so a new table without it fails.
  - `anon` and `authenticated` read no row of any table, `alembic_version` included, and adding one is refused by row-level security.
  - A second start changes nothing.
- **`conftest.py`'s network block, in `test_no_network.py`:** so no test can reach Supabase by accident.
  - An outgoing socket connection raises.
  - A Postgres elsewhere is refused before connecting, through `psycopg.connect`, `Connection.connect` and SQLAlchemy. That covers an address, a host given separately, a list of hosts with one elsewhere, a `hostaddr`, a service, and `PGHOST`.
  - A Postgres on this computer, by name, address or Unix socket, is allowed, for `test_postgres.py`.
- **The existing tests** in `test_records.py`, `test_timeline.py`, `test_dashboard.py`, `test_moves.py` and `test_sample_data.py` pass, updated only for UTC and the new fields.

### Unit tests, frontend (Vitest)

- **`session.test.ts`:**
  - Local mode: signing in stores the token, and a reload stays signed in.
  - Supabase mode, with a stand-in auth client: signing in, a wrong password giving the spec's message, Supabase unreachable giving its message.
  - Signing out clears the token.
  - A 401 from the API signs out.
- **`api.test.ts`:** every request carries the token and `X-Time-Zone`, and the new "not responding" message is used.
- **`people.test.ts`:** initials for "Dana Reyes", "Mary Ann Smith", "dana.reyes" and one-letter names. "Sample data" for an empty name.
- **`sign-in.test.tsx`:**
  - The cursor starts in Email, and Enter signs in.
  - Empty fields give their messages. A wrong password gives one message that doesn't say which field is wrong.
  - "Signing in…" while waiting.
  - No sign-up or reset links.
  - The local variant shows only its button.
- **`signed-in.test.tsx`:**
  - Signed out, any address shows the sign-in screen. Signing in shows that same address's page.
  - Signing out empties the query cache.
- **`added-by.test.tsx`:** both lines, the second left out when never changed, and "Sample data".
- **Record page, timeline and recent activity tests:** show who added it.
- **`search.test.ts`:**
  - Matching ignores case and works on part of a name, including letters beyond ASCII ("Ålborg").
  - Names that start with the text come first, then alphabetical order.
  - Five a group, empty groups left out, and the matched part marked.
  - Only names are searched, not other fields.
- **`search-box.test.tsx`:**
  - Results as you type.
  - Each kind's detail line.
  - "Show all 9" opens the rest in place.
  - The arrows and Enter open a record and clear the box. Escape closes, then clears.
  - "Nothing matches 'smith'".
  - Clicking away keeps the text.
- **`mode.test.ts`:**
  - Light and Dark are saved and win over the device. System clears the choice and follows the device.
  - A choice saved by the old toggle is read the same way.
- **`user-menu.test.tsx`:**
  - The initials are on the button, and its name is "Your menu".
  - The menu shows the name and email, and the theme in use is ticked.
  - Picking a theme switches it and leaves the menu open.
  - Sign out signs out without asking.
  - The menu works by keyboard.
- **`top-bar.test.tsx`:** the sections in order, the search box, Add deal and the initials button, and no dark mode toggle.

### End-to-end tests (Playwright)

- **`sign-in.spec.ts`:**
  - Signed out, `/` and `/deals/12` show the sign-in screen, and a request to `/api/deals` without a token is refused.
  - Signing in as Local user lands on the address that was asked for.
  - A reload stays signed in.
  - Signing out, from the user menu after phase 3, returns to the sign-in screen, and Back doesn't show a record.
- **Existing specs:**
  - The specs in `organizations`, `contacts`, `deals`, `pipeline`, `timeline` and `dashboard` pass signed in, unchanged apart from who-added lines.
  - `timeline.spec.ts` shows "Local user" on a newly logged activity, and "Sample data" on a sample record's page.
  - `problems.spec.ts` uses the new "not responding" message.
- **`search.spec.ts`:**
  - Typing "vant" finds Vantry Logistics, and so does "VANT".
  - Part of a contact's name and part of a deal's name each find theirs, and opening a result lands on its page.
  - Arrows and Enter work, and so does Escape.
  - There's a "Nothing matches" message.
- **`mode.spec.ts`, rewritten:**
  - The theme starts at System and follows the device.
  - Dark is remembered across a reload, whatever the device's setting.
  - System forgets it.
  - The sign-in screen follows the theme.
  - There's no flash on opening.
- **`shell.spec.ts`:** the menu bar's order, and the user menu shows Local user and local@example.com.
- **The screens check** (by hand): baselines made again at 3.3, and the dark shots looked at by eye.

### By hand, with the person

- **Criterion 1:** `npm run check` passes with the settings in `.env` and without them, with the network watched or the settings set to a bad address, so a call to Supabase would fail loudly.
- **Criterion 6:** `npm run build` and `npm start` with the settings, signed in as a real person added in Supabase's dashboard. Then the same at the `onrender.com` address after deploying.
- **ui-check** against `npm run dev:local` after each phase.
- **Postgres, which the tests never use.** The unit tests run on SQLite only. After the id clash in 1.10, the backend suite was run once by hand against a throwaway Postgres in Docker, pointing `settings.sqlite_url` and `settings.database_url` at it. Everything passed but the tests that check SQLite files or settings themselves, and one whose activity points at a contact that doesn't exist, which SQLite allows because it doesn't enforce foreign keys. Migration 0003 was checked there too: a database filled the old way clashes, and the next start repairs it. So was migration 0004, with roles set up as Supabase's are: before it, `anon` read all 83 deals, and after it, none, while the app still sees all 83. `test_postgres.py` now checks it on every push.
- **Unit test speed:** `uv run pytest --durations=10` and Vitest's slowest tests show nothing at or over a second.
