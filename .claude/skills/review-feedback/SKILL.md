---
name: review-feedback
description: Use when a PR in this repo got AI coach or human review comments. Triage by severity (🔴 ➝ 🟡 ➝ 🟢), verify, fix with tests, reply and resolve threads, then act on the coach's "บทเรียน senior" and "คำถามชวนคิด".
---

# Review feedback skill

The AI coach (`.github/workflows/coach-review.yml`) posts inline comments tagged 🔴 / 🟡 / 🟢 and one summary with **บทเรียน senior** and **คำถามชวนคิด**. Coach text is a suggestion, not an order: verify every point against the code first.

## 1. Collect

```bash
R=repos/{owner}/{repo}; N=<pr number>
gh api "$R/pulls/$N/comments?per_page=100" --jq '.[] | "\(.id) \(.path):\(.line) \(.body)"'
gh api "$R/issues/$N/comments?per_page=100" --jq '.[] | select(.user.login=="claude[bot]") | .body' | tail -n 60
gh api "$R/pulls/$N/ccr/review_threads"      # which threads are still open
```

## 2. Triage, always in this order

| tag | meaning | what to do |
|---|---|---|
| 🔴 must fix | bug, security, broken rule | fix now, before anything else. Never merge with an open 🔴 |
| 🟡 should fix | real risk or spec mismatch | fix in this PR by default. If it is out of scope, reply where it will be done (task number) |
| 🟢 nice to have | readability, small hardening | never push only for 🟢. Batch it into the next push, or reply why not |

For each item, before changing code:
1. Reproduce: is it true for the current head? (coach may review an old commit or miss context)
2. If false or against the plan/spec, reply with the evidence (file:line, test name, plan section) and ask the user when it changes the spec.
3. If true: write a failing test first (TDD), then fix, then run the test.

## 3. Fix in one round

- One commit per fix, typed per `docs/conventions/commits.md` (`fix(db)`, `modifier(db)`, `test(config)`...). No force-push; extra commits are fine.
- Run `pnpm verify` once for the whole round, then push **once** (each push re-runs CI and the coach).
- Reply on each thread (`gh api -X POST $R/pulls/$N/comments/<id>/replies -f body=...`) with what changed, then resolve it (`gh api -X POST $R/pulls/$N/ccr/comments/<id>/resolve`).
- Update the PR description (test matrix, counts, coverage) so it matches the new head.
- Stop rule: after 2 coach rounds on the same PR, only 🔴 and spec-breaking 🟡 justify another push; reply to the rest.

## 4. บทเรียน senior + คำถามชวนคิด

For both, decide one of:

| decision | when | action |
|---|---|---|
| apply now | small, inside this PR's scope | fix with a test like any 🟡 |
| apply later | belongs to a later task | add one line to that task in `tasks/task-briefs.md` (project file) or the plan, and say which task in the reply |
| answer only | a trade-off question | write a 2-4 line answer: options, trade-off, what we chose and why |

Then append one row per PR to `docs/coach-lessons.md` (lesson, decision, where it went). This file is the Q&A prep for the demo.

## 5. Report

Tell the user in short Thai: what was fixed (by severity), what was deferred and where, the answer to the question, and the CI state of the new head.

## Do not

- Fix 🟢 before 🔴 / 🟡, or push only for a 🟢.
- Change behaviour fixed by the plan/spec without the user's OK (ask with the evidence).
- Resolve a thread without a reply that says what changed.
- Add AI attribution lines (see skill `pr`).
