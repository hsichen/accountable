# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today: the problem it solves, what it does and how it's designed.

- `docs/spec.md`: the product
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Follow it whenever you write or change code
- `docs/STATUS.md`: what's done so far, and how to run it
- `docs/REVIEW.md`: how changes are reviewed

Update `docs/STATUS.md` when you finish a piece of work

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on. It holds the change's `intent.md`, which says why it's being made and what success looks like, and its `plan.md`, which says how it will be built.

Read only the current change's folder, the one named after the current branch (`git branch --show-current`). The other folders are past changes, so don't read them unless you're asked to. If the current branch has no folder, work from `docs/spec.md`.

## Tests

`npm test` runs the type check and all the unit and end-to-end tests, and fails if any of them fails. It needs Google Chrome and takes about a minute and a half. Run it before you call a piece of work done, and fix the cause of a failure instead of skipping or loosening the test. `docs/STATUS.md` says how to run one part.
