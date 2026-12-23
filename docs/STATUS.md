# Status

The MVP is built. All seven phases of its plan, `docs/changes/mvp/plan.md`, are done, and it does everything in `docs/spec.md`. It has been reviewed against `docs/REVIEW.md`, and "Review" below lists what was found.

The repo has `npm run check`, which runs every check: formatting, lint, types, a secret scan and the tests with coverage. A git hook runs the quick checks before each commit, and GitHub Actions runs `npm run check:quick`, every check but the end-to-end tests, on every push. See "Check" and "Hooks and CI" below.

Dark mode is built, following `docs/changes/dark-mode/plan.md`. It follows the computer's setting until the toggle in the menu picks a mode, remembers a choice that differs from the computer, opens without a flash and fades when it switches. Light mode looks exactly as it did before, checked pixel for pixel on every screen. See "Dark mode" below.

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

To stop it, press Ctrl+C in the terminal. No internet connection is needed to use it.

If it says port 5280 or 8280 is already in use, Accountable is probably running in another terminal.

## Go back to the sample data

```
npm run seed
```

**This erases everything you've added or changed, without asking.** It works while Accountable is running. Refresh the browser afterwards.

## Test

```
npm test
```

This runs the type check, the frontend and backend unit tests, and then the end-to-end tests. The end-to-end tests need Google Chrome. They use their own ports (5281 and 8281) and a temporary database, so they never touch your data, and they can run while Accountable is running.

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

ESLint needs TypeScript 6, because typescript-eslint doesn't support TypeScript 7 yet. So TypeScript 6 is at the root for ESLint, and the frontend keeps TypeScript 7, which runs every type check.

The frontend's unit tests render the whole app with the API stubbed, using `renderApp` in `frontend/src/test-app.tsx`.

## Dark mode

- **Colors are tokens in `frontend/src/styles/tokens.css`**, with a `:root[data-mode='dark']` block for dark mode. Nothing else may name a color: `tokens.test.ts` fails on a hex value, `rgb()`, `hsl()`, `white`, `black` or a brand name such as `var(--midnight)` anywhere else in `frontend/src`. It also checks the contrast of each ink on its background, in both modes.
- **The mode is an attribute on `<html>`**, `data-mode`. A small script at the top of `frontend/index.html` sets it before anything paints, and `useMode` in `frontend/src/lib/mode.ts` keeps it up to date. Both use the same rule and the same `localStorage` key, `accountable-mode`. `tokens.css` and `base.css` are linked from `index.html` rather than imported, so they apply before the app's script runs.
- **Unit tests have a stand-in for the computer's settings,** `frontend/src/test-computer.ts`, because jsdom has no `matchMedia`. A test can switch the computer to dark, or ask for less motion: `computer.set('(prefers-color-scheme: dark)', true)`.
- **The light-mode comparison** is a one-off check, not part of `npm run check`. It compares every screen in light mode with baselines taken on this computer, pixel for pixel, with the toggle hidden, and saves the dashboard and pipeline pictures in `docs/changes/dark-mode/`:

  ```
  npx playwright test --config e2e/screens/playwright.config.ts
  ```

  The baselines are in `e2e/screens/baselines/`, which git ignores. To take them afresh, delete that folder and run it twice: the first run writes them, and the second checks two runs match. To also save every screen in dark mode for checking by eye, add `DARK_SHOTS=/some/folder` in front.

## Hooks and CI

- **Before each commit,** lefthook formats the staged files, then runs lint, types and gitleaks (`lefthook.yml`). It leaves out the tests so that committing stays quick. `npm install` sets it up.
- **When a coding agent finishes a turn** with uncommitted changes, `.claude/hooks/check-on-stop.mjs` runs `npm run check:quick` and sends any failure back to it. It blocks only once in a row, so it can't loop.
- **On every push to any branch,** GitHub Actions runs `.github/workflows/ci.yml`. It scans for secrets first, so a leak fails the run at once, then runs `npm run check:quick`. It leaves out the end-to-end tests, so they run only on your own computer, with `npm run check`. It needs no secrets.
- **`.env` is the person's own:** `.claude/hooks/protect-env.mjs` stops a coding agent changing `.env` or `.env.*`, apart from `.env.example`, and running any shell command that names one.

## Subagents

Two project subagents, in `.claude/agents/`, both on Sonnet. A coding agent loads them when it starts, so restart it after changing one.

- **reviewer** reviews a branch, a commit or uncommitted work against `docs/REVIEW.md` and reports Important findings, then at most five nits. It only reads files and runs read-only commands such as `git diff`, so it doesn't run the checks.
- **ui-check** opens each page of the running app (`npm run dev` first) with the Playwright MCP server, takes a screenshot in light and dark mode, checks it against the brand skill and `docs/spec.md`, and reports anything off-brand or broken. It saves the screenshots in `.playwright-mcp/`, which git ignores, and doesn't change code or data: it submits no forms and drags no cards.

## Good to know when changing the code

- Changes to the frontend show at once. After changing the backend, stop and start `npm run dev`.
- The data is in `data/accountable.db`, which git ignores. There are no database migrations yet: after changing a table in `backend/db.py`, delete that file and start again.
- All code gets the time from `backend/settings.py`. Tests set the clock with `ACCOUNTABLE_NOW`.
- A date field that's only partly filled in holds `UNFINISHED`, from `frontend/src/lib/validate.ts`, so a form can refuse it. Any new check on a date has to allow for it.
- `backend/records.py` holds the queries that several routes share. It isn't in the plan's list of files.
- **CI no longer runs the end-to-end tests, so nothing runs them on Linux.** When it did, some passed on a Mac and failed there: headless Chrome on Linux hides its scrollbars, and a slower machine shows timing races that a fast one hides. The unit tests still run on Linux in CI.
- **The end-to-end tests fake the clock** (`page.clock.install` in `e2e/fixtures.ts`), and that includes `requestAnimationFrame`. A test that waits on it isn't waiting for the screen to redraw. The `arrows` helper in `e2e/pipeline.spec.ts` shows how to wait for real frames, and for dnd-kit to stop scrolling the page.
- **The `watch` helpers in `e2e/pipeline.spec.ts` and `e2e/timeline.spec.ts` sample with `requestAnimationFrame`** under the fake clock, so they look on a timer rather than as the screen redraws. That makes them more likely to catch a state that lasts only a moment, not less, so when one fails, suspect the app first. The timeline's caught a real bug in CI: see "Review".
- **Vite's proxy to the API opens a new connection for each request** (`frontend/vite.config.ts`). With Node's default of reusing connections, about one run in ten of a test that sends many requests in a row lost one, which never answered, so the test timed out. Found on December 22, 2026, in `problems.spec.ts`, and it was there before dark mode.
- **After a pointer drag, dnd-kit stops the next click for 50ms,** with a listener shared by every test. A unit test file that drags with the pointer needs the `afterEach` wait in `frontend/src/pages/pipeline/pipeline.test.tsx`, or the next test's drop opens a deal.

## Review

What each change's review found, so that `docs/IMPROVE.md` can tell when a mistake happens twice.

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

- **Undo a stage change, from the board or the deal page.** `docs/spec.md` names this as the first thing after the MVP. Dragging a card back isn't enough, because the deal's old close date and any probability the user set are lost, and its timeline gains two entries. Undo puts back the stage, probability, close date, furthest stage and place in the column, and removes the timeline entry. Today the only undo is unticking a follow-up.

- **Should a deal's main contact have to belong to its organization?** Today they're independent: a deal can be with one company and have a main contact from another. The spec lists the organization's own contacts first but doesn't rule out the others, so this isn't a bug. Matching them wouldn't need a change to the tables, but it would need these decided first:
  - What happens to a contact's deals when the contact moves to another organization. Today the deals keep the old one.
  - Whether an outsider, such as an architect working for a client, can be the main contact.
  - Whether a mismatch is refused, or allowed with a note in the form.

  This is optional, and best done as one piece of work covering the form, the API and existing deals.

- **Rethink the menu's top right, on every screen.** On Deals and Pipeline, the menu's Add deal sits right above the page's own Add deal, which looks clumsy, and on other screens it sits above a different main button.
- **A sample mode, chosen by a flag when Accountable starts:** fresh sample data on every start, or the data kept as it is today, building on `npm run seed`.
- **A guided tour for someone new,** such as a new salesperson: the page dims around one part at a time, and a small bubble pointing at it explains the section or button, with Next and Back.

## Not checked

- Windows. The commands avoid anything that only works on Mac or Linux, but nobody has run them there. (Mac is checked by hand. CI runs the quick checks on Linux on every push, but not the end-to-end tests.)
- Browsers other than Chrome.
