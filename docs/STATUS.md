# Status

The MVP is built. All seven phases of its plan, `docs/changes/mvp/plan.md`, are done, and it does everything in `docs/spec.md`. It has been reviewed against `docs/REVIEW.md`, and "Review" below lists what was found.

The repo has `npm run check`, which runs every check: formatting, lint, types, a secret scan and the tests with coverage. A git hook runs the quick checks before each commit, and GitHub Actions runs `npm run check:quick`, every check but the end-to-end tests, on every push. See "Check" and "Hooks and CI" below.

Dark mode is built, following `docs/changes/dark-mode/plan.md`. It follows the computer's setting until a theme is picked, now under Theme in the user menu (Light, Dark or System), remembers Light or Dark until System is picked, opens without a flash and fades when it switches. Light mode looks exactly as it did before, checked pixel for pixel on every screen. See "Dark mode" below.

Accountable is now for a team, following `docs/changes/multi-user/plan.md`. Each person signs in with Supabase, by email and password. The data is in Supabase's Postgres, and every record shows who added it and who last changed it. A search box in the menu bar finds any organization, contact or deal by name. A menu under each person's initials shows who's signed in, holds the theme (Light, Dark or System) and signs out. Without the Supabase settings, it still runs on this computer as before, on the SQLite file, signed in as a stand-in, Local user. It's deployed on Render's free plan, from `render.yaml`. See "Sign in with Supabase", "Run it the way Render does" and "Deploy to Render" below.

A stage change can now be undone, following `docs/changes/undo-stage-change/plan.md`, on the branch `undo-stage-change`, which isn't merged yet. After a move on the board, on the deal's page or in its form, a message at the bottom of the screen offers Undo for 10 seconds, and later the newest stage change in the deal's timeline offers it, until the deal is saved again. Undo puts back the stage, probability, close date, furthest stage and place in the column. Migration 0005 adds the columns that keep those values. **Until it's merged, run this branch only with `npm run dev:local`, and with `ACCOUNTABLE_DB` set to a scratch file:** `npm run dev` would put migration 0005 on Supabase, and Render, still on `main`, would fail to start, and `main` can't open a `data/accountable.db` that 0005 has been run on either.

The docs are now set up for later changes. `docs/spec.md` describes the whole product, and each change keeps its intent and plan in `docs/changes/<branch name>/`. The MVP's are in `docs/changes/mvp/`. At Deploy, after the review fixes and before the merge, `docs/IMPROVE.md` says how to improve the harness from what went wrong on the change.

## Set up, once

You need an internet connection for this part, and two programs:

- [Node.js](https://nodejs.org) 24 or later
- [uv](https://docs.astral.sh/uv/getting-started/installation/), which also fetches Python 3.12 if it's missing

Then, in the project folder:

```
npm install
uv sync
```

## Start

```
npm run dev
```

Open http://localhost:5280 in a browser. The first start fills Accountable with sample data. After that, every change is kept.

To stop it, press Ctrl+C in the terminal.

If it says port 5280 or 8280 is already in use, Accountable is probably running in another terminal.

How it signs in depends on the settings in `.env`, in the project folder:

- **With no settings**, it uses the SQLite file `data/accountable.db`, and the sign-in screen has one button, **Sign in as Local user**. No internet connection is needed.
- **With all three settings**, it uses Supabase: the team's real data, and real sign-in. See "Sign in with Supabase".
- **With only some of them**, it doesn't start, and says which are missing.

```
npm run dev:local
```

starts a second copy at http://localhost:5270, on the SQLite file and as Local user, whatever `.env` holds. It can run beside `npm run dev`. ui-check uses it, so checking the screens never touches Supabase.

## Sign in with Supabase

Put these three lines in `.env`, in the project folder. Git ignores the file, so the values never reach the repo. Edit it yourself: coding agents are stopped from changing or reading it.

```
DATABASE_URL=...
SUPABASE_URL=...
SUPABASE_PUBLISHABLE_KEY=...
```

From the project's page on supabase.com:

- **`DATABASE_URL`:** **Connect** at the top, then the **Session pooler** address, with your database password in place of `[YOUR-PASSWORD]`. Not the direct connection, which Render's free plan can't reach, and not the transaction pooler, which breaks the database driver.
- **`SUPABASE_URL`:** **Project Settings**, **Data API**: the project URL, as in `https://abcd.supabase.co`.
- **`SUPABASE_PUBLISHABLE_KEY`:** **Project Settings**, **API Keys**: the publishable key, starting `sb_publishable_`. Never the secret key.

Then restart `npm run dev`. The first start makes the tables in Supabase and fills them with the sample data. After that, each start brings the tables up to date and changes nothing else.

- **To add a person:** in Supabase, **Authentication**, **Users**, **Add user**, **Create new user**, with **Auto Confirm User** ticked. There's no sign-up in Accountable.
- **The name shown** comes from the person's display name in Supabase, then the part of their email before the @.
- **The project must sign its tokens with its JWT signing keys,** the default for a new project. An older one using a shared secret has to be switched under **Project Settings**, **JWT Keys**.
- **A free project pauses** after a week with no use, and is restored from its page on supabase.com.

`npm run seed` refuses while `DATABASE_URL` is set, so nobody wipes the team's data by mistake.

## Run it the way Render does

```
npm run build
npm start
```

This builds the frontend, then serves the app and its API as one server at http://localhost:8260, with the settings from `.env`. It says the address and how it signs in once it's ready. It accepts connections only from this computer.

## Deploy to Render

`render.yaml` describes one free web service. Once, on render.com: **New**, **Blueprint**, and pick this repo on GitHub. Render asks for the three settings, the same as in `.env`, and builds and starts the app. After that, each push to the branch it follows deploys again. It was first deployed on December 23, 2026, following `main`. Its address is on the service's page in Render's dashboard.

- It answers at its `onrender.com` address.
- **The free plan sleeps** after about 15 minutes with no visits, and the next visit waits about a minute while it wakes. The data is in Supabase, so nothing is lost.
- **On Render it can't run as Local user:** it refuses to start without all three settings.

## Go back to the sample data

```
npm run seed
```

**This erases everything you've added or changed, without asking.** It works while Accountable is running. Refresh the browser afterwards.

## Test

```
npm test
```

This runs the type check, the frontend and backend unit tests, and then the end-to-end tests. The end-to-end tests need Google Chrome. They use their own ports (5281 and 8281) and a temporary database, and sign in as Local user whatever `.env` holds, so they never touch your data or Supabase, and they can run while Accountable is running. The backend's unit tests also block any connection to the internet, so none can reach Supabase by mistake. That includes psycopg's synchronous connections, which it makes in C, past Python's sockets: only a Postgres on this computer is allowed, for `test_postgres.py`. `psycopg.AsyncConnection` and `psycopg_pool` aren't guarded, since Accountable uses neither. Using one would need the block extended to it.

To run one part: `npm run typecheck`, `npm run test:unit`, or `npm run test:e2e -- pipeline` for a single area.

## Check

```
npm run check
```

This runs every check, and fails if any of them fails:

- **Formatting:** Prettier for the frontend and the end-to-end tests, ruff format for the backend. `npm run format` fixes it.
- **Lint:** ESLint with the recommended TypeScript, React Hooks and accessibility rules, and ruff. Both allow a cyclomatic complexity of at most 15 a function.
- **Types:** tsc for the frontend and the end-to-end tests, ty for the backend.
- **Secrets:** gitleaks, across every commit on every branch and the files in the folder. It allows the git-ignored `.env` and nothing else. Install it once with `brew install gitleaks` (Mac) or `winget install -e --id Gitleaks.Gitleaks` (Windows).
- **Tests:** `npm test`. The unit tests must cover at least 80% of the frontend's code, and 80% of the backend's.

`npm run check:quick` runs the same checks without the end-to-end tests. To run one part: `npm run format:check`, `npm run lint`, `npm run typecheck` or `npm run secrets`.

`backend/tests/test_postgres.py` checks the tables on a real Postgres, set up the way Supabase's is. CI runs it on every push. On this computer it's skipped unless a throwaway Postgres is running in Docker. Every check run while one is set uses it. It must be a Postgres you can lose: the test erases its database's `public` schema, and makes or changes the server's `anon`, `authenticated` and `accountable_app` roles. So it refuses any address not on this computer, and any database not named `accountable_test`:

```sh
docker run -d --rm --name accountable-test-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=accountable_test -p 127.0.0.1:55432:5432 postgres:17-alpine
ACCOUNTABLE_TEST_POSTGRES=postgresql://postgres:postgres@localhost:55432/accountable_test uv run pytest backend/tests/test_postgres.py
docker stop accountable-test-postgres
```

ESLint needs TypeScript 6, because typescript-eslint doesn't support TypeScript 7 yet. So TypeScript 6 is at the root for ESLint, and the frontend keeps TypeScript 7, which runs every type check.

The frontend's unit tests render the whole app with the API stubbed, using `renderApp` in `frontend/src/test-app.tsx`.

## Dark mode

- **Colors are tokens in `frontend/src/styles/tokens.css`**, with a `:root[data-mode='dark']` block for dark mode. Nothing else may name a color: `tokens.test.ts` fails on a hex value, `rgb()`, `hsl()`, `white`, `black` or a brand name such as `var(--midnight)` anywhere else in `frontend/src`. It also checks the contrast of each ink on its background, in both modes.
- **The mode is an attribute on `<html>`**, `data-mode`. A small script at the top of `frontend/index.html` sets it before anything paints, and `useTheme` in `frontend/src/lib/mode.ts` keeps it up to date. System removes the saved choice. Both use the same rule and the same `localStorage` key, `accountable-mode`. `tokens.css` and `base.css` are linked from `index.html` rather than imported, so they apply before the app's script runs.
- **Unit tests have a stand-in for the computer's settings,** `frontend/src/test-computer.ts`, because jsdom has no `matchMedia`. A test can switch the computer to dark, or ask for less motion: `computer.set('(prefers-color-scheme: dark)', true)`.
- **The light-mode comparison** is a one-off check, not part of `npm run check`. It compares every screen in light mode with baselines taken on this computer, pixel for pixel, with the user menu's button hidden (`e2e/screens/hide-user-menu.css`), and saves the dashboard and pipeline pictures in `docs/changes/dark-mode/`:

  ```
  npx playwright test --config e2e/screens/playwright.config.ts
  ```

  The baselines are in `e2e/screens/baselines/`, which git ignores. To take them afresh, delete that folder and run it twice: the first run writes them, and the second checks two runs match. To also save every screen in dark mode for checking by eye, add `DARK_SHOTS=/some/folder` in front.

## Hooks and CI

- **Before each commit,** lefthook formats the staged files, then runs lint, types and gitleaks (`lefthook.yml`). It leaves out the tests so that committing stays quick. `npm install` sets it up.
- **When a coding agent finishes a turn** with uncommitted changes, `.claude/hooks/check-on-stop.mjs` runs `npm run check:quick` and sends any failure back to it. It blocks only once in a row, so it can't loop.
- **On every push to any branch,** GitHub Actions runs `.github/workflows/ci.yml`. It scans for secrets first, so a leak fails the run at once, then runs `npm run check:quick`, with a throwaway Postgres for `test_postgres.py`. It leaves out the end-to-end tests, so they run only on your own computer, with `npm run check`. It needs no secrets.
- **`.env` is the person's own:** `.claude/hooks/protect-env.mjs` stops a coding agent changing `.env` or `.env.*`, apart from `.env.example`, and running any shell command that names one.

## Subagents

Two project subagents, in `.claude/agents/`, both on Sonnet. A coding agent loads them when it starts, so restart it after changing one.

- **reviewer** reviews a branch, a commit or uncommitted work against `docs/REVIEW.md` and reports Important findings, then at most five nits. It only reads files and runs read-only commands such as `git diff`, so it doesn't run the checks.
- **ui-check** opens each page of the running app (`npm run dev:local` first), starting at the sign-in screen, with the Playwright MCP server, takes a screenshot in light and dark mode, checks it against the brand skill and `docs/spec.md`, and reports anything off-brand or broken. It saves the screenshots in `.playwright-mcp/`, which git ignores, and doesn't change code or data: it submits no forms and drags no cards.

## Good to know when changing the code

- Changes to the frontend show at once. After changing the backend, stop and start `npm run dev`.
- The local data is in `data/accountable.db`, which git ignores, beside `data/local-secret`, which signs Local user's sign-ins.
- **The tables change through Alembic migrations,** in `backend/migrations/versions/`. After changing a table in `backend/db.py`, add a migration there too: `test_migrations.py` fails when the two differ. `backend/migrate.py` runs them at every start, on SQLite and Postgres. A migration that adds a table on Postgres also turns on its row-level security, as 0004 did for the rest, or Supabase's Data API can reach it.
- **The unit tests run on SQLite, all but `test_postgres.py`.** Postgres differs in ways they can't see: it hands out ids from a counter that rows inserted with their own id don't move (migration 0003 fixes that for the sample data), it has row-level security (migration 0004), and it enforces links between tables, which SQLite here doesn't. `test_postgres.py` checks the first two, and fails when a table has no row-level security. A change to the data's shape is worth a run of it on this computer before pushing.
- All code gets the time from `backend/settings.py`. Times are stored in UTC. The browser sends its time zone in `X-Time-Zone` with each request, and the server shows times and works out "today" in it. Tests set the clock with `ACCOUNTABLE_NOW`, a UTC moment.
- **Every API route needs a sign-in** except `/api/config` and `/api/local-sign-in`. `test_auth.py` walks every route the API lists and fails if a new one answers without a sign-in. Backend tests sign in as Local user through `Api` in `conftest.py`, and frontend page tests start signed in through `renderApp`.
- A date field that's only partly filled in holds `UNFINISHED`, from `frontend/src/lib/validate.ts`, so a form can refuse it. Any new check on a date has to allow for it.
- `backend/records.py` holds the queries that several routes share. It isn't in the plan's list of files.
- **CI no longer runs the end-to-end tests, so nothing runs them on Linux.** When it did, some passed on a Mac and failed there: headless Chrome on Linux hides its scrollbars, and a slower machine shows timing races that a fast one hides. The unit tests still run on Linux in CI.
- **CI's runner is much slower than a Mac for the frontend tests,** because `npm run check:quick` runs every check side by side on its 4 cores. The slowest test, adding a deal in `deal-form.test.tsx`, takes about 0.5s on a Mac and took up to 5.2s there, which went over Vitest's default limit of 5s on December 23, 2026, after a push that changed only docs. `frontend/vite.config.ts` now gives each test 15s. A test that comes close to that on CI is worth splitting or making cheaper; `gh run view <run id> --log` shows each test's time.
- **The end-to-end tests fake the clock** (`page.clock.install` in `e2e/fixtures.ts`), and that includes `requestAnimationFrame`. A test that waits on it isn't waiting for the screen to redraw. The `arrows` helper in `e2e/pipeline.spec.ts` shows how to wait for real frames, and for dnd-kit to stop scrolling the page.
- **The `watch` helpers in `e2e/pipeline.spec.ts` and `e2e/timeline.spec.ts` sample with `requestAnimationFrame`** under the fake clock, so they look on a timer rather than as the screen redraws. That makes them more likely to catch a state that lasts only a moment, not less, so when one fails, suspect the app first. The timeline's caught a real bug in CI: see "Review".
- **Vite's proxy to the API opens a new connection for each request** (`frontend/vite.config.ts`). With Node's default of reusing connections, about one run in ten of a test that sends many requests in a row lost one, which never answered, so the test timed out. Found on December 22, 2026, in `problems.spec.ts`, and it was there before dark mode.
- **React Query hands new data to the page a moment after `setQueryData` or a refresh,** not in the same step, so `flushSync` can't make a card show in its new place from the cache alone. The board keeps the deals with an undo applied in its own state until the loaded ones change (`undone` in `pipeline.tsx`), so a card can slide back as soon as the undo is saved.
- **A branch with a new migration can't share a database with `main`:** `main` refuses to start on a database a later migration has been run on. Run such a branch with `ACCOUNTABLE_DB` set to a scratch file, which starts with the sample data, until it's merged.
- **After a pointer drag, dnd-kit stops the next click for 50ms,** with a listener shared by every test. A unit test file that drags with the pointer needs the `afterEach` wait in `frontend/src/pages/pipeline/pipeline.test.tsx`, or the next test's drop opens a deal.

## Review

What each change's review found, so that `docs/IMPROVE.md` can tell when a mistake happens twice.

### Undo a stage change

Reviewed on December 24, 2026, by the reviewer and by ui-check, with the message checked by hand in both modes. Nothing blocked the merge. The branch was never pushed, so CI hasn't run on it. These were found and fixed:

- **A deal's undo message could outlive the undo.** Moving the same deal again before Undo was pressed, or saving it in its form, left the message up, and its Undo would then be refused, or on the board, after two quick drags, undo the second move while the message named the first. The message now goes when its deal moves or is saved again, and a move saved after a later one of its deal offers none.
- **A double click on the timeline's Undo** sent a second undo, which was refused, and said so, though the first had worked.
- **The refreshed deals reach the board a moment after the undo is saved,** too late for the card to slide back. The board keeps the deals with the undo applied until the loaded ones change. This is the second time data that hadn't arrived yet showed a screen out of date, after the MVP's ticks, so `docs/REVIEW.md`'s bugs pass now asks about it.
- **`onUndone?.(await sendUndo(id))` sent nothing without an `onUndone`,** since an optional call that isn't made doesn't work out its arguments. Found by switching the fix off, as `AGENTS.md` asks.
- **A message area for every screen broke eight existing tests,** which look up the screen's only `status` or `alert`. The message's areas are live regions with no role instead.
- **The backend test of what undo puts back** left out the dashboard's recent activity, which the plan's Proof promised.
- **A frontend test claimed more than it proved:** it checked that the undo request had no body, which is true whether or not one is sent. Caught before the commit. It's the second time, after dark mode's, and `docs/REVIEW.md`'s tests pass already says a test claims no more than it covers, so nothing new was added for it.

These are small, and still there:

- **After Undo in the message, reached by a click with nothing focused before,** the focus is lost on the Deals table and other pages that don't set it themselves. The board and the deal page set it.
- **An Undo of a form save made on the board** moves the card without sliding it.
- **The board's undo message and the news of an added deal** can show at once, if a deal is added and a card moved to another column within 8 seconds.

### Sign-in, search and the user menu

Reviewed on December 22, 2026, by the reviewer and by ui-check on every page in both modes. The reviewer's second round found two Important findings, the Data API and the stand-in on Render below, both fixed before the merge. Its third, of the Postgres check and the network block added at Deploy, found nothing Important. Phases 2 and 3 were built side by side by two agents, each in a git worktree, and brought together by hand. These were found and fixed:

- **Postgres handed out ids the sample data already used,** so the first change on Supabase failed. Rows inserted with their own id don't move Postgres's id counter, and the unit tests run only on SQLite, so none could see it. Migration 0003 and `advance_ids` fix it.
- **The search box said "Nothing matches" before it had anything to search,** while its lists were still loading or when one failed. It now says "Loading", or that Accountable isn't responding.
- **The ticked theme in the user menu had no fill,** where `look.md` gives it the pill's.
- **A search result with a long organization name took two lines.**
- **The subagents' worktrees started from `main`,** not the branch, and had to be reset before work began. One agent's `npm ci` also emptied the main checkout's `node_modules`. And ESLint read the worktrees, inside `.claude/worktrees/`, so `npm run check` failed while they were there. `eslint.config.js` now ignores that folder.
- **In dark mode, the main button's text was Sea Mist, not Midnight,** on Add deal, Log call and the sign-in button, where `look.md` says Midnight in both modes. It was there before this change: `.main` in `button.module.css` set no text color. It now uses `--action-ink`, and `tokens.test.ts` checks its contrast in both modes.
- **Two search behaviors were tested only in jsdom:** "Show all" and clicking away. Both now have end-to-end tests, and the menu bar's order test includes the search box.
- **Supabase's Data API could reach every table with the publishable key, no sign-in needed.** Supabase serves the `public` schema at `https://<project>.supabase.co/rest/v1/…`, and Accountable's tables were there without row-level security, while `/api/config` gives the key to every browser. Found from the Data API's own queries in Query Performance, and shown on a throwaway Postgres set up like Supabase: `anon` read all 83 deals. Migration 0004 turns on row-level security for every table, with no policies, and after it `anon` sees nothing. Turning off the Data API in the project's settings would also do, since Accountable doesn't use it.
- **The stand-in could have switched on in the deployed app.** With all three settings left blank in Render's dashboard, the app started in local mode, where anyone can sign in as Local user. `auth.py` now refuses to start when `RENDER` is set without them.
- **Twice in this change, Postgres behaved in a way the SQLite tests couldn't see:** the id counters, then the Data API. So `test_postgres.py` now checks a new database on a real Postgres in CI, with roles set up like Supabase's. It fails on either mistake: with migration 0004 or `advance_ids` switched off, 6 of its 8 tests fail.
- **The tests' network block didn't cover Postgres,** and the test the plan said checks the block had never been written. psycopg connects through libpq, in C, past the Python sockets the block patched, so a test given a Supabase address would have reached it. The block now refuses any synchronous psycopg connection to a Postgres not on this computer, and it's in place for the whole session, before any fixture. `test_no_network.py` checks it: without the Postgres guard, 8 of its 13 tests fail.
- **A check by hand passed for the wrong reason.** The first check of migration 0004, on a throwaway Postgres, said `anon` couldn't add a row. It was refused on the id counter, not by row-level security, because the setup granted `anon` the tables but not the id counters, as Supabase does. `test_postgres.py` grants both, and checks that the refusal names row-level security.
- **`test_postgres.py` could have erased a database worth keeping.** It checked only that the host was this computer's, so a local dev database, or a tunnel to a remote one, would have been wiped, and a host in the address's query string would have overridden the check. It now needs a database named `accountable_test` and refuses such a host. And `STATUS.md`'s `docker run` published the test Postgres, password `postgres`, on every network, where it's now on `127.0.0.1` only.

These are small, and still there:

- **Phone numbers in the Contacts table are in Instrument Sans.** `look.md` puts amounts, counts and percentages in JetBrains Mono, but doesn't say whether that covers phone numbers.
- **A person removed or banned in Supabase stays signed in until their token runs out,** about an hour, because the server checks a token's signature and never asks Supabase. That follows from the plan's choice, and roles aren't in this change.
- **`data/local-secret` is made on first use with no lock and the default file permissions,** so two first requests at once could each write a different secret, and one sign-in would fail. It's on this computer only.
- **With `CI` set in a shell on this computer, `test_postgres.py` fails rather than skips** when no Postgres is named. That's on purpose, so CI can't skip it, and its docstring says so.

### Dark mode

Reviewed on December 22, 2026. Nothing blocked the merge. These were found and fixed:

- **The plan didn't say what was built.** It left out the fix to Vite's proxy, said in its dark-mode check of every section that popovers were black when they're `#0B2D39`, and still placed the `matchMedia` stand-in in `test-setup.ts`. The second time a plan drifted from the build, after the MVP's unticked boxes, so `AGENTS.md` now says to keep `plan.md` true to what was built.
- **A test claimed more than it proved.** "Quick switches end on the last one, whatever order their fades finish in" only ever had one fade waiting. It's now named for what it proves, that a quick switch back isn't undone when the fade before it finishes.

### The MVP

Reviewed on December 21, 2026. These were found and fixed, each with a test except the last:

- **A half-filled date was ignored.** A follow-up typed without its year was dropped, and a date with a part deleted kept its old value, both without a message. The form now refuses it.
- **Deleting a record with something typed in its log** asked "Leave without saving?" after the record had already gone.
- **Two quick ticks in a timeline** made each other come undone for a moment. That fix left a gap, found by CI on December 22: a saved tick was dropped before the refreshed timeline arrived, so for a moment the box showed unticked, even after a single tick. A saved tick now stays until the timeline changes.
- **The record picker's message** told you to choose "Add 'Vantry Logistics'" when that organization already existed, so the list didn't offer it.
- **The API answered to any host name,** so a website could in theory have pointed its own name at this computer and read the data. It now answers only to `localhost` and `127.0.0.1`.
- **The checkboxes in the plan** were never ticked.

These are small, and still there:

- **Search also matches text that isn't on screen.** "https" finds every organization with a website, and "2026-12" finds deals by the date as it's stored.
- **Broken text sent straight to the API,** such as half an emoji (`"\ud83d"`), gives a 500 error instead of a message. Nothing is saved.

## After the MVP (ideas for later)

- **Undo a stage change, from the board or the deal page.** Built on December 24, 2026, on `undo-stage-change`; see the top of this file. `docs/spec.md` names this as the first thing after the MVP. Dragging a card back isn't enough, because the deal's old close date and any probability the user set are lost, and its timeline gains two entries. Undo puts back the stage, probability, close date, furthest stage and place in the column, and removes the timeline entry. Today the only undo is unticking a follow-up.

- **Should a deal's main contact have to belong to its organization?** Today they're independent: a deal can be with one company and have a main contact from another. The spec lists the organization's own contacts first but doesn't rule out the others, so this isn't a bug. Matching them wouldn't need a change to the tables, but it would need these decided first:
  - What happens to a contact's deals when the contact moves to another organization. Today the deals keep the old one.
  - Whether an outsider, such as an architect working for a client, can be the main contact.
  - Whether a mismatch is refused, or allowed with a note in the form.

  This is optional, and best done as one piece of work covering the form, the API and existing deals.

- **Rethink the menu's top right, on every screen.** On Deals and Pipeline, the menu's Add deal sits right above the page's own Add deal, which looks clumsy, and on other screens it sits above a different main button.
- **A sample mode, chosen by a flag when Accountable starts:** fresh sample data on every start, or the data kept as it is today, building on `npm run seed`.
- **A guided tour for someone new,** such as a new salesperson: the page dims around one part at a time, and a small bubble pointing at it explains the section or button, with Next and Back.

- **A smaller first download, so a cold start shows something sooner.** The built app is one 1.4 MB file (430 kB compressed), and Vite warns about anything over 500 kB on every build. Nothing is split today: `app.tsx` imports every page. Splitting by address, so `/pipeline`'s drag and drop and the dashboard's charts load only when they're opened, would shrink what the sign-in screen and a first visit wait for. It matters most on Render's free plan, where the first visit after a sleep already waits about a minute.

- **A settings page, for each person, starting with a display name.** Today the name shown comes from Supabase's `user_metadata` (`display_name`, then `full_name`, then `name`), then the part of the email before the @, and nobody has confirmed the first of these works (see "Not checked"). Many teams want people to choose how their name appears, so this makes it a feature of Accountable's own:
  - A settings table in Supabase's Postgres, one row a person, keyed by the `users` id. Every setting optional, with a migration that turns on row-level security, as `test_postgres.py` requires.
  - A Settings page, opened from the user menu, that shows and saves the person's own settings and nobody else's.
  - For a start, one setting: a display name. When it's set, it wins over the name from Supabase everywhere a name shows: the user menu, "Added by", the timelines and recent activity.
  - It sets up the pattern for the ideas below that are per person. The theme, saved in the browser today, could move there later, so it follows the person to another computer.

- **The app in other languages,** chosen by each person, perhaps on the Settings page. Every piece of text on screen is written in English in the components today, so this starts with moving it into one place per language. Dates, money and numbers would follow the language too. The sample data would stay in English.

- **A dashboard each person arranges,** saved with their settings: add a widget, remove one, and move or resize them. The four parts of today's dashboard (the stage flow, follow-ups, revenue and deals won each month, recent activity) would become the first widgets, and the default layout would be today's.

- **A better view on a phone or tablet.** The menu bar, the tables and the board are laid out for a computer screen. On a phone, the sections could fold into a menu, a table could become a list of cards, and the board could show one stage at a time. The dashboard's widgets would stack.

- **A small chat with an AI assistant,** in a panel that opens over any page, for questions about the team's own records: "Which deals in Proposal haven't moved in a month?", "What's overdue for Marlowe Freight?", "Draft a follow-up note for this deal". It would run on the server, through Anthropic's API, so the API key is never in the browser, and it would see only what the signed-in person can see, through the same API the pages use. Whether it can change records, or only read them and suggest, is a choice to make first.

- **A background job, to learn how Render runs more than one service.** Today Accountable is one web service. A second piece, such as a nightly job that emails each person their overdue follow-ups, would show how separate services share one Supabase database and their settings, how Render runs a scheduled job next to a web service, and how both are described in the same `render.yaml`. Render's free plan may not include scheduled jobs or background workers, so check its pricing before choosing the job.

Added on December 23, 2026:

- **Who moved a deal, and from what.** Since undo, each stage change keeps the probability, close date, furthest stage and place in the column that it replaced, but not who made it, and the timeline doesn't show either. Keeping the person would take one more column, and the timeline could then say "Moved by Dana Reyes from Proposal, 50%".
- **A reason when a deal is lost.** Moving a deal to Lost asks why (price, timing, a competitor, no decision, or other), with an optional note, and the dashboard shows the commonest reasons.
- **Stale deals.** An open deal with no activity and no stage change for a set number of days, such as 21, is marked on its card and in the Deals table. It's worked out from what's already stored.
- **A deal's owner, and "Mine".** Each deal and follow-up belongs to someone, at first whoever added it, and the dashboard's follow-ups can show only yours. It's the biggest gap for a team, but it touches most screens and the figures, and needs deciding how a deal changes hands.
- **A timeline for an organization,** gathering the activities of its contacts and deals. Today its page has none.
- **A warning about a likely duplicate,** when adding an organization or contact whose name, or a contact whose email, is already there. A warning, not a refusal, since two records can share a name.
- **Export each table as CSV.** The spec has no import, export or backups, and export is the cheap first step.
- **A health check that reaches the database.** Render checks `/api/config`, which never touches Postgres, so the app looks healthy with a broken connection. And a free Supabase project pauses after a week with no use. A `/api/health` that runs one small query, checked by Render and by a free uptime monitor, would catch both. Like `/api/config` it would answer without a sign-in, so it would be a deliberate exception in `test_auth.py`, and it would give away no data.
- **Security headers.** No response sets a Content-Security-Policy, `X-Frame-Options` or HSTS, and the app is now on the open internet.
- **Error reporting** from the browser and the server, such as Sentry's free plan, so that a 500 on Render shows somewhere other than its logs. It's a new dependency.
- **The end-to-end tests on Linux,** nightly or in a CI job that doesn't block a push. Nothing runs them on Linux today, and Linux has caught a real bug before (see "Good to know when changing the code").
- **The background job above, on GitHub Actions,** if Render's free plan has no scheduled jobs. A scheduled workflow is free and teaches the same thing: a second process sharing the one Supabase database.
- **The two small things left from the MVP's review:** half an emoji gives a 500, and search matches text that isn't on screen.

Added on December 24, 2026:

- **A public demo, for showing Accountable to people outside the team,** such as a salesperson showing it to other salespeople. The sign-in screen offers it plainly, perhaps as a **Try the demo** button under the form. It opens the app as Demo user, on sample data, with every page there to look at and nothing to change, and a banner saying it's a read-only demo. Adding a demo person in Supabase and printing their password on the sign-in screen would be simpler, but falls short in three ways, and these shape the work:
  - **It would show the team's own records.** There's one set of data, and everyone signed in sees all of it. A demo needs data of its own: a second deployment with its own Supabase project and the sample data, or a demo mode on this one that reads from somewhere else.
  - **Read-only has to be the server's rule,** like every other rule, not only hidden buttons. Every change the API takes (adding, editing, moving a deal on the board, ticking a follow-up, undo) would refuse the demo sign-in, and the pages would hide or disable those controls, so the refusal is never what a visitor meets.
  - **A published password can be changed.** Anyone signed in as a Supabase user can change that user's password with the publishable key, and lock out the next visitor. A demo sign-in issued by the server, as Local user's is today, publishes no password at all. Like `/api/local-sign-in`, it would be a deliberate exception in `test_auth.py`.

  Whether it's read-only is the first thing to decide. Dragging a deal across the board is the best thing to show, and a read-only demo can't show it. The other way is a demo that can be changed and goes back to the sample data every night or on every start, which is close to the sample mode above.

### Ranking

Ranked on December 23, 2026, by what each is worth to the team against its size and how much needs deciding first. Two ideas aren't ranked, because the course builds something close to them: the AI chat is Week 2 Day 5's capstone, and Week 2 Day 2 adds settings for the company, so a settings page for each person waits to follow that pattern.

1. **First:** undo a stage change, with who moved the deal and from what, since undo needs those old values. Undo is built; who moved it was left out (see `docs/changes/undo-stage-change/intent.md`). Beside it, the health check and the security headers, each small enough for a spare hour.
2. **Next:** a reason when a deal is lost, stale deals, the menu's top right, a smaller first download (though the minute Render takes to wake outweighs the download), and a deal's owner.
3. **Later:** an organization's timeline, the duplicate warning, CSV export, the end-to-end tests on Linux, the two small bugs, error reporting, the phone layout, the background job, and the sample mode with the public demo, best decided together since a demo that can be changed would build on the sample mode. The demo was ranked on December 24, 2026: it's for people outside the team, it needs data of its own and a read-only rule on the server, and whether it's read-only has to be settled first.
4. **Not now:** the guided tour, other languages, a dashboard each person arranges, and whether a main contact must belong to the deal's organization.

Before any of them, five minutes settles the first item in "Not checked".

## Not checked

- Whether a person's display name in Supabase shows. So far the name shown has matched the start of the person's email, which is what shows without one. Giving someone a display name unlike their email in Supabase, then checking it after their next request, would settle it.
- Windows. The commands avoid anything that only works on Mac or Linux, but nobody has run them there. (Mac is checked by hand. CI runs the quick checks on Linux on every push, but not the end-to-end tests.)
- Browsers other than Chrome.
