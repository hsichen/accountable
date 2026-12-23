# Spec: across the app

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. This file holds what every record and every screen shares.

## Records and rules

"Required" fields must be filled in before saving. Spaces at either end of a text field are removed. Names and other single-line fields hold up to 200 characters. Notes and descriptions hold up to 5,000. Two records can have the same name.

Each record's fields and rules are in its area file: `organizations.md`, `contacts.md`, `deals.md` and `activities.md`.

## Screens

| Screen | Address |
|---|---|
| Dashboard, the landing page | `/` |
| Organizations, and one organization | `/organizations`, `/organizations/12` |
| Contacts, and one contact | `/contacts`, `/contacts/12` |
| Deals, and one deal | `/deals`, `/deals/12` |
| Pipeline | `/pipeline` |

Every screen has a menu with the five sections in that order, the current one marked, a dark mode toggle and an **Add deal** button. The browser's Back button works everywhere.

The dashboard is in `dashboard.md`, the pipeline in `pipeline.md`, and each table and record page in its record's area file.

### Tables

Organizations, Contacts and Deals work the same way:

- **Search** filters as you type and matches any text in the table's columns, ignoring capitals.
- **Sorting:** click a heading to sort and click again to reverse. An arrow shows the direction. Empty values come last either way.
- **Add** opens a form over the table. **Edit** and **Delete** are on each row, and the name opens the record.
- **Coming back** to a table, by the menu or the Back button, finds its search, sort and filter as they were. A table remembers them until the browser tab is closed.
- All rows are on one scrolling page, with the headings always in view.

Each table's columns and first sort are in its record's area file.

### Forms

- Forms open in a dialog over the current screen, with the first field ready to type in. Enter saves, except in notes and descriptions, and Escape closes.
- A problem is explained beside its field, in plain words: "Enter a name", "The value can't be negative".
- Closing a form that has unsaved changes asks first.
- After saving, the new or changed record shows at once.
- The organization and contact pickers can add a new record from the name you type, and its other details can be filled in later, so a deal for a new company takes one form, not three. The new records are saved together with the deal, in one step, so canceling the form leaves nothing behind.

### Deleting

Deleting always asks first and says what will happen. The button names the record, such as "Delete organization", and Cancel is selected to begin with.

Each record's message is in its area file. Parts that don't apply are left out, and "1 deal" isn't "1 deals".

### When something is missing or goes wrong

- **Nothing there yet:** the screen says what goes here and has the button to add it.
- **No matches:** "No contacts match 'smith'", with a button to clear the search and filter.
- **The app has stopped:** "Accountable isn't responding. Check that it's still running, then try again", with a button to try again. Nothing typed in a form is lost.
- **A record that no longer exists:** the page says so and links back to its table.
