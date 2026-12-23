# Spec: deals

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. What all records, tables, forms and deletes share is in `common.md`. The board is in `pipeline.md`, and the figures about deals are in `figures.md`.

## The record

A potential sale.

| Field | Required | Notes |
|---|---|---|
| Name | Yes | |
| Stage | Yes | New, Qualified, Proposal, Negotiation, Won or Lost. Starts as New, or as the column it's added in. A deal can be added straight into Won or Lost, to record past business |
| Value | Yes | Whole US dollars, with no cents, from zero to $1,000,000,000 |
| Close date | Yes | Expected while the deal is open, actual once it's closed. A closed deal's close date can't be in the future |
| Probability | Filled in | 0 to 100%. Can be changed while the deal is open, and a change is kept until the stage changes |
| Organization | No | Same picker as for a contact |
| Main contact | No | The organization's own contacts are listed first. Picking a contact fills in the organization if it's empty |

The usual probabilities are New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%.

The app also records when a deal was created, the furthest open stage it has reached, and its place in its column.

## When a deal changes stage

The same rules apply whether the deal is dragged on the board or edited in a form.

| Change | Probability | Close date |
|---|---|---|
| Between open stages | Becomes the new stage's usual one | Doesn't change |
| To Won or Lost, including from one to the other | 100% or 0%, and can't be changed | Becomes today. Can be edited later |
| From Won or Lost back to an open stage | Becomes the new stage's usual one | The app asks for a new one, today or later |

- In a form, picking a stage fills in the new probability and close date straight away, so both can be changed before saving.
- On the board, dropping a closed deal on an open stage opens a small dialog asking for the date. Canceling it puts the card back.
- Each change adds an entry to the deal's timeline, such as "Moved from Proposal to Negotiation". Moving a card within its column doesn't, and neither does adding a deal.

## The table

| Table | Columns | First sorted by |
|---|---|---|
| Deals | Name, organization, main contact, stage, value, probability, close date | Stage in pipeline order, then close date |

Late deals show how late they are beside their close date.

## The record page

- **Deal:** its details, organization, main contact, who added it and when, who last changed it, and its timeline. The stage can be changed right on the page.

The timeline itself is in `activities.md`.

## Deleting

| Record | Message |
|---|---|
| Deal | "Delete Lighting controls? Its 6 activities will be deleted." |

A deal's message doesn't count its stage changes.
