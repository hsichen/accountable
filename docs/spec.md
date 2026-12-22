# Spec: Accountable

This describes Accountable as it stands today: the problem it solves, what it does and how it's designed. `docs/TECH_STACK.md` sets the technology.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer, like a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections: a dashboard of how sales are going, organizations, contacts, deals, and a pipeline board. "Screens" describes each one.

### Who uses it

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later. This is a made-up user, since Accountable is built as part of a course, and the data is made up too.
- They have about 30 open deals at a time, and at most a few hundred organizations, contacts and deals in all. Every screen feels instant at that size.
- No other systems are involved.

### What matters most

Accountable could fail in two ways while still working: by looking generic and by feeling clunky. When there's a trade-off, avoiding those comes first.

- **Not generic:** it's recognizably Accountable, with its own fonts, colors and character. It doesn't look like an admin template or a component library's defaults.
- **Not clunky:** everyday actions, such as adding a deal, moving a card, logging a call or marking a follow-up done, take few steps, happen where the salesperson already is, and show their result at once.

## Records and rules

"Required" fields must be filled in before saving. Spaces at either end of a text field are removed. Names and other single-line fields hold up to 200 characters. Notes and descriptions hold up to 5,000. Two records can have the same name.

### Organization

A company we do business with. It has many contacts and many deals.

| Field | Required | Notes |
|---|---|---|
| Name | Yes | |
| Website | No | Typed with or without `https://`. Only web addresses are accepted, and it opens in a new tab |
| Industry | No | Free text, suggesting industries already used |
| Notes | No | |

### Contact

A person we deal with. A lead is a contact with the Lead status, so there's no separate list of leads.

| Field | Required | Notes |
|---|---|---|
| Name | Yes | |
| Status | Yes | Lead, Qualified or Customer. Starts as Lead |
| Organization | No | Picked by typing part of its name, or added there and then |
| Job title, email, phone | No | Email must look like an email address. Phone is free text |

### Deal

A potential sale.

| Field | Required | Notes |
|---|---|---|
| Name | Yes | |
| Stage | Yes | New, Qualified, Proposal, Negotiation, Won or Lost. Starts as New, or as the column it's added in. A deal can be added straight into Won or Lost, to record past business |
| Value | Yes | Whole US dollars, with no cents, from zero to $1,000,000,000 |
| Close date | Yes | Expected while the deal is open, actual once it's closed. A closed deal's close date can't be in the future |
| Probability | Filled in | 0 to 100%. Can be changed while the deal is open, and a change is kept until the stage changes |
| Organization | No | Same picker as for a contact |
| Main contact | No | The organization's own contacts are listed first. Picking a contact fills in the organization if it's empty |

The usual probabilities are New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%.

The app also records when a deal was created, the furthest open stage it has reached, and its place in its column.

### Activity

A note, call or email: something that happened with a contact or a deal. With a follow-up date it's also a follow-up, something that needs to happen, and it shows on the dashboard as a task until it's marked done.

| Field | Required | Notes |
|---|---|---|
| Type | Yes | Note, call or email |
| About | Yes | One contact or one deal, set by the page it's logged from |
| Description | Yes | |
| When it happened | Yes | Date and time. Starts as now, and can't be in the future. Something still to be done is a follow-up |
| Follow-up date | No | Any date |
| Next step | No | What to do next. Shown only with a follow-up date. If it's empty, the dashboard shows the description |
| Done | No | Applies only to a follow-up |

Removing the follow-up date also removes the next step and the done mark.

### When a deal changes stage

The same rules apply whether the deal is dragged on the board or edited in a form.

| Change | Probability | Close date |
|---|---|---|
| Between open stages | Becomes the new stage's usual one | Doesn't change |
| To Won or Lost, including from one to the other | 100% or 0%, and can't be changed | Becomes today. Can be edited later |
| From Won or Lost back to an open stage | Becomes the new stage's usual one | The app asks for a new one, today or later |

- In a form, picking a stage fills in the new probability and close date straight away, so both can be changed before saving.
- On the board, dropping a closed deal on an open stage opens a small dialog asking for the date. Canceling it puts the card back.
- Each change adds an entry to the deal's timeline, such as "Moved from Proposal to Negotiation". Moving a card within its column doesn't, and neither does adding a deal.

### Figures

These definitions apply everywhere a figure appears. "Today" is the date on the computer.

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

**The funnel** covers deals created in the last 12 months. It has five steps: New, Qualified, Proposal, Negotiation and Won. Each step shows the total value and the number of deals that got that far, so it shows where deals drop out:

- A Won deal counts in all five.
- A deal counts as won only while it is won, so a deal dropped on Won by mistake doesn't stay in the funnel as won. After it's reopened, it counts up to the furthest open stage it reached.
- An open deal counts up to the furthest stage it has reached, even if it has since moved back.
- A Lost deal counts up to the stage it was lost from.
- Skipped stages count as reached.
- A deal added straight into Lost counts in New only.

To do this, each deal keeps its furthest open stage. It starts as the stage the deal is added in, or New if that's Won or Lost. It moves up when the deal reaches a further open stage. When a deal is lost, it becomes the stage the deal was lost from, or stays as it is if the deal was Won.

## Screens

| Screen | Address |
|---|---|
| Dashboard, the landing page | `/` |
| Organizations, and one organization | `/organizations`, `/organizations/12` |
| Contacts, and one contact | `/contacts`, `/contacts/12` |
| Deals, and one deal | `/deals`, `/deals/12` |
| Pipeline | `/pipeline` |

Every screen has a menu with the five sections in that order, the current one marked, a dark mode toggle and an **Add deal** button. The browser's Back button works everywhere.

### Dashboard

How sales are going, at a glance. It should be visually stunning.

- **Open pipeline and expected revenue**, as exact amounts.
- **Revenue won each month**, as a line chart, and **deals won each month**, as a bar chart, for the last 12 months, including this one.
- **The sales funnel, as a stream.** This is also the picture of the pipeline, as it shows what's still open at each stage.
- **Follow-ups:** overdue first, oldest at the top, then upcoming, soonest first. Each shows its next step, who or what it's about, and its date: "4 days late", "Today" or "Jan 5". The first seven show, and "Show all 12" opens the rest in place.
- **Recent activity:** the seven latest activities and stage changes, newest first, each with what it's about and when.

Ticking a follow-up marks it done at once. It stays, crossed out, until you leave the page, so a mistake can be unticked. Follow-ups, activities and deals on the dashboard all open the record they're about. Charts show exact figures when you point at them.

### Tables

Organizations, Contacts and Deals work the same way:

- **Search** filters as you type and matches any text in the table's columns, ignoring capitals.
- **Sorting:** click a heading to sort and click again to reverse. An arrow shows the direction. Empty values come last either way.
- **Add** opens a form over the table. **Edit** and **Delete** are on each row, and the name opens the record.
- **Coming back** to a table, by the menu or the Back button, finds its search, sort and filter as they were. A table remembers them until the browser tab is closed.
- All rows are on one scrolling page, with the headings always in view.

| Table | Columns | First sorted by |
|---|---|---|
| Organizations | Name, industry, website, contacts, open deals, open value | Name |
| Contacts | Name, status, job title, organization, email, phone | Name |
| Deals | Name, organization, main contact, stage, value, probability, close date | Stage in pipeline order, then close date |

Contacts also has a filter: All, Leads, Qualified and Customers, each with its number. Late deals show how late they are beside their close date.

### Record pages

- **Organization:** its details, contacts and deals, with buttons to add a contact or a deal that's already linked to it. It has no timeline of its own.
- **Contact:** their details, organization, deals and timeline. The timeline also shows the activities and stage changes of the deals where they're the main contact, each labeled with the deal. Those still belong to the deal, so deleting the contact doesn't delete them.
- **Deal:** its details, organization, main contact, when it was created, and its timeline. The stage can be changed right on the page.

**The timeline** is newest first and mixes activities and stage changes. The form for logging an activity is always open at the top, so logging a call means typing a description and saving. Activities can be edited, deleted and ticked done where they are. Stage changes can't be edited or deleted, because they're a record of what the app did. They go only when the deal is deleted.

### Pipeline

- Six columns, one per stage. Won and Lost hold only the recently closed deals and say "Last 90 days". Older closed deals are in the Deals table.
- The top of the board shows the open pipeline and expected revenue. Each open column shows its number of deals, total value and expected revenue. Won and Lost show their number and total.
- A card shows the deal's name, organization, value and close date, and its probability while it's open. A late deal says how many days late it is. Clicking a card opens the deal.
- A card can be dragged to any place in any column, by mouse or keyboard, and stays where it's dropped. A marker shows where it will land.
- Each column has a button to add a deal at that stage. A deal that's added, or moved by editing it, goes to the top of its column.
- Figures change as soon as a card lands. If the change can't be saved, the card goes back and a message says so.

### Forms

- Forms open in a dialog over the current screen, with the first field ready to type in. Enter saves, except in notes and descriptions, and Escape closes.
- A problem is explained beside its field, in plain words: "Enter a name", "The value can't be negative".
- Closing a form that has unsaved changes asks first.
- After saving, the new or changed record shows at once.
- The organization and contact pickers can add a new record from the name you type, and its other details can be filled in later, so a deal for a new company takes one form, not three. The new records are saved together with the deal, in one step, so canceling the form leaves nothing behind.

### Deleting

Deleting always asks first and says what will happen. The button names the record, such as "Delete organization", and Cancel is selected to begin with.

| Record | Message |
|---|---|
| Organization | "Delete Vantry Logistics? Its 3 contacts and 2 deals will be kept, with no organization." |
| Contact | "Delete Joel Friedman? Their 4 activities will be deleted. Their 2 deals will be kept, with no main contact." |
| Deal | "Delete Lighting controls? Its 6 activities will be deleted." |
| Activity | "Delete this call?" |

Parts that don't apply are left out, and "1 deal" isn't "1 deals". A contact's message counts only the activities logged on the contact. A deal's message doesn't count its stage changes. Deleting an organization doesn't change past revenue, because its deals are kept.

### When something is missing or goes wrong

- **Nothing there yet:** the screen says what goes here and has the button to add it.
- **No matches:** "No contacts match 'smith'", with a button to clear the search and filter.
- **The app has stopped:** "Accountable isn't responding. Check that it's still running, then try again", with a button to try again. Nothing typed in a form is lost.
- **A record that no longer exists:** the page says so and links back to its table.

## Look

The brand skill comes first, then this section. Accountable has a light mode and a dark mode. It follows the computer's own light or dark setting until the salesperson picks a mode, and uses light mode when the computer has no setting.

### Color

| Use | Light mode | Dark mode |
|---|---|---|
| New | Sea Green `#06D6A0`, Midnight text | The same |
| Qualified | Marigold `#FFC145`, Midnight text | The same |
| Proposal | Coral `#F78C6B`, Midnight text | The same |
| Negotiation | Cerulean `#118AB2`, white text | The same |
| Won, and all figures about won deals | Midnight `#073B4C`, white text | Sky `#94CADC`, Midnight text. See "Dark mode" |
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

### Dark mode

- **The toggle** is a round icon button in the menu bar, just left of Add deal. It shows a moon while dark mode is on and a sun while light mode is on. Screen readers and its tooltip call it "Dark mode" in both modes, and screen readers announce it as a toggle that's on while dark mode is on. It works by keyboard like every other button.
- **The current section's pill** in the menu is Sea Mist with Midnight text, because Midnight almost disappears on the dark page. In each mode the pill is the mode's ink color.
- **The same fill as the pill** is used for toasts, chart tooltips, checked boxes, the selected day in a date picker and the selected activity type: Midnight with white text in light mode, Sea Mist with Midnight text in dark mode.
- **It starts from the computer's setting.** With no choice saved, Accountable uses the computer's light or dark setting, and the toggle shows which mode is on. If the computer changes setting while Accountable is open, it switches at once. If the browser doesn't report a setting, it uses light mode.
- **A choice is remembered** only when it differs from the computer's setting, so a reload or the next visit opens in that mode, whatever the computer is set to. Clicking the toggle back to match the computer forgets the choice, and Accountable follows the computer again.
- **No flash on opening:** Accountable opens in the right mode, without showing the other one first.
- **Switching fades briefly,** whether by the toggle or because the computer changed setting. The fade is off for people who ask their computer for less motion.
- **Everything follows the mode:** every screen and section, the menu, charts and their tooltips, dialogs, pickers and messages.
- **Surfaces and ink** are the brand's dark ones: a `#04232E` page, black panels and cards, and Sea Mist text.
- **Won has its own color in dark mode**, Sky `#94CADC` with Midnight text, because Midnight almost disappears on the dark page and panels. It's used wherever Won's color is, including its column heading, its stream block and the won charts. It stands out on the dark page and panels, and its blue sets it apart from Lost's grey Sea Mist. Sky is Cerulean lightened, so it reads as related to Negotiation, the stage before it. Chosen on December 22, 2026, over white, which looked too much like Sea Mist.
- **Text meets the same contrast rules as light mode**: at least 4.5 to 1 for small text, with the same exception for white on Cerulean.
- **Colors are tokens**, each defined once with a value for each mode. Nothing else in the code names a color, so a new screen gets both modes for free.

### Type and numbers

- Instrument Sans for headings and text. JetBrains Mono for amounts, counts and percentages. The brand's accent font, Instrument Serif, isn't used.
- Amounts are written in full (`$1,270,200`), except in charts, which can shorten them (`$71K`, `$1.27M`).
- Dates are written "Dec 18". The year is added, as in "Dec 18, 2025", only when the date is more than six months before or after today.
- Labels are in sentence case, short and in plain business English.

### Screen size and access

- Designed for laptop and desktop windows from 1280 to 1920 px wide. There's no layout for phones.
- Everything works by keyboard, with a clear focus outline. Animation is limited to showing what just changed, and is off for people who ask their computer for less motion.

### The chosen mockup

The look is Flow, `docs/mockups/1-flow.html`, chosen on December 20, 2026, from three mockups. The other two were Year, built around a timeline of won and expected revenue, and Mosaic, built around open deals as tiles sized by value.

**Why Flow:**

- It's the least like a standard CRM, and looking generic is one of the two ways Accountable could fail.
- Its main picture is the sales funnel, which shows where deals move on, wait and drop out in a single view.
- Its board is easy to read: the color is in the column headings, and the cards stay plain.

**What it costs:** the stream has to be drawn with our own code, because the chart library's version doesn't look like this. The other charts use the library.

The app should match `1-flow-dashboard.png` and `1-flow-pipeline.png`. Copy the look and not the code, which is throwaway. Where the mockup and this spec differ, the spec is right. The mockups are in light mode. Dark mode is the same layout in the colors from "Dark mode".

**Every screen**

- The menu runs across the top: the name Accountable, the five sections with the current one in a Midnight pill (Sea Mist in dark mode), and the dark mode toggle and Add deal on the right.
- Panels are white, or black in dark mode, with 24 px corners, cards have 14 px corners, and buttons are pills.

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

**Pipeline**

- Each column has a solid heading in its stage's color, with the stage's name, number of deals, total, expected revenue and add button. White cards, black in dark mode, sit below it on the page background.
- Won and Lost are slightly narrower than the open stages.
- The headings stay in view while the board scrolls.

## System design

```
Browser                         This computer only
React app  ── /api, JSON ──►  FastAPI  ──►  SQLite file
(frontend/)                    (backend/)    (data/accountable.db)
```

### Libraries

| Job | Library |
|---|---|
| Screens and addresses | React Router |
| Fetching, saving and refreshing data | TanStack Query |
| Tables | TanStack Table |
| Line and bar charts | Recharts |
| Dragging, by mouse and keyboard | dnd-kit |
| Dialogs, pickers and menus | React Aria Components, which come unstyled, so the look is all ours |
| Fonts | Fontsource packages, so they ship with the app and work offline |
| Database | SQLAlchemy Core |
| Checking what the API receives | Pydantic, which comes with FastAPI |

`package-lock.json` and `uv.lock` fix the versions.

### Data

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at |
| `contacts` | id, name, email, phone, job_title, status, organization_id, created_at |
| `deals` | id, name, organization_id, contact_id, stage, value, probability, close_date, furthest_stage, position, created_at |
| `activities` | id, type, contact_id, deal_id, description, happened_at, follow_up_date, next_step, done, created_at |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at |

- An activity has a contact or a deal, never both and never neither. The database enforces this.
- `value` is a whole number of dollars, and `probability` a whole number from 0 to 100.
- `position` is the deal's place in its column. It's kept for every deal, so the order survives a restart.
- Dates and times use the computer's local time.
- The server clears links and deletes activities itself, in one transaction with the delete. SQLite doesn't enforce links unless it's told to, so we don't rely on it for this.

### API

| Request | Does |
|---|---|
| `GET /api/dashboard` | Everything on the dashboard, worked out by the server |
| `GET`, `POST /api/organizations` | Lists all, with the counts the table and delete message need. Adds one |
| `GET`, `PATCH`, `DELETE /api/organizations/{id}` | One, with its contacts and deals. Changes it. Deletes it |
| The same for `/api/contacts` and `/api/deals` | One contact or deal comes with its links and its timeline |
| `POST /api/deals/{id}/move` | Moves a deal to a stage, before a given deal or at the end. Takes the new close date when reopening |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Logs, changes or deletes an activity, including marking it done |

- **The server applies every rule** in "Records and rules", so the board, the forms and any later client behave the same. Reopening a deal without a new close date is refused.
- Lists return every record. Searching, sorting and filtering happen in the browser, which is instant at a few hundred records.
- The board works out its own figures from the deals it has, so they change as a card lands. It then refreshes from the server.
- A refused request returns a message for each field, which the form shows. A missing record returns 404.

### Running it

- It works the same on Mac, Linux and Windows.
- **Setup, once:** install Node.js and uv, then run the two install commands in `docs/STATUS.md`. This needs the internet. Using Accountable doesn't.
- **`npm run dev`** starts everything and prints the address to open, `http://localhost:5280`. If that address is taken, it says so and stops.
- Every change is kept: it's still there after a browser refresh and after a restart.
- **`npm run seed`** erases every change without asking and puts the sample data back. It works while the app is running, and `docs/STATUS.md` warns what it does.
- The database is created and filled the first time the app starts. After that it's never refilled by itself, even if every record is deleted.
- The app accepts connections only from this computer, because there's no sign-in.
- Tests use their own database file, set by an environment variable.

## Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts. Its made-up user sells commercial lighting, such as "Warehouse LED upgrade" for Vantry Logistics. The names and amounts in `docs/mockups/shared.js` are the starting point.

- About 20 organizations across at least eight industries, and about 45 contacts, with every status well represented.
- 30 open deals across the four open stages, four of them late, the rest due over the next six months. A few have their own probability.
- About 36 won deals, with some in each of the last 12 months, and about 18 lost, from every open stage.
- About 80 activities, with three overdue follow-ups and at least five upcoming, plus stage changes that match each deal's stage.
- Every company, person, phone number and email address is made up, and emails use `example.com`.

Dates are set relative to the day the data is loaded, and nothing that has already happened is dated in the future, even when it's loaded on the first of a month. The same day always gives the same data. As weeks pass more sample deals become late, and `npm run seed` freshens them.

## Not in Accountable yet

- Sign-in, user accounts, several people sharing the same data, and a record of who did what.
- Using Accountable from anywhere but the computer it runs on.
- A layout for phones.
- AI features, and email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard, a search across all sections, and a separate page for follow-ups.
- Tags or custom fields, and changing the pipeline stages.
- Importing or exporting data, and backups.
- Bulk changes, and undo, apart from unticking a follow-up.

**Next: undo a stage change**, from the board or the deal page. Dragging a card back isn't enough, because the deal's old close date and any probability the user set are lost, and its timeline gains two entries. Undo puts back the stage, probability, close date, furthest stage and place in the column, and removes the timeline entry.
