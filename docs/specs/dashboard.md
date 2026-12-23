# Spec: dashboard

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. The figures it shows are defined in `figures.md`, and its look in `look.md`.

## The screen

How sales are going for the whole team, at a glance. It should be visually stunning. Everyone sees the same figures and the same follow-ups.

- **Open pipeline and expected revenue**, as exact amounts.
- **Revenue won each month**, as a line chart, and **deals won each month**, as a bar chart, for the last 12 months, including this one.
- **The sales funnel, as a stream.** This is also the picture of the pipeline, as it shows what's still open at each stage.
- **Follow-ups:** overdue first, oldest at the top, then upcoming, soonest first. Each shows its next step, who or what it's about, and its date: "4 days late", "Today" or "Jan 5". The first seven show, and "Show all 12" opens the rest in place.
- **Recent activity:** the seven latest activities and stage changes, newest first, each with what it's about and when, and for an activity who added it.

Ticking a follow-up marks it done at once. It stays, crossed out, until you leave the page, so a mistake can be unticked. Follow-ups, activities and deals on the dashboard all open the record they're about. Charts show exact figures when you point at them.

## In the chosen mockup

The mockup itself, and why it was chosen, are in `look.md`.

**Dashboard, from the top**

1. **The stream**, across the full width, headed "Where our deals go". Open pipeline and expected revenue are at its top right.
2. **Three columns:** follow-ups on the left, revenue won (a line) above deals won (bars) in the middle, and recent activity on the right.

Follow-ups were at the bottom in the first version of the mockup. They moved up because they're what the salesperson acts on each day.

**How the stream works**

- It has five blocks, New to Won, each as tall as the value that reached that stage, with the stage's name and value inside. If a block is too short for its text, the text goes above it.
- From each of the first four blocks, a pale band carries on to the next stage, a branch in the stage's color goes up for deals still open, and a Sea Mist branch goes down for deals lost. Together they're as tall as the block, so nothing goes missing. Each branch is labeled with its amount.
- Pointing at a block or a band shows the exact amount. For a block, it also shows the number of deals.
- With no deals in the last 12 months, the panel says so in place of the stream.
- "Still open" can differ from the board's figures. The stream leaves out deals created more than 12 months ago, and shows a deal that moved back at the furthest stage it reached.
