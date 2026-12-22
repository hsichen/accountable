# Plan: dark mode

This plan builds the dark mode that `docs/spec.md` describes, for the reasons in `intent.md` in this folder. Read both first, and load the brand skill before any UI work. The spec has the behavior and the colors, and this plan doesn't repeat them. If the two disagree, the spec is right.

**Needs your approval during the build:** Won's dark color, and the other new dark values, from screenshots at the end of Phase 3. Nothing after Phase 3 starts until they're agreed.

**Small additions to the spec**, written into it in Phase 3 once the colors are agreed:

- Toasts, chart tooltips, checked boxes, the selected day in a date picker and the selected activity type use the same fill as the menu pill: Midnight with white text in light mode, Sea Mist with Midnight text in dark mode. Midnight would almost disappear on the dark page for these too.
- The exact dark values for Won, the secondary ink and the chart lines, in place of the spec's descriptions.

## Files that change

Everything is changed unless marked new. The backend doesn't change.

### Frontend, in `frontend/`

| File | What changes |
|---|---|
| `index.html` | A small inline script in `<head>` sets `data-mode="dark"` on `<html>` before anything paints, from the saved choice or the computer's setting. `tokens.css` and `base.css` are linked here, so they load before the first paint |
| `src/main.tsx` | No longer imports `tokens.css` and `base.css`. In dev, Vite adds imported CSS only once the script runs, which would flash an unstyled white page |
| `src/styles/tokens.css` | New semantic tokens for every color named elsewhere today (below). Light values stay exactly as they are. A `:root[data-mode='dark']` block gives the dark values |
| `src/styles/base.css` | The checkbox uses tokens. `color-scheme: dark` in dark mode only, so native scrollbars and controls follow. The fade's length |
| `src/lib/mode.ts` (new) | The rules as plain functions: which mode to show, and what to save after a click. The `useMode` hook: follows the computer's setting, saves to `localStorage`, sets the attribute, and fades |
| `src/components/mode-toggle.tsx`, `mode-toggle.module.css` (new) | The round button, from React Aria's `ToggleButton` inside a `TooltipTrigger`, both already installed |
| `src/components/icons.tsx` | `MoonIcon` and `SunIcon` |
| `src/app.tsx`, `app.module.css` | The toggle in the menu, just left of Add deal. The pill uses the new tokens |
| `src/components/button.module.css`, `toast.module.css`, `messages.module.css`, `fields.module.css`, `data-table.module.css`, `dialog.module.css` | Colors named directly become tokens |
| `src/pages/deal.module.css`, `pipeline/pipeline.module.css`, `dashboard/tip.module.css`, `records/activity-form.module.css` | The same |
| `src/pages/dashboard/charts.tsx` | The chart cursor uses a token, not `--sea-mist` |
| `vite.config.ts` | Not part of dark mode, but found while building it. The dev server's proxy to the API opens a new connection for each request, because reusing one the API is closing lost about one request in ten runs of `problems.spec.ts`, which then timed out. It was there before this change |
| `src/test-computer.ts` (new), `src/test-setup.ts` | A `matchMedia` stand-in, light by default, because jsdom has none. `test-setup.ts` loads it, and after each test resets it and clears `localStorage` |
| `src/lib/mode.test.ts`, `src/components/mode-toggle.test.tsx`, `src/styles/tokens.test.ts` (new) | See Proof |

**The new tokens.** Today these places name Midnight, Sea Mist, white or an `rgb()` directly. Each becomes a token with today's value in light mode:

| Token | Light (today) | Used by |
|---|---|---|
| `--inverse`, `--inverse-ink`, `--inverse-hover` | Midnight, white, `#0a4d63` | Menu pill, dark button, toast, chart tooltip, checked box, selected day and date segment, selected activity type, invalid field border |
| `--hover` | Sea Mist | Hover on plain buttons, the deal's stage path and activity types |
| `--problem` | Sea Mist | The "something went wrong" message |
| `--field` | white | Fields, popovers, the search box, the selected filter, checkboxes |
| `--field-focus` | `rgb(17 138 178 / 0.3)` | The ring around a focused field |
| `--wash`, `--wash-hover` and the rest | the `rgb(255 255 255 / …)` values | The add button on column headings, the table filter, the toast's close button |
| `--backdrop` | `rgb(7 59 76 / 0.45)` | Behind dialogs |
| `--shadow-card` | `0 2px 10px rgb(7 59 76 / 0.1)` | A card on hover |
| `--chart-cursor` | Sea Mist | The line that follows the pointer on the revenue chart |

The washes over a column heading depend on the heading's ink, so they're set per stage, like `--new-ink`. In dark mode Won's ink becomes Midnight, so its add button uses the same wash as New's.

### End-to-end tests, in `e2e/`

| File | What changes |
|---|---|
| `mode.spec.ts` (new) | See Proof |
| `screens/screens.spec.ts`, `screens/playwright.config.ts` (new) | A one-off run, not part of `npm run check`. It screenshots every screen in light mode and compares the shots pixel for pixel with Playwright's `toHaveScreenshot`, and saves the dark-mode shots |
| `playwright.config.ts` (root) | Leaves out `e2e/screens/` |
| `.gitignore` (root) | Ignores the light-mode baselines, which are only for this check |

### Docs

| File | What changes |
|---|---|
| `docs/spec.md` | The additions above, in Phase 3 |
| `docs/STATUS.md` | Dark mode is done. How to rerun the light-mode comparison |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` (new) | Success criterion 4 |

## Order of work

Six phases. Each ends with `npm run check` passing and the app running, so each is a good point to commit. Finish one before starting the next.

### Phase 1: a picture of light mode as it is

- [x] Write `e2e/screens/`. It uses the shared fixtures, so the clock and sample data are fixed. It waits for the fonts and turns animation off. The selector for the toggle is set to `visibility: hidden` in every shot, which is harmless before the toggle exists. Hidden, the toggle leaves page background where it stood, as there was before, and Add deal doesn't move.
- [x] The screens: dashboard, with a chart tooltip showing and with every follow-up showing. Organizations, one organization. Contacts filtered to Leads, one contact. Deals, one deal. Pipeline, and a card dragged over another column. Add deal with a field error, an open organization picker and an open date picker. A delete question, the reopen dialog and a toast. No matches. "Accountable isn't responding". A record that no longer exists, and an address with no page.
- [x] Take the baselines on the unchanged app. Run it a second time to prove two runs of the same code match.

**Done when** two runs on the unchanged app match pixel for pixel. Nothing in the app has changed yet.

### Phase 2: every color is a token, and light mode is unchanged

- [x] Write the `tokens.test.ts` checks from Proof first. Both fail today.
- [x] Add the new tokens and move every color named outside `tokens.css` into one, with exactly today's value.
- [x] Link `tokens.css` and `base.css` from `index.html` instead of importing them in `main.tsx`. Keep their order, so they still come before the components' CSS.

**Done when** the screens run matches the baselines, and no file but `tokens.css` names a color.

### Phase 3: the dark colors, and Won's. Stop for approval

- [x] Add the `:root[data-mode='dark']` block. Starting values, to be tuned on screen:

  | Token | Dark value | Why |
  |---|---|---|
  | `--page`, `--panel`, `--text` | `#04232E`, black, Sea Mist | From the brand |
  | `--text-soft` | `#8FA6AE` | 6.4 to 1 on the page, 8.2 on black |
  | `--won`, `--won-ink` | Sky `#94CADC`, Midnight | Recommended. 6.7 to 1 for its text. It stands out on black, and its blue sets it apart from Sea Mist's grey. It's Cerulean lightened, so it reads as related to Negotiation, the stage before it, yet much lighter |
  | `--won`, other candidate | White, Midnight | The mirror of light mode, where Won is the darkest color. But white next to Sea Mist is only 1.5 to 1, so Won and Lost could look alike |
  | `--inverse`, `--inverse-ink` | Sea Mist, Midnight | As the spec says for the menu pill. 8.4 to 1 |
  | `--field-line` | `#5E7A85` | 4.6 to 1 on black, over the 3 to 1 a field's outline needs |
  | `--new-pale` and the other stream bands | Darker tints of each stage color | The light ones would glare on black |
  | `--line`, `--hover`, `--field`, `--problem`, washes, `--backdrop`, shadows | Chosen on screen | Shadows become black, since Midnight shadows don't show on a dark page |

- [x] Add `color-scheme: dark` to the dark block.
- [x] Screenshot the dashboard and the pipeline in dark mode with each Won candidate, by setting the attribute in the screens run. Show them with the light ones.
- [x] **Stop. Wait for the colors to be agreed.**
- [x] Write the agreed values and the additions at the top of this plan into `docs/spec.md`.

**Done when** the colors are agreed, the contrast checks pass for both modes, and light mode still matches the baselines.

### Phase 4: the toggle, and remembering the choice

- [x] Write the `mode.test.ts` and `mode-toggle.test.tsx` tests, and the `mode.spec.ts` tests for the toggle, remembering and following the computer.
- [x] `mode.ts`: the rules, then `useMode`. It reads the computer's setting with `matchMedia('(prefers-color-scheme: dark)')` through `useSyncExternalStore`, so a change while the app is open shows at once. It saves under one key in `localStorage`, and removes the key when the click matches the computer. A saved value it doesn't recognize, or a `localStorage` that throws, counts as nothing saved.
- [x] A saved choice stays when the computer changes setting, as the spec says: "whatever the computer is set to". Only a click forgets it.
- [x] `MoonIcon`, `SunIcon` and the toggle, then put it in the menu.

**Done when** the toggle works by mouse and keyboard, the choice survives a reload, and light mode still matches the baselines apart from the hidden toggle.

### Phase 5: opening without a flash, and the fade

- [x] Write the no-flash tests in `mode.spec.ts` first.
- [x] The inline script in `index.html`: the same rule as `mode.ts`, in a few lines of plain JavaScript, inside a `try`. It must run before the linked CSS is applied, so it goes first in `<head>`.
- [x] The fade: `useMode` changes the attribute inside `document.startViewTransition`, which crossfades the whole page, for about 200 ms. It switches straight away when the browser lacks it or the computer asks for less motion.

**Done when** the no-flash tests pass, and the fade shows when switching by the toggle and when the computer's setting changes.

### Phase 6: finish

- [x] Go through every screen in dark mode by eye, as listed under "Checked by eye".
- [x] Save the four screenshots in this folder.
- [x] Run the light-mode comparison a last time and report the result.
- [x] Update `docs/STATUS.md`.

**Done when** `npm run check` passes, and every box in this plan is ticked.

## Risks

Most serious first.

| Risk | What we do about it |
|---|---|
| **Light mode changes by accident.** A wash or shadow moved into a token with a slightly different value, or the CSS loading in a different order once it's linked from `index.html` | Pixel comparison with the baselines at the end of Phases 2 to 6. Light values are copied as they are, never rewritten as "the same color" in another form |
| **A flash of the wrong mode on opening.** In dev, which the end-to-end tests use, CSS imported by `main.tsx` arrives only after the app's script runs | The two global stylesheets are linked from `index.html`, and the inline script runs before them. The no-flash test blocks `main.tsx` altogether, so it proves the page is right without it |
| **No Won color meets every goal at once.** It must stand out on black, differ from Sea Mist, not look like another stage, and carry readable text | Two candidates are shown side by side in Phase 3, and the build waits for a decision. A stage is always named in words too, so color is never the only clue |
| **The inline script and `mode.ts` drift apart,** such as a renamed key, so the page opens in one mode and then switches | The no-flash test saves the choice by clicking the real toggle, then reloads with `main.tsx` blocked. If the two disagree on the key or the rule, it fails |
| **A color gets named outside `tokens.css` later,** and that screen breaks in dark mode | `tokens.test.ts` scans the frontend's CSS and code for color values outside `tokens.css` |
| **The fade gets in the way.** During a view transition the page is a picture of itself for a moment, and the end-to-end tests fake the clock | It's short, and tests wait for the result rather than for time to pass. The fade is skipped in unit tests, as jsdom lacks it |
| **Every unit test that renders the app fails,** because jsdom has no `matchMedia` | A stand-in in `test-computer.ts`, light by default, that a test can switch to dark |
| **Popovers, dialogs and toasts stay light,** because React Aria puts them at the end of `<body>`, outside the app | The attribute is on `<html>`, so everything on the page is inside it |
| **Native scrollbars and controls stay light in dark mode** | `color-scheme: dark` in the dark block. It's not set in light mode, so light mode is unchanged |

### What this could break

The existing end-to-end tests run with Playwright's default light setting and nothing saved, so they see light mode as they do now. The menu test in `shell.spec.ts` checks the links and Add deal, and the toggle doesn't change either. CI runs on Linux, which hides scrollbars, so the no-flash test checks colors, not pixels.

### What we decided against

- **A theme library.** The rules take a few dozen lines, and the usual libraries are built for frameworks with server rendering. The intent asks for no new dependency without a case for one.
- **CSS's `light-dark()` in each token.** A separate dark block keeps the light values untouched and easy to compare with today's.
- **Fading by putting a transition on every element's colors.** It would clash with the transitions already there, and would be slower on a full board. A view transition fades the page as one picture.
- **Saving the choice on the server.** There's one person and one browser, and the inline script can't wait for the API.
- **Updating other open tabs when the choice changes.** The spec doesn't ask for it, and another tab picks the choice up on its next reload.
- **A stylelint rule for colors.** It would be a new dependency. A small test does the same job.
- **Keeping the light-mode comparison in `npm run check`.** The intent rules it out, so CI needn't keep screenshots for each platform.

## Proof

"Today" is Friday, December 18, 2026, as in the existing tests. End-to-end tests start at 10:00 that day, with the computer set to light and nothing saved unless a test says otherwise.

### Frontend unit tests, with Vitest

**`src/lib/mode.test.ts`**

| Test | Expects |
|---|---|
| Nothing saved, computer light; and computer dark | Light; dark |
| Saved dark, computer light; and saved light, computer dark | Dark; light |
| Saved value isn't light or dark | Treated as nothing saved |
| `localStorage` throws | Follows the computer, and clicking still switches |
| Computer light, nothing saved, click | Dark, and dark is saved |
| Then click again | Light, and nothing is saved |
| Computer dark, nothing saved, click | Light, and light is saved |
| Nothing saved, the computer changes to dark | Switches to dark at once |
| Saved dark, the computer changes to dark and back to light | Stays dark |
| A switch with motion allowed | Goes through `startViewTransition` |
| A switch when the computer asks for less motion, or the browser has no view transitions | Switches without it |

**`src/components/mode-toggle.test.tsx`**, rendering the whole app with `renderApp`

| Test | Expects |
|---|---|
| The menu | A button named "Dark mode" between the sections and Add deal |
| Light mode | Not pressed. Dark mode: pressed |
| Space or Enter on it | Switches mode |
| Hover or focus on it | A tooltip that says "Dark mode" |

**`src/styles/tokens.test.ts`**, which reads `tokens.css` itself

| Test | Expects |
|---|---|
| Text on its background, in each mode: main and secondary text on the page and panels, each stage's ink on its color, Late on pale Raspberry, the inverse ink on its fill, text on the problem message | At least 4.5 to 1. White on Cerulean at least 4.0, the spec's one exception |
| Won and Lost in dark mode | Won's color differs from Sea Mist, and from every other stage's color |
| Every CSS, TS and TSX file in `src/` except `tokens.css` | No hex color, `rgb()`, `hsl()`, or `white` or `black` as a color value |

The existing unit tests all pass unchanged.

### End-to-end tests, with Playwright in Chrome

**`e2e/mode.spec.ts`**. A test checks the mode by the page's background color and the toggle's pressed state, which is what the person sees.

| Test | Expects |
|---|---|
| Click the toggle, then reload | Dark straight away, and still dark after the reload. The toggle is pressed |
| Tab to the toggle and press Space | Switches mode |
| Every section, and the Add deal dialog, a date picker and a chart tooltip, in dark mode | The page is `#04232E`, panels and dialogs are black, and popovers are `#0B2D39`, a little lighter than the dialog they open over, so their edge shows |
| Computer set to dark, nothing saved | Opens dark, with the toggle pressed |
| Computer changes from light to dark, then back, while the app is open | Follows each change without a reload |
| Computer light: click to dark, click back to light, then set the computer to dark | Goes dark with the computer, because the choice was forgotten. Still dark after a reload |
| Computer light, choose dark, then set the computer to dark and back to light | Stays dark |
| **No flash**, with `main.tsx` blocked: dark chosen by the toggle on the previous visit | Already dark: the attribute is set and the page is `#04232E` |
| **No flash**, with `main.tsx` blocked: computer set to dark, nothing saved | Already dark, the same way |
| **No flash**, with `main.tsx` blocked: computer light, nothing saved | Light |

The existing end-to-end tests all pass unchanged.

### The one-off screens run

Run with `npx playwright test --config e2e/screens/playwright.config.ts`. It isn't part of `npm run check`.

- **Light mode is unchanged:** every screen listed in Phase 1, compared pixel for pixel with the baselines taken before any change, with the toggle hidden.
- **The saved pictures:** the dashboard and the pipeline in both modes, written to this folder.

### Checked by eye

In dark mode, on every screen:

- The menu pill, the toggle's moon and sun, and its tooltip.
- The stream, including labels that sit above short blocks and the pale bands. The won charts and their tooltips.
- The board's headings and add buttons, a card being dragged, and the drop marker.
- Tables with their sticky headings, record pages, the timeline and its log form.
- Every dialog, picker and date picker, the toast, the problem and empty messages, and the focus outline.
- The fade, by the toggle and by changing the computer's setting, and that it's gone when the computer asks for less motion.

### The intent's success criteria

| Criterion | Shown by |
|---|---|
| 1. `npm run check` passes | Phase 6 |
| 2. The toggle works and is remembered, follows the computer, and forgets a choice that matches | `mode.spec.ts` |
| 3. No flash on opening, saved dark and computer dark | The two no-flash tests in `mode.spec.ts` |
| 4. Dashboard and pipeline screenshots in both modes | The screens run, saved in this folder |
| 5. Light mode is pixel for pixel unchanged, apart from the toggle | The screens run, reported in Phase 6 |
