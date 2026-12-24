# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. After a save, the refreshed data reaches the screen a moment later, not in the same step, so check that a screen showing a change doesn't drop it, or show the old state, in between.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't. List every way in, not only the app's routes: the host names the app answers to, anything a service serves on its own (such as Supabase's Data API, reached with the publishable key every browser gets), and what the deployed app does when a setting is blank or missing. Then check that each way in refuses someone who isn't signed in.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` for the areas it touches, and the current change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra. Each area file the change affects is updated in the same change, and so is `docs/spec.md` if its summary or index no longer fits. Check each function, file and test the plan names against the code, since a name changed in the build is easy to miss.
- **Described by the spec:** flag any code that does something neither `docs/spec.md` nor any area file in `docs/specs/` describes.
- **Follows STANDARDS.md:** the code is written the way `docs/STANDARDS.md` asks.
- **Tests and checks:** new behavior has tests, and each test waits for what it depends on rather than a guess at how long it takes, so it won't fail at random on CI's slower Linux runner. No test is skipped or deleted, no assertion or rule is loosened, and no coverage limit is lowered unless the person agreed to it. Each line that turns off a lint rule says why. A test of a refusal checks why it was refused, such as by the error's message, since a refusal for another reason passes too. A test or guard claims no more than it covers. A change to a check itself counts here too: `lefthook.yml`, `.claude/`, `.github/workflows/`, the ESLint or ruff settings, or the coverage limits.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md. A test that fails at random is Important, because it fails CI for every later change. Code that doesn't follow `docs/STANDARDS.md` is a nit, even though AGENTS.md points to it.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
