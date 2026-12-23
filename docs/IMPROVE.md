# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, the branch's fix commits (`git log main..HEAD`, which shows nothing once the branch is merged), what CI caught on the branch's runs (`gh run list --branch <branch name>`), and what the person corrected. A correction may be only in the conversation, so if you can't see one, ask. A branch that was never pushed has no runs of its own, and `gh run list --branch` also lists an older branch's runs under the same name, so check each run's date against the branch's first commit.
2. Add this change's findings to the Review section of `docs/STATUS.md`, under the change's name. That section is how a later round tells that a mistake has happened before. The review fixes may have added entries already: check them rather than adding them twice, and check that the entry's opening line, such as whether anything blocked the merge, still fits.
3. For a mistake that has happened twice, by that section, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. A new check that needs a new job in CI, a new kind of test or a new dependency is a bigger change: write a short plan for it and wait for the person's go-ahead.
4. Remove anything out of date. Start with the change's `plan.md` against the code, searching for each function, file and test it names, then the docs the change touched.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
