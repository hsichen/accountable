# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

- The toggle is a round moon/sun icon button in the menu bar, just left of Add deal. It's labelled "Dark mode" for screen readers and in a tooltip.
- Dark mode uses the brand's dark colors: a `#04232E` page, black panels and cards, and Sea Mist ink.
- Won is Midnight, which almost disappears on the dark page and panels. The plan proposes a Won color for dark mode that stands out and still differs from Lost's Sea Mist, for its column heading, stream block and chart. It shows screenshots for approval before the build goes further.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
4. Light mode is unchanged: every screen is screenshotted in light mode before and after the change, and the two sets match pixel for pixel, apart from the toggle. This is checked once and reported, not added to `npm run check`, so CI needn't keep screenshots for each platform.
