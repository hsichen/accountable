# Intent: sign-in, search and a user menu

## Problem

Accountable runs on one computer for one person. A team can't share it, nobody signs in, and there's no quick way to find a record.

## Proposed outcome

A small team shares one Accountable on the web. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it. A search box in the top bar finds any organization, contact or deal. A menu under your initials holds the theme, light, dark or system, and signing out.

## Constraints

- The data lives in Postgres on Supabase, still through SQLAlchemy Core. The tests keep their own SQLite databases.
- Sign-in uses Supabase Auth with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it, never from the request.
- There's no sign-up page. People are added in Supabase's dashboard.
- The settings live in .env as DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
- Each organization, contact, deal and activity records who added it and who last changed it.
- The end-to-end tests and ui-check sign in without anyone's real password and never touch Supabase. CI needs no secrets.
- Search ignores case and works the same on SQLite and Postgres.
- The theme moves from the dark mode button into the menu. System follows the device's setting.
- Accountable now needs an internet connection, for Supabase. The tests still run without one.
- The app deploys to Render's free plan as one web service: FastAPI serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. A render.yaml describes it, with the Supabase settings entered in Render, not written in the file.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Decided

Answered on December 22, 2026, after reading this against `docs/spec.md`.

- **Today is the browser's today.** Late deals, overdue follow-ups, the dashboard's months and the 90 and 12 month windows all go by the date on the viewer's own device, and times show in its local time. Render needs no time zone setting.
- **A person's name** is the display name set in their Supabase user metadata when they're added in the dashboard, or the part of their email before the @ if there's none. The initials on the menu come from it. Sample records show as added by "Sample data".
- **Local development** uses the local SQLite file and a stand-in user when the Supabase settings aren't in .env, so `npm run dev` works offline as it does today. With the settings, it uses Supabase and real sign-in. The stand-in user can never be switched on in the deployed app.
- **ui-check uses its own copy of the app**, started by `npm run dev:local`, with the local SQLite file and the stand-in user, whatever .env holds. It never needs a real password or touches Supabase, even when `npm run dev` is signed in to the team's data.
- **Search** matches names only. Results show under the box, grouped into organizations, contacts and deals, and picking one opens it. The search box on each table stays as it is.
- **The theme choice** is kept in each browser, not with the person's account. Picking System forgets it, and Accountable follows the device again.
- **`npm run seed`** resets only the local SQLite file. It refuses when DATABASE_URL points at Supabase, so nobody wipes the team's shared data by mistake. Supabase gets the sample data once, the first time the app starts on an empty database.

## Not in this change

- Roles and permissions: everyone can do everything.
- Moving the data in the local SQLite file to Supabase. Supabase starts with the sample data.
- Signing in with Google, magic links or a password reset.

## Success criteria

1. npm run check passes and never touches Supabase, with or without the settings in .env.
2. Signed out, every page shows the sign-in screen and every API route refuses. Signed in, everything works as before.
3. Every record and activity shows who added it.
4. Search finds an organization, a contact and a deal by part of a name, in any case.
5. The menu's theme choice is remembered, and System follows the device's setting.
6. The built app runs on this computer the way Render runs it, signed in against Supabase.

## For plan.md

How to build this belongs in `plan.md`, written at the build. These came up while settling the intent, for the plan to answer or carry. Remove this section once `plan.md` covers them.

- **Time zones:** the server needs the viewer's time zone to work out "today", so each request has to carry it. Times would be stored in UTC and shown in local time. Today's times are stored as local time with no zone, so the plan says what happens to the rows already in the local SQLite file.
- **The stand-in user** should be the same path the tests use. The plan says what keeps it from ever switching on in the deployed app.
- **Names on others' records:** the backend only sees the signed-in person's token, so to show who added a record someone else made it has to keep names it has seen, for example in a users table filled from each token.
- **Migrations:** there are none today, and the database file is deleted after a table changes. The plan picks how migrations run at start-up on both SQLite and Postgres.
- **Search:** whether it runs on the server or in the browser, given that it has to work the same on SQLite and Postgres.
- **Dependencies:** a Postgres driver, checking Supabase tokens on the backend and signing in from the browser may each need one. The plan makes the case for each, as the constraints ask.
