# Spec: system design

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. `docs/TECH_STACK.md` sets the technology.

```
Browser                      Render, one web service            Supabase
React app  ── /api, JSON ──► FastAPI, which also serves  ──►  Postgres
(frontend/)                  the built React app (backend/)
    │
    └──── sign-in, email and password ──────────────────────►  Auth
```

On this computer without the Supabase settings, FastAPI uses the SQLite file `data/accountable.db` in place of Postgres, and the stand-in Local user in place of Supabase Auth.

## Libraries

| Job | Library |
|---|---|
| Screens and addresses | React Router |
| Fetching, saving and refreshing data | TanStack Query |
| Tables | TanStack Table |
| Line and bar charts | Recharts |
| Dragging, by mouse and keyboard | dnd-kit |
| Dialogs, pickers and menus | React Aria Components, which come unstyled, so the look is all ours |
| Fonts | Fontsource packages, so they ship with the app and work offline |
| Database | SQLAlchemy Core, with psycopg to reach Postgres |
| Bringing the tables up to date | Alembic |
| Checking what the API receives | Pydantic, which comes with FastAPI |
| Checking a sign-in | PyJWT, against Supabase's published keys |
| Time zones by name, on every system including Windows | tzdata |
| Signing in from the browser | `@supabase/auth-js` |

`package-lock.json` and `uv.lock` fix the versions.

## Data

| Table | Columns |
|---|---|
| `users` | id, the same as Supabase's, email, name |
| `organizations` | id, name, website, industry, notes, created_at, created_by, updated_at, updated_by |
| `contacts` | id, name, email, phone, job_title, status, organization_id, created_at, created_by, updated_at, updated_by |
| `deals` | id, name, organization_id, contact_id, stage, value, probability, close_date, furthest_stage, position, created_at, created_by, updated_at, updated_by |
| `activities` | id, type, contact_id, deal_id, description, happened_at, follow_up_date, next_step, done, created_at, created_by, updated_at, updated_by |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at, from_probability, from_close_date, from_furthest_stage, from_position |

- An activity has a contact or a deal, never both and never neither. The database enforces this.
- `value` is a whole number of dollars, and `probability` a whole number from 0 to 100.
- `position` is the deal's place in its column. It's kept for every deal, so the order survives a restart.
- A stage change keeps the deal's probability, close date, furthest stage and place in its column from just before it, in the `from_` columns, so it can be undone. They're empty on stage changes made before undo existed, which can't be undone.
- `created_by` and `updated_by` are `users` ids. An empty `created_by` means the record came with the sample data. `updated_at` and `updated_by` are empty until the record is first changed.
- `users` holds each person the server has seen, from their sign-in, so a record shows its author's name even after they've signed out or been removed. A name is updated each time that person's sign-in carries a new one.
- Times, such as `happened_at`, `created_at` and `changed_at`, are stored in UTC and shown in the viewer's local time. Dates, such as `close_date` and `follow_up_date`, are plain dates with no time zone.
- The server clears links and deletes activities itself, in one transaction with the delete. SQLite doesn't enforce links unless it's told to, so the server doesn't rely on the database for this, on SQLite or Postgres.
- The tables are the same on SQLite and Postgres, and so is every query, through SQLAlchemy Core.

## API

| Request | Does |
|---|---|
| `GET /api/dashboard` | Everything on the dashboard, worked out by the server |
| `GET`, `POST /api/organizations` | Lists all, with the counts the table and delete message need. Adds one |
| `GET`, `PATCH`, `DELETE /api/organizations/{id}` | One, with its contacts and deals. Changes it. Deletes it |
| The same for `/api/contacts` and `/api/deals` | One contact or deal comes with its links and its timeline |
| `POST /api/deals/{id}/move` | Moves a deal to a stage, before a given deal or at the end. Takes the new close date when reopening |
| `POST /api/deals/{id}/undo-move` | Undoes the deal's newest stage change. Refuses, changing nothing, if the deal has been saved since, as `deals.md` says. The newest stage change in a deal's timeline says whether it can be undone |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Logs, changes or deletes an activity, including marking it done |
| `GET /api/config` | How to sign in: with Supabase, giving its address and publishable key, or as the stand-in Local user. Needs no sign-in |
| `POST /api/local-sign-in` | Signs in the stand-in Local user, only on this computer without the Supabase settings. Needs no sign-in |
| `GET /api/me` | The person signed in: their id, name and email |

- **Every request needs a sign-in**, as "Sign-in" below says. Without one, the API answers 401 and reads and changes nothing. The only exceptions are the two that signing in itself needs: `GET /api/config` and, on this computer, `POST /api/local-sign-in`.
- **The server applies every rule** in "Records and rules", so the board, the forms and any later client behave the same. It also fills in who added and who changed a record, from the sign-in, and ignores any such field sent with the request. Reopening a deal without a new close date is refused.
- Lists return every record. Each table's search, sorting and filtering happen in the browser, which is instant at a few hundred records. So does the search box in the menu bar, on the same three lists, which makes it the same on SQLite and Postgres.
- The board works out its own figures from the deals it has, so they change as a card lands. It then refreshes from the server.
- A refused request returns a message for each field, which the form shows. A missing record returns 404, including one someone else has just deleted.
- Any address that doesn't start with `/api` returns the built React app, so a reload or a shared link to `/deals/12` works.

## Sign-in

- **The browser signs in with Supabase Auth**, by email and password, holding only the publishable key. Supabase gives it a token, which it sends with every request to the API and renews before it runs out.
- **The server checks the token on every request** against Supabase's signing keys, and takes the person from it, never from anything else in the request.
- **The stand-in Local user** is used only when none of the Supabase settings are set, or by `npm run dev:local`. It's never used when DATABASE_URL points at Postgres, or on Render, where the app won't start without all three settings, so it can't be switched on in the deployed app.
- **Supabase's Data API can't reach the tables.** Supabase serves the `public` schema over HTTP to anyone with the publishable key. Every table there has row-level security on with no policies, so that way gives no rows and changes nothing. The server connects as the tables' owner, which row-level security doesn't bind. A new table needs it turned on in its migration too.
- **The tests always use their own SQLite database and the stand-in**, whatever `.env` holds, so they never touch Supabase, run without the internet, and CI needs no secrets. The one exception checks the tables on a throwaway Postgres on the same computer, never Supabase: CI starts one for it, and on this computer it's skipped without one.

## Settings

| Setting | What it is |
|---|---|
| `DATABASE_URL` | The Postgres database on Supabase |
| `SUPABASE_URL` | The Supabase project's address, for signing in and checking tokens |
| `SUPABASE_PUBLISHABLE_KEY` | The only key the browser gets. It's safe to be seen, and lets the browser sign in and nothing more |

- On this computer they're in `.env`, which git ignores. On Render they're entered in Render's dashboard. They're never written in a file in git.
- It's all three or none. With only some of them, the app doesn't start, and says which ones are missing.

## Running it on this computer

- It works the same on Mac, Linux and Windows.
- **Setup, once:** install Node.js and uv, then run the two install commands in `docs/STATUS.md`. This needs the internet.
- **`npm run dev`** starts everything and prints the address to open, `http://localhost:5280`. If that address is taken, it says so and stops.
  - **Without the settings**, it uses the local SQLite file and the stand-in Local user, and works offline as it did before sign-in.
  - **With the settings**, it uses Supabase and real sign-in. That's the team's real data, the same as on Render.
- **`npm run dev:local`** starts a second copy at `http://localhost:5270`, with the local SQLite file and the stand-in Local user, ignoring the Supabase settings in `.env`. It can run beside `npm run dev`. ui-check uses it, so checking the screens never needs a real password or touches Supabase. If its address is taken, it says so and stops.
- **The built app** runs the way Render runs it, with `npm run build` then `npm start`, at `http://localhost:8260`: one server for the app and the API, the tables brought up to date first, and the settings from `.env`.
- Every change is kept: it's still there after a browser refresh and after a restart.
- **`npm run seed`** erases every change in the local SQLite file without asking and puts the sample data back. It works while the app is running, and `docs/STATUS.md` warns what it does. When DATABASE_URL points at Postgres it refuses and changes nothing, so nobody wipes the team's data by mistake.
- The database is created and filled with the sample data the first time the app starts on an empty one, SQLite or Postgres. After that it's never refilled by itself, even if every record is deleted.
- **The tables are brought up to date each time the app starts**, on SQLite and Postgres alike, so a change to a table never means deleting the database.
- `npm run dev` accepts connections only from this computer.
- Tests use their own database file, set by an environment variable.

## Deploying

- **Accountable runs on Render's free plan** as one web service, described by `render.yaml` at the root of the repo. FastAPI serves the built React app and the API, and the service answers at its `onrender.com` address.
- **Each start** brings the tables up to date, then fills them with the sample data if the database is empty.
- **The Supabase settings** are entered in Render's dashboard, not in `render.yaml`.
- **The free plan sleeps** after about 15 minutes with no visits, and the next visit waits about a minute while it wakes. The data is in Supabase, so nothing is lost.
- Using Accountable needs the internet, for Supabase and Render.
