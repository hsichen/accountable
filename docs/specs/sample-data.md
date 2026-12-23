# Spec: sample data

Part of the spec. `docs/spec.md` has the summary of the whole product and the index of area files.

Accountable comes with realistic sample data, so every screen looks alive the first time it starts. Its made-up user sells commercial lighting, such as "Warehouse LED upgrade" for Vantry Logistics. The names and amounts in `docs/mockups/shared.js` are the starting point.

- About 20 organizations across at least eight industries, and about 45 contacts, with every status well represented.
- 30 open deals across the four open stages, four of them late, the rest due over the next six months. A few have their own probability.
- About 36 won deals, with some in each of the last 12 months, and about 18 lost, from every open stage.
- About 80 activities, with three overdue follow-ups and at least five upcoming, plus stage changes that match each deal's stage.
- Every company, person, phone number and email address is made up, and emails use `example.com`.

Dates are set relative to the day the data is loaded, and nothing that has already happened is dated in the future, even when it's loaded on the first of a month. The same day always gives the same data. As weeks pass more sample deals become late, and `npm run seed` freshens them.
