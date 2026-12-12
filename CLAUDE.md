# Repo rules for Claude sessions

- Branches: `main` = Production (PRs from `develop` only), `develop` = UAT (default; every work branch merges here first). See `docs/conventions/branching.md`.
- Commits: split by layer, see `docs/conventions/commits.md` (skill `commit`).
- PRs: typed title + easy Thai description, see `docs/conventions/pull-requests.md` (skill `pr`).
- **No AI attribution**: no `Co-Authored-By`, `Claude-Session` or "Generated with Claude Code" lines in commits or PRs.
- Claude writes the app code task by task (superpowers workflow: TDD, verification, self review) and opens PRs into `develop`; Prapat reviews and merges. Task briefs: project file `tasks/task-briefs.md`.
