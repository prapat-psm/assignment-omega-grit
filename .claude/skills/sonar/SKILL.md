---
name: sonar
description: Use before a commit or PR in this repo, or when SonarQube Cloud flags a PR. Runs SonarQube locally in docker with the default rules (Sonar way gate, default profiles), lists issues and hotspots, and fixes them; then checks the PR's real result on SonarQube Cloud.
---

# Sonar skill

The project uses SonarQube Cloud's **defaults**: quality gate "Sonar way", default quality profiles. Locally we run SonarQube Community Build in docker, which has the same gate and the same analyzers for TS/JS/CSS, so code issues match. It has fewer rules for GitHub Actions, YAML and secrets, so always finish with step 5.

## Steps

1. Coverage first (Sonar reads `*/coverage/lcov.info`). API tests need Postgres:
   ```bash
   docker compose up -d --wait postgres     # or any Postgres with booking_test (see .env.example)
   pnpm test:coverage
   ```
   No database: run shared/web only (`pnpm --filter @omega/shared --filter @omega/web test:coverage`) and say coverage is partial.
2. Scan and read the report:
   ```bash
   pnpm sonar            # starts container `omega-sonar` on http://127.0.0.1:9001 if needed (admin / admin), scans, prints report
   pnpm sonar --report   # report of the last scan only
   ```
   Exit 1 = the gate failed or an open issue / hotspot remains. The local server scans the whole tree as one branch, so it shows every issue, not only new code: treat all of them as yours to fix.
3. Fix, in order: vulnerabilities and hotspots ➝ bugs ➝ code smells. For each:
   - Read the rule (`http://127.0.0.1:9001/coding_rules?open=<rule key>`), fix the cause, keep behavior; a behavior change gets a test first (TDD).
   - Never silence with `// NOSONAR`, `sonar.issue.ignore.*` or exclusions to get a green gate. If a finding is a false positive or an accepted risk (e.g. a test-only value), leave the code, explain it in the PR, and ask Prapat to mark it in SonarQube Cloud.
   - Coverage gaps: new code needs ≥ 80% coverage on new code (gate). Files vitest does not measure must be listed in `sonar.coverage.exclusions` (`sonar-project.properties`), and only for a real reason (e2e-covered pages, entry points).
4. Rescan until `pnpm sonar` exits 0, then `pnpm verify`. Commit fixes by layer (skill `commit`).
5. After push, read the real result on SonarQube Cloud (public project, no token needed):
   ```bash
   P=prapat-psm_assignment-omega-grit; PR=<number>
   curl -s "https://sonarcloud.io/api/qualitygates/project_status?projectKey=$P&pullRequest=$PR"
   curl -s "https://sonarcloud.io/api/issues/search?componentKeys=$P&pullRequest=$PR&issueStatuses=OPEN,CONFIRMED&ps=100"
   curl -s "https://sonarcloud.io/api/hotspots/search?project=$P&pullRequest=$PR&status=TO_REVIEW"
   ```
   Fix what the Cloud finds that the local scan missed (mostly `githubactions:*`, `yaml:*`, `secrets:*`), push, and check again. Write the gate result in the PR's ผลเทส section.
6. Done for the day: `node scripts/sonar-local.mjs --stop` removes the container (about 2 GB RAM while running).

## Do not

- Change the quality gate or profiles: Prapat chose the defaults.
- Put a real token in the repo. The CI job reads the `SONAR_TOKEN` secret; the local server uses a throwaway admin/admin that never leaves 127.0.0.1.
- Run `pnpm sonar` while another Sonar container holds port 9001; reuse `omega-sonar`.
