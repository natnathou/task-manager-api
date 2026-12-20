a---
name: check-backend-coverage
description: Backend-only skill (NestJS, `backend/`). Run the full backend test suite with coverage and verify the 80% minimum required by the assignment. Use before committing or pushing backend changes, or when asked about coverage. Not for the React client.
---

Scope: `backend/` only. Coverage includes unit, integration and e2e tests together and must be at least 80%.

## Steps

1. `cd backend && npm run test:cov`. If any test fails, stop and report the failures first: coverage from a failing run is not meaningful.
2. Report statements, branches, functions and lines percentages, and whether each is at or above 80%.
3. List the files with the lowest coverage and their uncovered lines.
4. If anything is below 80%, do not write tests here. Use the `write-backend-tests` skill to add the missing tests at the right level, then run this check again.

## Rules

- Never lower the threshold, exclude files from coverage, or add `/* istanbul ignore */` to reach the number. Exclusions are acceptable only for code that is not logic (for example `main.ts` bootstrap, module files) and must be stated in the report.
- Never add tests that assert nothing just to raise the figure.
- Report the real numbers from the run, even when they are below the threshold.
