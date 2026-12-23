# Spec: system design

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. `docs/TECH_STACK.md` sets the technology.

```
Browser                         This computer only
React app  ── /api, JSON ──►  FastAPI  ──►  SQLite file
(frontend/)                    (backend/)    (data/accountable.db)
```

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
| Database | SQLAlchemy Core |
| Checking what the API receives | Pydantic, which comes with FastAPI |

`package-lock.json` and `uv.lock` fix the versions.

## Data

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at |
| `contacts` | id, name, email, phone, job_title, status, organization_id, created_at |
| `deals` | id, name, organization_id, contact_id, stage, value, probability, close_date, furthest_stage, position, created_at |
| `activities` | id, type, contact_id, deal_id, description, happened_at, follow_up_date, next_step, done, created_at |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at |

- An activity has a contact or a deal, never both and never neither. The database enforces this.
- `value` is a whole number of dollars, and `probability` a whole number from 0 to 100.
- `position` is the deal's place in its column. It's kept for every deal, so the order survives a restart.
- Dates and times use the computer's local time.
- The server clears links and deletes activities itself, in one transaction with the delete. SQLite doesn't enforce links unless it's told to, so we don't rely on it for this.

## API

| Request | Does |
|---|---|
| `GET /api/dashboard` | Everything on the dashboard, worked out by the server |
| `GET`, `POST /api/organizations` | Lists all, with the counts the table and delete message need. Adds one |
| `GET`, `PATCH`, `DELETE /api/organizations/{id}` | One, with its contacts and deals. Changes it. Deletes it |
| The same for `/api/contacts` and `/api/deals` | One contact or deal comes with its links and its timeline |
| `POST /api/deals/{id}/move` | Moves a deal to a stage, before a given deal or at the end. Takes the new close date when reopening |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Logs, changes or deletes an activity, including marking it done |

- **The server applies every rule** in "Records and rules", so the board, the forms and any later client behave the same. Reopening a deal without a new close date is refused.
- Lists return every record. Searching, sorting and filtering happen in the browser, which is instant at a few hundred records.
- The board works out its own figures from the deals it has, so they change as a card lands. It then refreshes from the server.
- A refused request returns a message for each field, which the form shows. A missing record returns 404.

## Running it

- It works the same on Mac, Linux and Windows.
- **Setup, once:** install Node.js and uv, then run the two install commands in `docs/STATUS.md`. This needs the internet. Using Accountable doesn't.
- **`npm run dev`** starts everything and prints the address to open, `http://localhost:5280`. If that address is taken, it says so and stops.
- Every change is kept: it's still there after a browser refresh and after a restart.
- **`npm run seed`** erases every change without asking and puts the sample data back. It works while the app is running, and `docs/STATUS.md` warns what it does.
- The database is created and filled the first time the app starts. After that it's never refilled by itself, even if every record is deleted.
- The app accepts connections only from this computer, because there's no sign-in.
- Tests use their own database file, set by an environment variable.
