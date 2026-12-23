# Spec: Accountable

This describes Accountable as it stands today: the problem it solves, what it does and how it's designed. `docs/TECH_STACK.md` sets the technology.

This file is the summary. The detail is in one file per product area in `docs/specs/`, listed under "Areas".

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer, like a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections: a dashboard of how sales are going, organizations, contacts, deals, and a pipeline board. "Areas" lists the file that describes each one.

### Who uses it

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later. This is a made-up user, since Accountable is built as part of a course, and the data is made up too.
- They have about 30 open deals at a time, and at most a few hundred organizations, contacts and deals in all. Every screen feels instant at that size.
- No other systems are involved.

### What matters most

Accountable could fail in two ways while still working: by looking generic and by feeling clunky. When there's a trade-off, avoiding those comes first.

- **Not generic:** it's recognizably Accountable, with its own fonts, colors and character. It doesn't look like an admin template or a component library's defaults.
- **Not clunky:** everyday actions, such as adding a deal, moving a card, logging a call or marking a follow-up done, take few steps, happen where the salesperson already is, and show their result at once.

## Areas

| File | What it covers |
|---|---|
| [`specs/common.md`](specs/common.md) | What every record and screen shares: the rules for fields, the list of screens and the menu, and how tables, forms, deleting and errors work |
| [`specs/organizations.md`](specs/organizations.md) | The organization record, its table, its page and its delete message |
| [`specs/contacts.md`](specs/contacts.md) | The contact record and leads, its table and filter, its page and its delete message |
| [`specs/deals.md`](specs/deals.md) | The deal record, what happens when it changes stage, its table, its page and its delete message |
| [`specs/activities.md`](specs/activities.md) | Notes, calls, emails and follow-ups, the timeline, and an activity's delete message |
| [`specs/figures.md`](specs/figures.md) | What each figure means, and how the funnel counts deals |
| [`specs/dashboard.md`](specs/dashboard.md) | The dashboard, its layout in the mockup and how the stream works |
| [`specs/pipeline.md`](specs/pipeline.md) | The pipeline board and its layout in the mockup |
| [`specs/look.md`](specs/look.md) | Color, dark mode, type and numbers, screen size and access, and the chosen mockup |
| [`specs/system.md`](specs/system.md) | How it's built: libraries, data, API and running it |
| [`specs/sample-data.md`](specs/sample-data.md) | The sample data it starts with |

## Not in Accountable yet

- Sign-in, user accounts, several people sharing the same data, and a record of who did what.
- Using Accountable from anywhere but the computer it runs on.
- A layout for phones.
- AI features, and email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard, a search across all sections, and a separate page for follow-ups.
- Tags or custom fields, and changing the pipeline stages.
- Importing or exporting data, and backups.
- Bulk changes, and undo, apart from unticking a follow-up.

**Next: undo a stage change**, from the board or the deal page. Dragging a card back isn't enough, because the deal's old close date and any probability the user set are lost, and its timeline gains two entries. Undo puts back the stage, probability, close date, furthest stage and place in the column, and removes the timeline entry.
