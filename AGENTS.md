# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It summarizes the whole product as it stands today: the problem it solves and what it is, with an index of the area files in `docs/specs/`. Each area file holds the detail of one product area, such as `docs/specs/deals.md`: what it does and how it's designed. Then read only the area files the current change touches.

When a change affects an area, update its area file in the same change, and `docs/spec.md` too if the summary or the index no longer fits. A new area gets a new file and a row in the index.

- `docs/spec.md`: the product in summary, and the index of area files
- `docs/specs/`: the product in detail, one file per area
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Follow it whenever you write or change code
- `docs/STATUS.md`: what's done so far, and how to run it
- `docs/REVIEW.md`: how changes are reviewed

Update `docs/STATUS.md` when you finish a piece of work

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on. It holds the change's `intent.md`, which says why it's being made and what success looks like, and its `plan.md`, which says how it will be built.

Read only the current change's folder, the one named after the current branch (`git branch --show-current`). The other folders are past changes, so don't read them unless you're asked to. If the current branch has no folder, work from `docs/spec.md` and the area files the work touches.

Keep `plan.md` true to what was built. Tick each box as its step is done. When the build turns out differently, such as a file that changes in another way, a value chosen on screen or a fix the plan doesn't list, change `plan.md` in the same commit.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

## Checks

`npm run check` runs every check and fails if any of them fails: formatting (Prettier, ruff format), lint (ESLint, ruff, with a cyclomatic complexity of at most 15 a function), types (tsc, ty), a secret scan (gitleaks), and `npm test`, the unit tests with at least 80% coverage and the end-to-end tests. It needs Google Chrome and gitleaks, and takes about two minutes. Run it before you call a piece of work done, and fix the cause of a failure instead of skipping a test, loosening a rule or lowering the coverage. If a rule doesn't suit the code, ask first.

A test or check written to catch a mistake has to be seen catching it: switch off the fix, or give it the bad case, and watch it fail for the reason it names. A refusal can come from somewhere else, so match its message, not only that something failed. And a guard that patches one route, such as Python's sockets, covers only that route. Say what it covers.

`npm run check:quick` runs the same checks without the end-to-end tests. `npm run format` fixes the formatting. `docs/STATUS.md` says how to run one part.

CI (`.github/workflows/ci.yml`) runs `npm run check:quick` on Linux on every push, so a failure there may not show on a Mac. It leaves out the end-to-end tests, so run `npm run check` before you push. `gh run view <run id> --log-failed` shows what failed.

## Hooks

- When you finish a turn with uncommitted changes, a hook in `.claude/settings.json` runs `npm run check:quick` and sends any failure back to you. Fix the cause. It blocks once, so on the next turn you can stop even if it still fails; say so if it does.
- Another hook refuses any change to `.env` or `.env.*` (but not `.env.example`), and any shell command that names one. The person edits `.env` themselves. Never ask them to paste its values.
- A git pre-commit hook (lefthook) formats the staged files, then runs lint, types and gitleaks. Don't skip it with `--no-verify`.
