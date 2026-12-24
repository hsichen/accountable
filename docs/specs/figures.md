# Spec: figures

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. The dashboard and the pipeline, which show these figures, are in `dashboard.md` and `pipeline.md`.

## Figures

These definitions apply everywhere a figure appears. "Today" is the date on the viewer's own device, so two people in different time zones can see a deal go late on different days. Months, the last 90 days and the last 12 months go by the same date.

| Figure | Definition |
|---|---|
| Open deal | Its stage is New, Qualified, Proposal or Negotiation |
| Open pipeline | Total value of the open deals |
| Expected revenue | Each open deal's value times its probability, added up. Late deals count too |
| Late deal | An open deal whose close date is before today. Due today isn't late |
| Revenue won in a month | Total value of the Won deals whose close date is in that month |
| Deals won in a month | How many deals that is |
| Overdue follow-up | Not done, and its date is before today |
| Upcoming follow-up | Not done, and its date is today or later |
| Recently closed | Won or Lost, with a close date in the last 90 days |

## The funnel

**The funnel** covers deals created in the last 12 months. It has five steps: New, Qualified, Proposal, Negotiation and Won. Each step shows the total value and the number of deals that got that far, so it shows where deals drop out:

- A Won deal counts in all five.
- A deal counts as won only while it is won, so a deal dropped on Won by mistake doesn't stay in the funnel as won. After it's reopened, it counts up to the furthest open stage it reached.
- An open deal counts up to the furthest stage it has reached, even if it has since moved back.
- A Lost deal counts up to the stage it was lost from.
- Skipped stages count as reached.
- A deal added straight into Lost counts in New only.

To do this, each deal keeps its furthest open stage. It starts as the stage the deal is added in, or New if that's Won or Lost. It moves up when the deal reaches a further open stage. When a deal is lost, it becomes the stage the deal was lost from, or stays as it is if the deal was Won. Undoing a stage change puts it back as it was before the change, so the funnel is as it was.
