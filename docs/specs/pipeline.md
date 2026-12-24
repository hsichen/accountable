# Spec: pipeline

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. What happens when a deal changes stage is in `deals.md`, the figures are defined in `figures.md`, and the look is in `look.md`.

## The board

- Six columns, one per stage. Won and Lost hold only the recently closed deals and say "Last 90 days". Older closed deals are in the Deals table.
- The top of the board shows the open pipeline and expected revenue. Each open column shows its number of deals, total value and expected revenue. Won and Lost show their number and total.
- A card shows the deal's name, organization, value and close date, and its probability while it's open. A late deal says how many days late it is. Clicking a card opens the deal.
- A card can be dragged to any place in any column, by mouse or keyboard, and stays where it's dropped. A marker shows where it will land.
- Each column has a button to add a deal at that stage. A deal that's added, or moved by editing it, goes to the top of its column.
- Figures change as soon as a card lands. If the change can't be saved, the card goes back and a message says so.
- After a card lands in another column, a message offers to undo the move, as "Undoing a stage change" in `deals.md` says. Undo puts the card back in its old column at its old place, and the figures go back with it. A move within a column offers no undo.

## In the chosen mockup

The mockup itself, and why it was chosen, are in `look.md`.

**Pipeline**

- Each column has a solid heading in its stage's color, with the stage's name, number of deals, total, expected revenue and add button. White cards, black in dark mode, sit below it on the page background.
- Won and Lost are slightly narrower than the open stages.
- The headings stay in view while the board scrolls.
