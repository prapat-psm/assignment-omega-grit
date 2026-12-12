---
name: pr
description: Use when opening or editing a pull request in this repo. Writes a typed title (feature, cosmetic, fix, hotfix, modifier) and an easy Thai description with purpose, how it works and real test results.
---

# PR skill

Full rules: `docs/conventions/pull-requests.md`. Template: `.github/pull_request_template.md`.

## Steps

1. Check commits follow the commit skill (`git log --oneline origin/develop..HEAD`). If a commit mixes layers, fix it first.
2. Run and keep the real output:
   ```bash
   pnpm lint && pnpm typecheck && pnpm test:coverage
   pnpm e2e   # only if the PR touches web flow or api contract
   ```
   Never write a test result you did not run. If something was skipped, say so.
3. Title: `<type>: <Thai or English summary ≤ 60 chars>`; type is one of `feature`, `cosmetic`, `fix`, `hotfix`, `modifier` (`chore`/`docs`/`ci` for non-product work). Pick by the most important change; if two types are equally big, split the PR.
4. Body: fill every section of the template in **easy Thai** (short sentences, explain jargon once):
   - ทำอะไร: what the user/system gets.
   - ทำไม: the problem, link the plan task (`docs/superpowers/plans/...#task-n`).
   - ทำงานยังไง: numbered flow, one line per commit or key file.
   - ผลเทส: tick boxes, functions coverage %, paste short output.
5. Push the branch and open the PR against `develop` (never `main`; only a `release:` PR from `develop` goes to `main`). No AI co-author or "Generated with Claude Code" lines in the body. Remind the user the AI coach will comment; reply or fix every 🔴 before merging with **Rebase and merge**.
