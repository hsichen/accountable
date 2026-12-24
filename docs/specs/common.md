# Spec: across the app

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. This file holds what every record and every screen shares.

## Records and rules

"Required" fields must be filled in before saving. Spaces at either end of a text field are removed. Names and other single-line fields hold up to 200 characters. Notes and descriptions hold up to 5,000. Two records can have the same name.

Each record's fields and rules are in its area file: `organizations.md`, `contacts.md`, `deals.md` and `activities.md`.

### Who added it and who changed it

Every organization, contact, deal and activity keeps who added it and when, and who last changed it and when. The person is always the one signed in, never a name sent with the change. How a person's name is worked out is in `sign-in.md`.

- **A record page** shows both under the record's name: "Added by Dana Reyes, Dec 18" and "Last changed by Sam Ortiz, Dec 20". The second line is left out until someone changes it.
- **An activity** shows who added it, in the timeline and on the dashboard.
- **Sample records** show as added by "Sample data".
- **A change** is saving a form, changing a deal's stage, undoing a stage change, moving a deal's card, ticking an activity done or unticking it, and adding a new organization or contact from a picker. A card that shifts because another card was dropped near it isn't changed, and neither is an organization when a contact or deal is linked to it.

### Working together

- Everyone works on the same records and can change or delete any of them.
- Someone else's change shows the next time you open a page or come back to the browser tab. Nothing updates while you watch.
- If two people change the same record, the later save wins. Undoing a stage change is the exception: it's refused if the deal was saved after the move, as `deals.md` says.
- Someone else may delete a record you have open. Saving it then says "This deal was deleted by someone else", or the same for an organization, contact or activity, and the page says the record no longer exists, as below.

## Screens

| Screen | Address |
|---|---|
| Dashboard, the landing page | `/` |
| Organizations, and one organization | `/organizations`, `/organizations/12` |
| Contacts, and one contact | `/contacts`, `/contacts/12` |
| Deals, and one deal | `/deals`, `/deals/12` |
| Pipeline | `/pipeline` |

Signed out, every address shows the sign-in screen in place of its page, as `sign-in.md` says.

Every screen has a menu with the five sections in that order, the current one marked, a search box, an **Add deal** button and a round button with your initials, which opens the user menu. The browser's Back button works everywhere.

The dashboard is in `dashboard.md`, the pipeline in `pipeline.md`, search in `search.md`, and each table and record page in its record's area file.

### The user menu

- **The button** is round and shows your initials, at the right end of the menu bar. Its tooltip and screen readers call it "Your menu". It works by keyboard like every other button.
- **At the top of the menu** are your name and email, which can't be clicked.
- **Theme** has three choices, Light, Dark and System, with the one in use ticked. Picking one switches at once and leaves the menu open, so the change can be seen. `look.md` says how the theme works.
- **Sign out** is last. It signs you out at once, without asking.
- The menu works by keyboard: arrows move, Enter picks, Escape closes.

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
- **The app can't be reached:** "Accountable isn't responding. Check your internet connection, then try again", with a button to try again. Nothing typed in a form is lost.
- **A record that no longer exists:** the page says so and links back to its table.
- **Signed out while working,** for example after being removed in Supabase: the sign-in screen shows, and signing in again opens the same page.
