# Plan: undo a stage change

From `intent.md` in this folder, and "Undoing a stage change" in `docs/specs/deals.md`.

**While this branch isn't merged, run the app only with `npm run dev:local`.** `npm run dev` and `npm start` read the Supabase settings and run migrations at start, so they would put migration 0005 on the team's database, and Render, still on `main`, would then fail with "Can't locate revision" the next time it wakes.

## How it works

- **Each stage change keeps what it replaced.** `_save` in `backend/routes/deals.py` already writes the `stage_changes` row. It now also writes the deal's probability, close date and furthest stage from before the save, and its place in its old column. The place is counted from the top among the deals in that column, not taken from `position`, because a column isn't renumbered when a deal leaves it, so its `position` values can have gaps.
- **"Saved since" is one comparison.** `_save` takes the time once and uses it for both the deal's `updated_at` and the change's `changed_at`. The newest change can be undone when it has its `from_` values and the deal's `updated_at` still equals its `changed_at`. Any later save, through `_save` or an undo, moves `updated_at` on. Another card shifting near it goes through `_place`, which doesn't touch `updated_at`, so it doesn't stop an undo. Neither does a contact's delete clearing the deal's link, which doesn't mark the deal changed either. The rule lives in one function, `can_undo`, in `backend/rules.py`, used by both the route and the timeline.
- **Undo** is `POST /api/deals/{id}/undo-move`. It finds the deal (404 if it's gone), takes its newest stage change and refuses with `Refused`, a 422, if `can_undo` says no, with "This deal has changed since it was moved, so the move can't be undone". Otherwise it writes back the stage, probability, close date and furthest stage, marks the deal changed by the person undoing, deletes the change's row and puts the deal back at its old place in its old column. It doesn't go through `change_deal`, since it's putting back values the rules already allowed, not making a new change.
- **The timeline** marks the newest stage change of a deal with `can_undo`. The deal page shows Undo on it. Contact timelines and the dashboard don't show it.
- **The message** is one provider for every screen, `frontend/src/records/undo-move.tsx`, mounted in `app.tsx` around `DealFormsProvider`, so the deal form can use it too. It holds one message at a time: "Moved Lighting controls to Negotiation" with Undo and Dismiss, in the `Toast` that already exists, in the same place at the bottom of the screen. It goes after 10 seconds, and the time stops while the pointer is over it or the focus is in it. The caller gives it the undo to run, so the board can slide the card back. If the undo fails, the same place shows why, with no Undo.
- **Three places show it:** the board after a card lands in another column, the deal page's stage path, and the deal form when a save changed the stage. On the board, the undo runs in the same mutation scope as moves, `board`, so it can't cross a drag that follows it. The card slides back with the existing `putBack`, and then takes the focus, as after a drop.

## Files that change

Grouped so that the backend and the frontend could each be built by a different agent, the frontend against the API as `system.md` describes it.

**Backend**

- `backend/db.py`: `from_probability`, `from_close_date`, `from_furthest_stage` and `from_position` on `stage_changes`, all nullable, with the same check on `from_furthest_stage` as on `furthest_stage`.
- `backend/migrations/versions/0005_undo_stage_change.py`: adds those columns with `batch_alter_table`, as 0002 does. The changes already there keep empty values, so they can't be undone. `stage_changes` already has row-level security.
- `backend/records.py`: `changed` takes the time, so `_save` can give it the one it uses for `changed_at`.
- `backend/rules.py`: `can_undo(change, deal)`.
- `backend/routes/deals.py`: `_save` writes the `from_` values, `_place` can put a deal at a given place counted from the top, and the new `undo-move` route. `_column`, the ids in a column top to bottom, is shared by `_place` and the count from the top, and `_newest_change` finds the change to undo, newest by `changed_at` then id, as the timeline orders them.
- `backend/timeline.py`: `can_undo` on every stage change, true only on the newest in a deal's own timeline while it can be undone. The query also takes the deal's `updated_at` for the comparison.
- `backend/tests/test_moves.py`, `test_timeline.py`, `test_migrations.py`, `test_postgres.py`: see Proof.

**Frontend**

- `frontend/src/lib/types.ts`: `can_undo` on `StageChange`.
- `frontend/src/records/undo-move.tsx`, `undo-move.module.css` and `undo-move.test.tsx`: the provider, `useUndoMove`, `useSendUndo`, and the message with its timer.
- `frontend/src/components/toast.tsx` and `toast.module.css`: `ToastAction`, the Undo button, styled as the toast's link is.
- `frontend/src/app.tsx`: mounts the provider.
- `frontend/src/pages/pipeline/pipeline.tsx`, `save-move.ts` and `move.ts`: the message after a move to another column, and the undo in the `board` scope with the slide back. `applyUndo` in `move.ts`, with tests in `move.test.ts`.
- `frontend/src/pages/deal.tsx`: the message after a change on the stage path.
- `frontend/src/records/deal-forms.tsx`: the message after a form save that changed the stage.
- `frontend/src/components/timeline.tsx` and `timeline.module.css`: Undo on the entry that has `can_undo`, with a refusal shown in the timeline's existing problem slot.
- `frontend/src/pages/testing.ts`, `timeline.test.tsx` and `dashboard/recent-activity.test.ts`: their stage changes have `can_undo`.
- Tests beside each: `pipeline.test.tsx`, `deal.test.tsx`, `deal-form.test.tsx`, `timeline.test.tsx`.

**End to end**

- `e2e/pipeline.spec.ts`: undo after a drag.
- `e2e/timeline.spec.ts`: undo from the deal page and its timeline, and a refused undo.

**Docs**

- `docs/STATUS.md`: what's built, at the end.
- This plan, kept true to what's built.

## Order of work

### Phase 1: the backend

- [x] 1.1 Columns in `db.py` and migration 0005. `test_migrations.py` passes.
- [x] 1.2 `_save` writes the `from_` values with one time for `updated_at` and `changed_at`. Tests for what's kept, including the place counted from the top in a column with gaps. The `from_` values aren't shown anywhere, so these tests go through the undo, and were written with 1.3's.
- [x] 1.3 `can_undo` and the `undo-move` route, with `_place` at a given place. Tests for each criterion in Proof.
- [x] 1.4 `can_undo` in the timeline.
- [x] 1.5 `test_postgres.py` on a local Postgres: an undo works there, with its time comparison, and the migration leaves row-level security on. The app won't start with `DATABASE_URL` alone, so the test calls the route functions directly, each in its own transaction, as a request would be. Its person is added to `users` first, since Postgres enforces that link.

### Phase 2: the frontend

- [x] 2.1 `can_undo` in `types.ts`, and the provider with its message and timer, mounted in `app.tsx`. Its two message areas are live regions with no role (`aria-live` polite for the message, assertive for a failed undo), because an empty `status` and `alert` on every screen broke the tests that look up a screen's own. After the pointer leaves or the focus goes, the message has its full 10 seconds again. A failed undo stays until it's dismissed, as the board's failed move does.
- [x] 2.2 The board: the message after a move to another column, the undo in the `board` scope and the slide back. Also after a reopen through its dialog. React Query hands the refreshed deals to the board a moment after the undo is saved, which is too late for the slide, so the board keeps the deals with the undo applied (`applyUndo` in `move.ts`) until the loaded ones change. A move that fails takes the message away, so the two don't overlap.
- [x] 2.3 The deal page's stage path and the deal form. `useSendUndo` in `undo-move.tsx` sends the undo and loads every screen again, done or refused. The deal page, the form and the timeline use it. After Undo the focus goes to the stage path's button for the stage the deal went back to, found by name. Anywhere else it goes back to where it was before it went into the message. The news of an added deal and the undo message take each other's place.
- [x] 2.4 Undo in the timeline. Its name says which move it undoes, such as "Undo the move from New to Qualified". The button goes once the undo is done, so the deal page, through the timeline's `onUndone`, puts the focus on the stage path's button for the stage the deal went back to.

### Phase 3: end to end and checks

- [x] 3.1 End-to-end tests for the board, the deal page and a refused undo. The refused undo is set up with an edit through the API, which is another person's save as far as the page knows, rather than a second tab. Each was seen failing with its fix switched off: the time comparison, the pointer holding the message, and the board's own copy of the undone deals.
- [x] 3.2 `npm run check` passes: 706 frontend unit tests, 333 backend tests and 100 end-to-end tests. The light-mode comparison in `e2e/screens/` also matches pixel for pixel on all 17 screens, as the sample data's stage changes offer no Undo.
- [x] 3.3 ui-check on the board, the deal page and the Deals table, in light and dark mode, with the message showing. ui-check changes nothing, so it can't bring up the message: it checked the timeline's Undo, on a move set up through the API, and the board and the Deals table, and found nothing. The message was checked by hand, on a scratch copy (`ACCOUNTABLE_DB`), after a move on the board (light and dark), on the deal page (dark) and in the form on the Deals table (light), with Undo pressed in each.
- [x] 3.4 `docs/STATUS.md` updated, and this plan ticked and true to what was built.

### At Deploy: the review's fixes

The reviewer found nothing Important. Three of its nits were fixed, each with a test seen failing without its fix:

- A deal moved again on the board, or saved again in its form without a change of stage, takes away the message about its last move (`dismiss(id)` in `undo-move.tsx`, and each offer carries the deal's id). And a board move saved after a later move of the same deal offers no undo (`lastMove` in `pipeline.tsx`).
- A second press of the timeline's Undo while the first is being sent does nothing (`undoing` in `timeline.tsx`), where it was refused and said so.
- The backend test of what undo puts back also compares the dashboard's recent activity, which the Proof promised and the test left out.

## Risks

- **The team's database.** The new migration must not reach Supabase before the merge, as the note at the top says. `test_postgres.py` runs on a local Postgres instead, named `accountable_test` as it requires.
- **The time comparison.** It relies on `_save` using one time for both columns, and on SQLite and Postgres keeping the time to the microsecond. A test on each checks an undo works straight after a move and is refused after a later save. The test clock ticks on, so two saves in one test get different times.
- **Old values in a form save.** A save that changes the stage and the value at once keeps the new value after undo, and puts back the probability from before the save, as `deals.md` says. A test pins this, so a later change can't quietly undo the whole save.
- **The place in the column.** Counted from the top at the time of the move. If the column has changed since, the deal goes back to the same count, which may not be between the same two cards. The test for a column with gaps covers the counting.
- **The board's pending moves.** The message shows only after a move is saved, and the undo waits behind any move still saving, in the `board` scope. A test moves one deal, then another whose save is held, presses Undo on the first, and checks the undo is sent only after the second move is saved. A deal moved again takes away the message about its last move, and a move saved after a later move of its deal offers none, since the undo would undo the later one: two tests, added at Deploy.
- **dnd-kit stops the next click for 50ms after a pointer drag** ("Good to know" in `STATUS.md`). A test that clicks Undo straight after a drop needs the same wait as the board's other tests.
- **The fake clock in the end-to-end tests** also runs the message's timer. A test moves the clock on to check the message goes after 10 seconds, and stays while the pointer is over it.
- **Focus after Undo.** The message goes when Undo is pressed, so the focus would drop to the page. On the board it goes to the card. On the deal page, to the stage path's current stage.
- **The pixel-for-pixel screenshots in `e2e/screens/`.** The sample data's stage changes have no `from_` values, so no Undo shows on a fresh deal page and the screenshots don't change. If one does, find out why before taking a new one.
- **Complexity of at most 15 a function.** The undo route stays small by keeping the rule in `can_undo` and the placing in `_place`.

## Proof

**Backend unit tests** (`test_moves.py`, `test_timeline.py`)

- A move, then an undo, puts back the stage, probability, close date, furthest stage and place in the column, and removes the change. For each kind of change in `deals.md`'s table: between open stages, to Won or Lost, and from Won or Lost back to an open stage.
- A probability the user set before the move comes back.
- A form save that changed the stage and the value keeps the new value after undo.
- Undo is refused, and changes nothing, after any later save: an edit or a move within its column. After another stage change, an undo undoes that newer one, and the earlier one stays. The refusal names the reason.
- Undo still works after another card shifted near it, and after an activity was logged on the deal.
- After an undo, the change before it can't be undone.
- A stage change without `from_` values, as from the sample data, can't be undone.
- An undo on a deleted deal answers 404.
- The undo marks the deal changed by the person undoing, and adds nothing to the timeline.
- The undone change leaves the dashboard's recent activity, and the funnel is as before.
- The timeline marks only the newest stage change with `can_undo`, and only while it can be undone.
- `test_auth.py` already refuses the new route without a sign-in, since it walks every route.

**Migration and Postgres** (`test_migrations.py`, `test_postgres.py`)

- The migrations end at the tables in `db.py`.
- A database at 0004 with stage changes is brought up to date, and its changes can't be undone.
- On Postgres: a move then an undo works, an undo after a later save is refused, and every table still has row-level security.

**Frontend unit tests**

- The message: its text, Undo, Dismiss, gone after 10 seconds, kept while hovered or focused, and one at a time.
- The board: the message after a move to another column, none after a move within one. Undo puts the card back and focuses it. A refused undo shows why.
- The deal page and the deal form: the message after a stage change, and none after a save that didn't change the stage.
- The timeline: Undo only on the entry with `can_undo`. A refusal shows in the timeline.

**End to end**

- Drag a deal to another column, press Undo: the card, the column figures and the deal's timeline are as before.
- Change a deal's stage on its page, leave the message to go, then undo from the timeline.
- Move a deal, edit it, then press the timeline's Undo after a reload: there's none to press. Then move, and in a second tab edit it, and press Undo in the first: it's refused with the message.

Each new test is seen failing for the reason it names with its fix switched off, as `AGENTS.md` says.
