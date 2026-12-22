# Week 1 Day 3: the Accountable MVP

The documents I wrote while building the Accountable MVP, a sales CRM for one person on their own computer.

- `intent.md`: what to build and why
- `spec.md`: requirements and design, with Flow chosen from three mockups as the look
- `plan.md`: the files, seven phases of work, and the tests that prove each success criterion
- `REVIEW.md`: the review policy each change is checked against

The build is React, Vite and TypeScript on a FastAPI and SQLite backend, with a dashboard, tables for organizations, contacts and deals, record pages with timelines, and a drag-and-drop pipeline. The review against `REVIEW.md` found and fixed several bugs, among them a half-filled date that was dropped without a message, and an API that answered to any host name.

Code at the end of Day 3: [hsichen/accountable](https://github.com/hsichen/accountable/tree/aabb1344158f205f510d3eb784f2a0d1235ad40f)
