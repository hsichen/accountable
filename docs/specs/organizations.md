# Spec: organizations

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. What all records, tables, forms and deletes share is in `common.md`.

## The record

A company we do business with. It has many contacts and many deals.

| Field | Required | Notes |
|---|---|---|
| Name | Yes | |
| Website | No | Typed with or without `https://`. Only web addresses are accepted, and it opens in a new tab |
| Industry | No | Free text, suggesting industries already used |
| Notes | No | |

## The table

| Table | Columns | First sorted by |
|---|---|---|
| Organizations | Name, industry, website, contacts, open deals, open value | Name |

## The record page

- **Organization:** its details, who added it and who last changed it, its contacts and deals, with buttons to add a contact or a deal that's already linked to it. It has no timeline of its own.

## Deleting

| Record | Message |
|---|---|
| Organization | "Delete Vantry Logistics? Its 3 contacts and 2 deals will be kept, with no organization." |

Deleting an organization doesn't change past revenue, because its deals are kept.
