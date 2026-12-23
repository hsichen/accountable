# Spec: contacts

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files. What all records, tables, forms and deletes share is in `common.md`.

## The record

A person we deal with. A lead is a contact with the Lead status, so there's no separate list of leads.

| Field | Required | Notes |
|---|---|---|
| Name | Yes | |
| Status | Yes | Lead, Qualified or Customer. Starts as Lead |
| Organization | No | Picked by typing part of its name, or added there and then |
| Job title, email, phone | No | Email must look like an email address. Phone is free text |

## The table

| Table | Columns | First sorted by |
|---|---|---|
| Contacts | Name, status, job title, organization, email, phone | Name |

Contacts also has a filter: All, Leads, Qualified and Customers, each with its number.

## The record page

- **Contact:** their details, who added them and who last changed them, organization, deals and timeline. The timeline also shows the activities and stage changes of the deals where they're the main contact, each labeled with the deal. Those still belong to the deal, so deleting the contact doesn't delete them.

The timeline itself is in `activities.md`.

## Deleting

| Record | Message |
|---|---|
| Contact | "Delete Joel Friedman? Their 4 activities will be deleted. Their 2 deals will be kept, with no main contact." |

A contact's message counts only the activities logged on the contact.
