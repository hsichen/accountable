# Spec: activities and the timeline

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. What all records, forms and deletes share is in `common.md`. Follow-ups on the dashboard are in `dashboard.md`.

## The record

A note, call or email: something that happened with a contact or a deal. With a follow-up date it's also a follow-up, something that needs to happen, and it shows on the dashboard as a task until it's marked done.

| Field | Required | Notes |
|---|---|---|
| Type | Yes | Note, call or email |
| About | Yes | One contact or one deal, set by the page it's logged from |
| Description | Yes | |
| When it happened | Yes | Date and time. Starts as now, and can't be in the future. Something still to be done is a follow-up |
| Follow-up date | No | Any date |
| Next step | No | What to do next. Shown only with a follow-up date. If it's empty, the dashboard shows the description |
| Done | No | Applies only to a follow-up |

Removing the follow-up date also removes the next step and the done mark.

## The timeline

The contact and deal pages each show a timeline, as `contacts.md` and `deals.md` say.

**The timeline** is newest first and mixes activities and stage changes. The form for logging an activity is always open at the top, so logging a call means typing a description and saving. Each activity shows who added it. Activities can be edited, deleted and ticked done where they are. Stage changes can't be edited or deleted, because they're a record of what the app did. They go only when the deal is deleted, or when the newest is undone. While it can be undone, the newest has an Undo button, as "Undoing a stage change" in `deals.md` says.

## Deleting

| Record | Message |
|---|---|
| Activity | "Delete this call?" |
