# Spec: search

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. The search box on each table is a separate thing, in `common.md`.

## The search box

- **It's in the menu bar on every screen**, between the five sections and **Add deal**. It's a pill-shaped field with a magnifier icon and "Search" in it while empty. Screen readers call it "Search organizations, contacts and deals".
- **It matches part of a name,** ignoring capitals: an organization's, a contact's or a deal's name, and nothing else. "vant" finds Vantry Logistics.
- **Results show under the box as you type,** from the first character, in a panel over the page. They're grouped under the headings Organizations, Contacts and Deals, in that order, and a group with no matches is left out.
- **In each group**, names that start with the text come first, then the rest, each in alphabetical order. A group shows its first five, and "Show all 9" opens the rest of that group in place, the way follow-ups do on the dashboard.
- **Each result** shows its name, with the matched part in semibold, and one detail so two results with the same name can be told apart:
  - an organization, its industry;
  - a contact, their organization;
  - a deal, its organization and its stage, named in words with its color beside it.
- **Picking a result** opens its record and clears the box.
- **Keyboard:** the up and down arrows move through the results, Enter opens the one marked, and Escape closes the panel, then clears the box.
- **No matches:** "Nothing matches 'smith'".
- **Clicking away** closes the panel and keeps what was typed, and clicking back in shows the results again.
- It searches in the browser, on the same lists the tables load, as `system.md` says.

## Look

- The field is white in light mode and black in dark mode, on the menu bar, with main text and a secondary-text placeholder, as the colors in `look.md` give them.
- The panel is white, black in dark mode, with 14 px corners and no outline, like a card. The marked result has the same fill as the current section's pill.
