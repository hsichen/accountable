# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and plan.md:** the change does what `docs/spec.md` and the current change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra.
- **Described by spec.md:** flag any code that does something `docs/spec.md` doesn't describe.
- **Follows STANDARDS.md:** the code is written the way `docs/STANDARDS.md` asks.
- **Tests and checks:** new behavior has tests, and each test waits for what it depends on rather than a guess at how long it takes, so it won't fail at random on CI's slower Linux runner. No test is skipped or deleted, no assertion or rule is loosened, and no coverage limit is lowered unless the person agreed to it. Each line that turns off a lint rule says why. A change to a check itself counts here too: `lefthook.yml`, `.claude/`, `.github/workflows/`, the ESLint or ruff settings, or the coverage limits.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md. A test that fails at random is Important, because it fails CI for every later change. Code that doesn't follow `docs/STANDARDS.md` is a nit, even though AGENTS.md points to it.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
