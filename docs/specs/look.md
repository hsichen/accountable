# Spec: look

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

The brand skill comes first, then this file. Accountable has a light mode and a dark mode. It follows the device's own light or dark setting until someone picks Light or Dark in the user menu, and uses light mode when the device has no setting.

## Color

| Use | Light mode | Dark mode |
|---|---|---|
| New | Sea Green `#06D6A0`, Midnight text | The same |
| Qualified | Marigold `#FFC145`, Midnight text | The same |
| Proposal | Coral `#F78C6B`, Midnight text | The same |
| Negotiation | Cerulean `#118AB2`, white text | The same |
| Won, and all figures about won deals | Midnight `#073B4C`, white text | Sky `#94CADC`, Midnight text. See "The theme and dark mode" |
| Lost | Sea Mist `#CDD8DB`, Midnight text | The same |
| Late and overdue | Dark Raspberry `#C22950` on pale Raspberry `#FDE7EC` | The same |
| Page, panels and cards | `#F0F4F5`, white | `#04232E`, black |
| Main and secondary text | Midnight `#073B4C`, `#4C6B77` | Sea Mist `#CDD8DB`, `#8FA6AE` |
| Chart lines | `#E1E9EB` | `#17343E` |
| Main button | Sea Green, Midnight text | The same |
| Current section in the menu | Midnight `#073B4C`, white text | Sea Mist `#CDD8DB`, Midnight text |

- **Bright color means a stage.** The one exception is the main button. A stage has the same color on every screen within a mode.
- **Raspberry means late, and nothing else.** The brand also offers it as the fifth color in a set, which is why Won is Midnight and Lost is Sea Mist.
- **A stage is always named in words too.** Marigold and Coral look close side by side, and Sea Green and Marigold are faint on white, so color is never the only clue. Touching blocks of color have a gap of at least 2 px.
- **Small text stays readable.** "Late" is dark Raspberry on pale Raspberry, a contrast of 4.8 to 1, because white on Raspberry is only 3.6. The brand's white on Cerulean is 4.0, under the usual 4.5 for small text, so it's kept but always semibold and at least 14 px.
- Fills are flat, with no gradients. Panels have no outline.

## The theme and dark mode

- **The theme is chosen in the user menu**, under your initials: Light, Dark or System, with the one in use ticked. Screen readers announce the three as a group called "Theme", with the ticked one selected. `common.md` describes the menu. There's no separate dark mode button.
- **The current section's pill** in the menu is Sea Mist with Midnight text, because Midnight almost disappears on the dark page. In each mode the pill is the mode's ink color.
- **The same fill as the pill** is used for toasts, chart tooltips, checked boxes, the selected day in a date picker and the selected activity type: Midnight with white text in light mode, Sea Mist with Midnight text in dark mode. The initials button, the marked result in search and the ticked theme in the user menu use it too.
- **System is where everyone starts.** It follows the device's light or dark setting. If the device changes setting while Accountable is open, it switches at once. If the browser doesn't report a setting, it uses light mode.
- **Light or Dark is remembered** in that browser, so a reload or the next visit opens in that mode, whatever the device is set to. It isn't kept with the person's account, so another browser starts at System. Picking System forgets the choice, and Accountable follows the device again.
- **The sign-in screen follows the theme too**, so signing out doesn't change the mode.
- **No flash on opening:** Accountable opens in the right mode, without showing the other one first.
- **Switching fades briefly,** whether from the menu or because the device changed setting. The fade is off for people who ask their device for less motion.
- **Everything follows the mode:** every screen and section, the sign-in screen, the menu, the user menu, search results, charts and their tooltips, dialogs, pickers and messages.
- **Surfaces and ink** are the brand's dark ones: a `#04232E` page, black panels and cards, and Sea Mist text.
- **Won has its own color in dark mode**, Sky `#94CADC` with Midnight text, because Midnight almost disappears on the dark page and panels. It's used wherever Won's color is, including its column heading, its stream block and the won charts. It stands out on the dark page and panels, and its blue sets it apart from Lost's grey Sea Mist. Sky is Cerulean lightened, so it reads as related to Negotiation, the stage before it. Chosen on December 22, 2026, over white, which looked too much like Sea Mist.
- **Text meets the same contrast rules as light mode**: at least 4.5 to 1 for small text, with the same exception for white on Cerulean.
- **Colors are tokens**, each defined once with a value for each mode. Nothing else in the code names a color, so a new screen gets both modes for free.

## Type and numbers

- Instrument Sans for headings and text. JetBrains Mono for amounts, counts and percentages. The brand's accent font, Instrument Serif, isn't used.
- Amounts are written in full (`$1,270,200`), except in charts, which can shorten them (`$71K`, `$1.27M`).
- Dates are written "Dec 18". The year is added, as in "Dec 18, 2025", only when the date is more than six months before or after today.
- Labels are in sentence case, short and in plain business English.

## Screen size and access

- Designed for laptop and desktop windows from 1280 to 1920 px wide. There's no layout for phones.
- Everything works by keyboard, with a clear focus outline. Animation is limited to showing what just changed, and is off for people who ask their device for less motion.

## The chosen mockup

The look is Flow, `docs/mockups/1-flow.html`, chosen on December 20, 2026, from three mockups. The other two were Year, built around a timeline of won and expected revenue, and Mosaic, built around open deals as tiles sized by value.

**Why Flow:**

- It's the least like a standard CRM, and looking generic is one of the two ways Accountable could fail.
- Its main picture is the sales funnel, which shows where deals move on, wait and drop out in a single view.
- Its board is easy to read: the color is in the column headings, and the cards stay plain.

**What it costs:** the stream has to be drawn with our own code, because the chart library's version doesn't look like this. The other charts use the library.

The app should match `1-flow-dashboard.png` and `1-flow-pipeline.png`. Copy the look and not the code, which is throwaway. Where the mockup and this spec differ, the spec is right. The mockups are in light mode. Dark mode is the same layout in the colors from "The theme and dark mode".

**Every screen**

- The menu runs across the top: the name Accountable, the five sections with the current one in a Midnight pill (Sea Mist in dark mode), and the search box, Add deal and the initials button on the right. The mockup shows a dark mode toggle where the initials button now is, from before sign-in; the spec is right.
- Panels are white, or black in dark mode, with 24 px corners, cards have 14 px corners, and buttons are pills.

The mockup's dashboard, including how the stream works, is in `dashboard.md`, and its pipeline in `pipeline.md`.
