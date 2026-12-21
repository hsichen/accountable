# Plan: build the Accountable MVP

This plan builds what `docs/spec.md` describes, for the reasons in `docs/intent.md`, with the technology in `docs/TECH_STACK.md`. Read all three first, and load the brand skill before any UI work. The spec has the exact wording, colors, fields and rules, and this plan doesn't repeat them. If the two disagree, the spec is right, except for the points below.

**Agreed on December 21, 2026**

1. **The app uses port 5280, not the spec's 5173.** 5173 is the default for every Vite project, and two other projects on this computer were using it. Phase 1 changes that line of the spec.
2. **Node 24 is the default in the terminal.** It's now 24.21. The stack asks for 24 or later.

**Small additions to the spec**

- Limits: names and other single-line fields hold 200 characters, notes and descriptions 5,000, and a deal's value stops at $1,000,000,000. Without a limit, a very large number would crash the save.
- An organization or contact added by name while adding a deal is saved together with the deal, in one step. Canceling the form leaves nothing behind.

## Files that change

Everything is new unless marked. `README.md`, `course/`, `community_contributions/`, `docs/intent.md` and `docs/mockups/` don't change.

### Repo root

| File | What it's for |
|---|---|
| `package.json`, `package-lock.json` | The npm scripts, with `frontend` as the only workspace |
| `.npmrc`, `.node-version` | Refuse Node older than 24 with a clear message. Pick Node 24 in fnm |
| `pyproject.toml`, `uv.lock` | Python 3.12, the backend's libraries and pytest settings |
| `playwright.config.ts` | End-to-end tests: Chrome, test servers, test database |
| `docs/STATUS.md` (changed) | Setup, start, reset and test commands, and what's done |
| `docs/spec.md` (changed) | The port number, and the two additions above |

| Script | Does |
|---|---|
| `npm run dev` | Starts the backend on port 8280 and the frontend on 5280, with `concurrently`. If either stops, both stop |
| `npm run seed` | `uv run python -m backend.seed` |
| `npm test` | Type check, Vitest and pytest side by side, then Playwright. Fails if any of them fails |

### Backend, in `backend/`

| File | What it's for |
|---|---|
| `main.py` | The FastAPI app. Creates and fills the database when it's new, and turns errors into the format below |
| `settings.py` | Database path (`ACCOUNTABLE_DB`, otherwise `data/accountable.db`) and the clock: `now()` and `today()` |
| `db.py` | The five tables, the engine and one transaction per request |
| `schemas.py` | What each request may contain, and the plain-English messages |
| `rules.py` | Stage rules, with no database: usual probabilities, close dates, furthest stage |
| `figures.py` | Dashboard figures, with no database: months, funnel, open pipeline, expected revenue |
| `timeline.py` | Activities and stage changes merged, newest first |
| `routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py` | The API |
| `sample_data.py`, `seed.py` | The sample data for a given day, and the command that loads it |
| `tests/` | One test file for each module above |

### Frontend, in `frontend/`

| File | What it's for |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html` | Setup. `/api` is passed on to the backend, and the port is fixed |
| `src/main.tsx`, `src/app.tsx` | Start-up, the addresses, the menu and the Add deal button |
| `src/styles/tokens.css`, `base.css` | The spec's colors, type and corner sizes as CSS variables. Each component has its own CSS module |
| `src/lib/api.ts`, `types.ts`, `queries.ts` | Calls to the API, their types, and the hooks that load and save |
| `src/lib/stages.ts`, `format.ts`, `dates.ts`, `figures.ts`, `validate.ts` | Stage names and colors, money and dates as text, the board's totals, and the checks a form makes before saving |
| `src/components/` | Dialog, fields, record picker, delete dialog, data table, timeline, late label, stage label, empty and error messages |
| `src/records/` | The organization, contact, deal and activity forms |
| `src/pages/` | One file for each table and record page |
| `src/pages/pipeline/` | Board, column, card, reopen dialog, and `move.ts`, which works out the new order |
| `src/pages/dashboard/` | Stream, `stream-layout.ts`, charts, follow-ups, recent activity |

Unit tests sit beside the file they test, as `format.test.ts`. End-to-end tests are in `e2e/`, one file per area.

### Library versions

These were current and compatible with each other on December 20, 2026. The lock files pin them.

| Frontend | | Tools and backend | |
|---|---|---|---|
| react, react-dom | 19.3 | vite | 8.4 |
| react-router | 8.5 | typescript | 7.1 |
| @tanstack/react-query | 5.108 | vitest | 5.1 |
| @tanstack/react-table | 9.3 | @testing-library/react | 16.3 |
| recharts | 3.11 | @playwright/test | 1.66 |
| @dnd-kit/core, sortable | 6.3, 10.0 | concurrently | 10.1 |
| react-aria-components | 1.23 | fastapi, uvicorn | 0.168, 0.58 |
| @internationalized/date | 3.12 | sqlalchemy | 2.1 |
| Fontsource Instrument Sans, JetBrains Mono (variable) | 5.3 | pytest, httpx | 9.2, 0.29 |

## Order of work

Seven phases. Each starts with its tests from Proof, and ends with every test so far passing and the app running, so each is a good point to commit. Finish one before starting the next.

### Phase 1: one command starts an empty app

- [x] Set up the root, backend and frontend, and the three npm scripts.
- [x] `settings.py`: when `ACCOUNTABLE_NOW` is set, the clock starts from that moment and keeps ticking. Only tests set it. All code gets the time from here, never from `datetime.now()`.
- [x] Listen on `localhost` only, with Vite's `strictPort` on.
- [x] Add the colors, fonts and base styles. Build the menu, the Add deal button (it does nothing yet) and an empty page at each address, using `createBrowserRouter`.
- [x] Set up Vitest, pytest and Playwright with one real test each.
- [x] Set up the shared end-to-end fixture. It puts the browser's clock at the same moment as the server's, reloads the sample data before each test with the seed command, and fails a test on any console error it didn't expect. Until Phase 3, seeding just creates empty tables.
- [x] Update the spec with the points at the top of this plan.

**Done when** `npm run dev` shows the menu at `http://localhost:5280` in the brand's fonts with the network off, and `npm test` passes.

### Phase 2: records and rules

Backend only, tests first. Write `rules.py` before the routes that use it.

- [x] **Tables** as in the spec, with checks in the database: stage and status are known values, value isn't negative, probability is 0 to 100, and an activity has exactly one of contact and deal. Ids are never reused (`sqlite_autoincrement`), so an old browser tab can't open the wrong record.
- [x] **Rules**, in one function for adding a deal and one for changing its stage. Dragging, editing and the deal page all go through them.
- [x] **Routes** for organizations, contacts, deals, moves and activities, using the shapes below.
- [x] **Deleting** clears links and deletes activities and stage changes in the same transaction as the record.

**What the API returns**

| Item | Fields |
|---|---|
| Organization | id, name, website, industry, notes, contact_count, deal_count, open_deal_count, open_value |
| Contact | id, name, email, phone, job_title, status, organization_id, organization_name, activity_count, deal_count |
| Deal | id, name, organization_id, organization_name, contact_id, contact_name, stage, value, probability, close_date, position, created_at, activity_count |
| Timeline entry, `kind: "activity"` | id, type, description, at, follow_up_date, next_step, done, about |
| Timeline entry, `kind: "stage"` | id, from_stage, to_stage, at, about |
| `about` | kind (`contact` or `deal`), id, name, organization_name |

- `activity_count` leaves out stage changes. For a contact, it counts only activities logged on the contact.
- One organization adds `contacts` and `deals`. One contact adds `deals` and `timeline`. One deal adds `timeline`.
- Days are `2026-12-18`, and times are `2026-12-18T10:45`, in local time with no time zone.
- Stages and other fixed values are sent as the words shown on screen: `Negotiation`, `Lead`, `Call`.
- A refused request returns 422 with `{"errors": {"name": "Enter a name"}}`. A missing record returns 404.

**What the deal requests take**

- `PATCH` changes only the fields sent. If the stage changes and probability or close date isn't sent, the spec's rule fills it in, except that reopening without a close date is refused.
- `POST /api/deals/{id}/move` takes `stage`, `before_id` (null for the end of the column) and `close_date` (only when reopening). It renumbers the column from 0. A `before_id` from another column is refused.
- `POST` and `PATCH` for a deal also accept `new_organization_name` and `new_contact_name` in place of an id. For a contact, `new_organization_name`. A new contact joins the deal's organization.
- Changing a closed deal's probability is refused.

**Done when** every backend test for records and rules passes.

### Phase 3: sample data and figures

- [x] **`sample_data.py`** returns the full set for a given day, with fixed ids and no randomness. It starts from the names and amounts in `docs/mockups/shared.js`, and adds more contacts and activities to reach the spec's numbers.
- [x] **`seed.py`** replaces everything in one transaction. It never deletes the database file, so it works while the app is running, on Windows too.
- [x] **First start** loads the sample data only if the tables don't exist yet.
- [x] **`figures.py`** and `GET /api/dashboard`, which returns:

| Field | Contents |
|---|---|
| `open_pipeline`, `expected_revenue` | Whole dollars |
| `months` | 12 of `month` (`2026-12`), `revenue`, `deals`, oldest first, with zeros for empty months |
| `funnel` | 5 of `stage`, `value`, `deals`, `open`, `lost` |
| `follow_ups` | Every one not done, in the spec's order: `activity_id`, `text`, `due`, `about` |
| `recent` | The latest seven timeline entries |

Three definitions, to remove any doubt:

- **The last 12 months, for the monthly charts,** are this calendar month and the 11 before it.
- **Created in the last 12 months, for the funnel,** means on or after the same day last year. On February 29, that's February 28.
- **Expected revenue** adds up value times probability first and rounds once at the end, with half a dollar rounding up. The board does the same sum in the browser, so the two must match. Python's `round()` doesn't round halves up, so don't use it.

**Done when** the funnel tests pass, and the sample data passes its checks for every test date.

### Phase 4: tables, forms and record pages

- [x] **Loading and saving:** after any save, refresh everything that's loaded. At this size it's instant, and no screen can be left out of date.
- [x] **Forms:** each checks its fields before saving, using the spec's wording, and then shows any message the server sends back beside the right field. If saving fails, the form stays open with everything typed. Leaving with unsaved changes asks first, including with the Back button.
- [x] **Record picker:** type to search, with "Add 'Northside Clinic'" as the last choice when nothing matches exactly.
- [x] **Data table:** one component for all three tables. Its search, sort and filter are kept in `sessionStorage`. Read `node_modules/@tanstack/react-table/skills/` first (see Risks).
- [x] **Delete dialog,** with the spec's messages, built from the counts in the list.
- [x] **Organizations, contacts and deals,** in that order: table, form, delete, record page. Finish organizations before starting on contacts, so the shared parts are settled.
- [x] **Timeline,** with its logging form, on contact and deal pages.
- [x] **Changing the stage** on the deal page. Reopening asks for a date, using the same dialog the board will use.
- [x] **Add deal** in the menu now works on every screen.

**Done when** success criteria 2, 3 and 5 work in the browser, apart from the dashboard and the board.

### Phase 5: the pipeline board

This is the riskiest phase, so the first step tests the risk by itself.

- [x] **Prove dragging first:** plain columns with real deals, dragged between and within columns, into an empty column and into a long one, by mouse and keyboard. Only then style it.
- [x] A drag starts after the mouse has moved 6 px, so a click still opens the deal. Space picks up a card, and Enter opens it.
- [x] **Dropping:** work out the new order, stage, probability and close date in the browser, show them at once, then save. If saving fails, put the card back and say so. Saves go one at a time and in order, so two quick drags can't cross.
- [x] **Reopening:** the card waits in its new place while the dialog asks for a date. Canceling puts it back.
- [x] **A card going back slides there** in about 250 ms, so it's clear what happened. This covers all three cases: Escape during a drag, canceling the reopen dialog, and a failed save. The board stays usable while it plays, and with reduced motion the card goes back at once.
- [x] Column headings, with totals from `figures.ts` and an add button. Won and Lost show the last 90 days.
- [x] Match `docs/mockups/1-flow-pipeline.png`, with headings that stay in view.

**Done when** success criterion 4 works in the browser by mouse and by keyboard.

### Phase 6: the dashboard

- [x] **`stream-layout.ts`** turns the funnel into shapes and labels for a given width and height, with no drawing. Test it on its own.
- [x] **Stream:** draw those shapes as SVG, redrawn when the window changes size, with exact amounts on hover.
- [x] **Charts:** revenue as a line and deals won as bars, with Recharts.
- [x] **Follow-ups:** ticking one saves at once. The refreshed list no longer includes it, so the page keeps it in place, crossed out, until you leave.
- [x] **Recent activity,** and links from every item to its record.
- [x] Match `docs/mockups/1-flow-dashboard.png`.

**Done when** success criterion 6 works, and the dashboard matches the mockup side by side.

### Phase 7: finish

- [x] Empty, no-match, stopped-app and missing-record messages on every screen.
- [x] Keyboard, focus outlines and reduced motion on every screen.
- [x] Look at every screen at 1280, 1440 and 1920 px, with long names and with no data.
- [x] Update `docs/STATUS.md` with the setup (`npm install`, `uv sync`), start, reset and test commands. Say plainly that the reset erases everything without asking.
- [x] Go through all eight success criteria by hand in a real browser. Restart the app partway through to check that changes are kept.

**Done when** the table at the end of Proof is fully checked.

## Risks

Most serious first.

| Risk | What we do about it |
|---|---|
| **Dragging is unreliable.** Moving between columns, into empty ones and by keyboard is the hardest interaction in the app. dnd-kit's stable version also hasn't had a release for two years, though it accepts React 19 | Phase 5 proves it before any styling. If it fails there, switch to `@dnd-kit/react`, the same project's rewrite. It's actively developed but not yet at version 1. Only the board uses it, so nothing else changes |
| **The funnel is quietly wrong.** Deals that skip stages, move back, get lost or reopen each count differently, and a wrong figure still looks believable | The rules live in `rules.py` and `figures.py` with no database, and are tested against a worked example. Every step must equal the next step plus open plus lost |
| **Dates are a day out.** In US time zones, JavaScript reads `2026-12-18` as the evening of the 17th | Days are handled as days, using `@internationalized/date`, and never passed to `new Date()`. Frontend tests run in Los Angeles time |
| **Tests pass today and fail next month,** because sample data and "late" depend on the date | One clock for the server and one for the browser, both fixed in tests. Sample data is checked for awkward dates such as March 1 |
| **The board and dashboard disagree,** because each works out expected revenue itself | One written definition, the same test values in both languages, and an end-to-end test that compares the two screens |
| **TanStack Table's version 9 works differently from version 8,** which most examples and coding agents know | The package includes its own guide and migration notes in `node_modules/@tanstack/react-table/skills/`. Read them before writing the table |
| **The stream looks wrong with unusual data,** such as no wins or one huge deal | Its layout is tested on its own with those cases, and labels move outside blocks that are too short |
| **Tests or resets touch real data** | Tests always set `ACCOUNTABLE_DB` to a temporary file, use ports 5281 and 8281, and never reuse a running server. One test checks that the real database file isn't touched |
| **The app is up before the backend is,** so the first screen shows an error | Failed loads are tried again for a few seconds before the "isn't responding" message shows |
| **Something breaks on Windows,** which nobody here can test | No shell-only syntax in scripts, no deleting an open database file, and paths built with `pathlib`. It stays untested, and `docs/STATUS.md` will say so |

### What people will type that the spec doesn't mention

Each has a test in Proof.

1. A 200-character name, or one long word: it wraps or shortens, and never breaks the layout.
2. Names such as `Smith & Sons <b>`: shown exactly as typed.
3. A website such as `javascript:alert(1)`: refused. Only web addresses become links.
4. A value pasted as `$12,500`, or one too large: the first is understood, the second is explained.
5. Save pressed twice quickly: one record, not two.

### What this could break

There's no app yet, so little can break. `community_contributions/` holds other students' projects, so every tool is told exactly where to look: npm to `frontend`, pytest to `backend/tests`, Playwright to `e2e`, and TypeScript and Vitest to `frontend`.

### What we decided against

- **The chart library's own flow diagram** for the stream. It arranges the branches its own way and wouldn't match the mockup.
- **Searching and sorting on the server.** A few hundred records are instant in the browser, and it would add work to every table.
- **Working out the furthest stage from the history each time.** The spec stores it on the deal, which is simpler to read and test.
- **A route that resets data for tests.** It would put an "erase everything" address in the real app. Tests run the seed command instead.
- **A linter.** The stack doesn't ask for one, and the usual one for TypeScript doesn't support version 7.1 yet. The type check runs in `npm test`.
- **Splitting the end-to-end tests across several browsers.** One at a time is simpler and should be fast enough. The course offers this as a later step.

## Proof

"Today" is Friday, December 18, 2026, unless a test says otherwise. End-to-end tests start at 10:00 that day.

### Backend unit tests, with pytest

**`test_rules.py`**

| Test | Expects |
|---|---|
| Add a deal in each stage | Probability 10, 25, 50, 75, 100, 0 |
| Add a deal as Won with no close date | Closes today |
| Move New to Proposal | Probability 50, furthest stage Proposal, close date unchanged |
| Set the probability to 40, then rename the deal | Still 40 |
| Set the probability to 40, then change the stage | The new stage's usual one |
| Move to Won, then to Lost | Probability 100, then 0. Closes today both times |
| Move Negotiation back to Qualified | Furthest stage stays Negotiation |
| Lose a deal from Qualified that once reached Negotiation | Furthest stage becomes Qualified |
| Won by mistake from Proposal, then reopened to Proposal | Furthest stage is Proposal |
| Reopen with no date, yesterday, today | Refused, refused, accepted |
| Give a closed deal tomorrow's close date | Refused |
| Give an open deal a past close date | Accepted, and it's late |

**`test_figures.py`**

The funnel's worked example:

| Deal | Value | Stage | Furthest open stage | Created |
|---|---|---|---|---|
| A | $100 | Won | New (added as Won) | This year |
| B | $50 | Qualified | Negotiation | This year |
| C | $30 | Lost | Proposal | This year |
| D | $20 | Lost | New (added as Lost) | This year |
| E | $10 | New | New | This year |
| F | $999 | Won | Negotiation | 13 months ago |

| Step | Value | Deals | Still open | Lost |
|---|---|---|---|---|
| New | $210 | 5 | $10 | $20 |
| Qualified | $180 | 3 | $0 | $0 |
| Proposal | $180 | 3 | $0 | $30 |
| Negotiation | $150 | 2 | $50 | $0 |
| Won | $100 | 1 | $0 | $0 |

- For any set of deals, each step's value equals the next step's plus its open plus its lost.
- A deal created on December 18, 2025 counts in the funnel, and one created the day before doesn't. On February 29, 2028, the first day that counts is February 28, 2027.
- The months run from January to December 2026. On March 1, 2027, they run from April 2026 to March 2027. Empty months are zero.
- A deal won today is in this month. Late deals count in the open pipeline and expected revenue.
- One $5 deal at 50% gives $3 expected. Two $1 deals at 50% give $1.
- Follow-ups run oldest overdue first, then today, then soonest. Done ones are left out. With no next step, the text is the description.
- With no records at all, every figure is zero and nothing fails.

**`test_records.py`**, through the API

- Each kind of record can be added, listed, opened, changed and deleted. Two can share a name.
- Each required field left blank, or holding only spaces, is refused with its message.
- Refused: a negative value, a value over the limit, cents, a probability of 101, an unknown stage, an activity in the future, an activity about nothing or about two things.
- Websites: `vantry.example.com` gains `https://`, and `javascript:alert(1)` is refused.
- Adding a deal with a new organization and contact creates all three, linked. If the deal is refused, none are created.
- Deleting an organization keeps its contacts and deals, unlinked, and past revenue doesn't change.
- Deleting a contact keeps their deals and the deals' activities, and deletes their own activities.
- Deleting a deal deletes its activities and stage changes.
- The counts in the lists match what deleting does.
- A new record never takes a deleted record's id.

**`test_moves.py`**, through the API

- Move to the top, middle and end of a column, and within a column. The order is right when read again.
- A move adds one stage change. A move within a column adds none.
- A deal that's added, or moved by editing, is at the top of its column.
- A `before_id` from another column, or from a missing deal, is refused and changes nothing.

**`test_timeline.py`**

- Newest first, with activities and stage changes mixed. When times are equal, the one added last comes first.
- A contact's timeline includes their deals' entries, labeled. After the deal's main contact changes, it doesn't.
- Removing a follow-up date clears its next step and done mark.

**`test_sample_data.py`**, for December 18, January 1, March 1, February 29 and a 31st

- The numbers in the spec: 30 open deals, four late, every status, every stage, wins in each of the last 12 months, three follow-ups overdue and at least five upcoming.
- Nothing that has happened is in the future. Each deal's stage changes end at its stage, in date order.
- Every email ends in `example.com`. The same day gives the same data twice.

**`test_startup.py`**

- A new database is filled once. After every record is deleted and the app restarts, it stays empty.
- A change is still there after a restart.
- Seeding while the app is running replaces everything.

### Frontend unit tests, with Vitest

- **`format`:** `$1,270,200`, `$71K`, `$1.27M`, `$0`. "1 deal" and "2 deals". "1 day late" and "14 days late". A deal due today isn't late.
- **`dates`,** in Los Angeles time: `2026-12-18` shows as "Dec 18". June 18, 2027 has no year, and June 19, 2027 does.
- **`figures`:** the same expected revenue values as the backend. A deal closed on September 19 is on the board, and one closed on September 18 isn't.
- **`move`:** top, middle, end, empty column, same column up and down, and dropped where it started, which saves nothing.
- **`validate`:** the spec's messages, for each form.
- **`stream-layout`:** at every block, the band and two branches add up to the block's height. No wins, no deals lost, one deal only, and one deal worth 100 times the rest all give shapes and labels that stay inside the panel and don't overlap.
- **Data table:** search ignores capitals and matches any column, sorting puts empty values last both ways, stages sort in pipeline order, and coming back restores search, sort and filter.
- **Delete dialog:** the spec's four messages, with parts left out and singular words where they apply. Cancel has the focus.
- **Form dialog:** errors show beside their fields, a failed save keeps what was typed, closing with changes asks first, and pressing Save twice sends one request.

### End-to-end tests, with Playwright in Chrome

Every test also fails on an unexpected console error.

| File | Covers |
|---|---|
| `shell.spec.ts` | The five sections and Back. The fonts load from the app, with no request to any other site. The real database isn't touched |
| `organizations.spec.ts` | Add, search, sort, edit, open and delete one. Its contacts and deals are still there. Changes stay after a refresh |
| `contacts.spec.ts` | The same, plus filtering by status, and coming back to the table as it was, by the menu and by Back |
| `deals.spec.ts` | The same, plus a deal with a new organization and contact in one form, and a late deal that stands out |
| `timeline.spec.ts` | Log a call with a follow-up and next step. Edit it, tick it, delete it. Change a stage and see its entry |
| `pipeline.spec.ts` | Drag to another column: stage, probability, totals and expected revenue change at once and after a refresh, and the Deals table agrees. Drag within a column, into an empty column, and by keyboard. Drop on Won: closes today. Reopen: asks for a date, and Cancel puts it back. Add in a column. A failed save puts the card back. Escape during a drag puts it back and saves nothing. In all three cases the card slides back to the place it came from, and with reduced motion it doesn't slide. A click opens the deal |
| `dashboard.spec.ts` | The figures match the board. Marking a deal won raises this month's revenue and the Won block. Losing one from Proposal adds to Proposal's lost branch. A new follow-up appears. Ticking one crosses it out, and it's gone after leaving and coming back |
| `problems.spec.ts` | The app stopped, a missing record, no matches, no data at all, a very long name, and `Smith & Sons <b>` |

### Checked by eye

- Both main screens beside `1-flow-dashboard.png` and `1-flow-pipeline.png`.
- Every screen, form and dialog at 1280, 1440 and 1920 px: nothing cut off, overlapping or generic-looking, and a stage has the same color everywhere.
- Every action by keyboard alone.
- `npm run dev` from a fresh copy of the repo, following only `docs/STATUS.md`.

### The intent's success criteria

| Criterion | Proved by |
|---|---|
| 1. One command, lands on the dashboard, sample data everywhere | `test_startup`, `test_sample_data`, `shell`, fresh copy by eye |
| 2. Add, find, sort, edit, delete, and changes are kept | `test_records`, `test_startup`, the three table files |
| 3. Filter by status, linked records | `contacts`, `organizations`, `deals` |
| 4. The pipeline | `test_rules`, `test_moves`, `move`, `pipeline` |
| 5. Activities and timelines | `test_timeline`, `timeline` |
| 6. Dashboard figures are right | `test_figures`, `dashboard` |
| 7. The look | Checked by eye |
| 8. Used end to end by a person, no console errors | Phase 7, and every end-to-end test |
