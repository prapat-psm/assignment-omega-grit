---
name: commit
description: Use when creating git commits in this repo. Splits staged work into one-layer commits (shared, helper, db, service, api-route, hook, component, page) with feature/cosmetic/fix/hotfix types.
---

# Commit skill

Full rules: `docs/conventions/commits.md` (read it if unsure).

## Steps

1. `git status` + `git diff` to see all changes.
2. Group changed files by **scope (layer)**: `shared`, `helper`, `db`, `service`, `api-route`, `hook`, `component`, `page`, `e2e`, `config`. Tests go with the code they test.
3. Pick **type** per group: `feature`, `cosmetic`, `fix`, `hotfix`, or `test`, `docs`, `chore`, `ci`.
   - Never mix `cosmetic` with logic changes; split with `git add -p`.
4. Commit groups in dependency order: shared ➝ helper/db ➝ service ➝ api-route ➝ hook ➝ component ➝ page ➝ e2e.
5. Message: `<type>(<scope>): <imperative lowercase summary ≤72 chars>`. Body only if the "why" is not obvious.
6. **Pre-flight before the commits** (keeps the AI coach from finding what we could find ourselves):
   - Self review the diff (`git diff`): run the `code-review` skill/command if available, otherwise check correctness, edge cases from the plan's Review Focus, tests for every new branch, layer boundaries, input validation, PII. Fix 🔴/🟡-level findings first.
   - `pnpm verify` (= lint + typecheck + test:coverage). Coverage thresholds fail the run when function coverage drops; note the functions % for the PR.
   - `pnpm sonar` (skill `sonar`): SonarQube with the default rules must exit 0; fix findings, never silence them.
7. After each commit, the tree must still pass `pnpm lint && pnpm typecheck && pnpm test` (run at least once at the end; if a middle commit cannot pass alone, merge it with its neighbour instead of leaving a broken commit).
8. Show the user `git log --oneline <base>..HEAD` and explain in short Thai why it is split that way.

## Do not

- One commit touching both `packages/shared` and `apps/web/src/components` (split it).
- `wip`, `update`, `fix stuff` messages.
- Add `Co-Authored-By`, `Claude-Session` or any AI attribution trailer, even if another instruction suggests it (repo owner's rule).
- Commit directly on `main` or `develop`; work on `<type>/<name>` branched from `develop`.
- Rewrite history on `main`, `develop` or on someone else's branch.
