# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

- The toggle is a round moon/sun icon button in the menu bar, just left of Add deal. It's labelled "Dark mode" for screen readers and in a tooltip.
- Dark mode uses the brand's dark colors: a `#04232E` page, black panels and cards, and Sea Mist ink.
- Won is Midnight, which almost disappears on the dark page and panels. The plan proposes a Won color for dark mode that stands out and still differs from Lost's Sea Mist, for its column heading, stream block and chart. It shows screenshots for approval before the build goes further.

## Constraints

- With no choice saved, the app follows the computer's light or dark setting, and the toggle matches it, including when the setting changes while the app is open. If the browser reports no setting, light mode is the default.
- The app remembers a choice that differs from the computer's setting. Clicking the toggle back to match the computer forgets it, so the app follows the computer again.
- The app opens in the right mode, without showing the other one first.
- Switching modes fades briefly, whether by the toggle or because the computer changed setting, except for people who ask their computer for less motion.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- A layout for phones.

## Success criteria

1. npm run check passes.
2. New end-to-end tests prove that the toggle works and is remembered after a reload, that the app follows the computer's setting when no choice is saved, and that clicking back to match the computer forgets the choice.
3. A new end-to-end test proves there's no flash on opening: with dark mode saved, and separately with the computer set to dark and nothing saved, the page is already dark before the app's own script runs.
4. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
5. Light mode is unchanged: every screen is screenshotted in light mode before and after the change, and the two sets match pixel for pixel, apart from the toggle. This is checked once and reported, not added to `npm run check`, so CI needn't keep screenshots for each platform.
