# Intent: undo a stage change

## Problem

A deal dropped in the wrong column, or given the wrong stage on its page, can't be put back as it was. Dragging it back isn't enough. Moving to another stage overwrites the deal's probability, even one the user set, and moving to Won or Lost overwrites its close date. Its furthest stage can move up, which changes the funnel on the dashboard. And the timeline gains two entries for something that never happened. The whole team works on one board, so a slip by one person changes what everyone sees.

## Proposed outcome

Right after a deal changes stage, on the board or on its page, the person can undo the change. Undo puts back the deal's stage, probability, close date, furthest stage and place in its column, and removes the change's entry from the timeline, so the deal, the board, the figures and the timeline are as they were before the move.

## Constraints

- The same rules apply on the board and on the deal page, as they already do for changing stage.
- Each stage change keeps what it replaced: the probability, close date, furthest stage and place in the column. That needs new columns on `stage_changes` and a migration. The table already has row-level security, and `test_postgres.py` still passes.
- Stage changes made before this change didn't save those values, so they can't be undone.
- Undo is a change to the deal, so the deal's "Last changed by" becomes the person who undid it.
- **While this branch isn't merged, the app runs only with `npm run dev:local`.** `npm run dev` and `npm start` read the Supabase settings and run migrations when they start, so they would apply this branch's migration to the team's database. Render, still running `main`, would then fail with "Can't locate revision" the next time it starts.
- No new dependencies unless the plan makes the case for one.
- Every unit test, old and new, runs in under a second on this computer.

## Not in this change

- Undo for anything else, such as an edit to a deal's other fields, a deleted record or a moved card that stays in its column.
- Redo.
- A full history of who changed what, or recording who made a stage change.

## Decisions

Agreed on December 23, 2026.

1. **Where undo is offered, and for how long.** A small message after the change, "Moved Lighting controls to Negotiation" with an Undo button, stays for about 10 seconds or until dismissed. The newest stage change in the deal's timeline also has Undo, for as long as it can still be undone (see 2), so a slip noticed later can still be put right.
2. **What stops an undo.** Any later save to the deal, such as editing it, another stage change or a move in its column, by anyone, so an undo never overwrites later work. Logging an activity on the deal doesn't count, and neither does another card shifting near it. There's no time limit beyond that. When undo is refused, the message says why: "This deal has changed since it was moved, so the move can't be undone." A deal deleted in the meantime gets the usual "deleted by someone else" message.
3. **How far back undo goes.** Only the newest stage change of a deal, one step. Undoing it doesn't make the change before it undoable again. That one stopped being undoable when the newer change was saved, as 2 says.
4. **Who made a stage change isn't recorded.** It stays as it is today, under "Not in Accountable yet" in the spec.
5. **An undone change leaves no trace in the timeline.** Its entry is removed. The deal's "Last changed by" shows who undid it.

## Success criteria

1. A deal dragged to the wrong column and then undone is exactly as it was: its stage, its probability (including one the user set), its close date, its furthest stage, its place in the column, the board's figures and the dashboard's funnel. Its timeline has no entry for the move.
2. The same is true for a stage change made on the deal's page.
3. Undo moving a deal out of Won or Lost puts back its close date, and undo moving a deal into Won or Lost puts back its expected close date.
4. When the deal has changed since the move, or has been deleted, undo is refused with a message that says why, and nothing changes.
5. A stage change made before this change offers no Undo.
6. `npm run check` passes, and each new test has been seen failing for the reason it names, with the fix switched off.
7. The live app on Render keeps working throughout the build. After the merge, the migration runs on Supabase when Render starts, and undo works on the deployed app.
