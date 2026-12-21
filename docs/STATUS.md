# Status

The MVP is built. All seven phases of `docs/plan.md` are done, and it does everything in `docs/spec.md`.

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

## Good to know when changing the code

- Changes to the frontend show at once. After changing the backend, stop and start `npm run dev`.
- The data is in `data/accountable.db`, which git ignores. There are no database migrations yet: after changing a table in `backend/db.py`, delete that file and start again.
- All code gets the time from `backend/settings.py`. Tests set the clock with `ACCOUNTABLE_NOW`.
- `backend/records.py` holds the queries that several routes share. It isn't in the plan's list of files.

## Not checked

- Windows. The commands avoid anything that only works on Mac or Linux, but nobody has run them there.
- Browsers other than Chrome.
