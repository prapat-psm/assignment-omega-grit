# Repo rules for Claude sessions

- Branches: `main` = Production (PRs from `develop` only), `develop` = UAT (default; every work branch merges here first). See `docs/conventions/branching.md`.
- Commits: split by layer, see `docs/conventions/commits.md` (skill `commit`).
- PRs: typed title + easy Thai description, see `docs/conventions/pull-requests.md` (skill `pr`).
- **API docs**: every PR that adds or changes an API route, body, status or error also updates `docs/api/omega-concert.postman_collection.json`: one request per case (success + every error) with status tests and a saved example response captured from the running API (seed first). Cases that can't be triggered on demand (DB down, expired hold) get a saved example named `(จำลอง)` built from the real error shape.
- **No AI attribution**: no `Co-Authored-By`, `Claude-Session` or "Generated with Claude Code" lines in commits or PRs.
- Claude writes the app code task by task (superpowers workflow: TDD, verification, self review) and opens PRs into `develop`; Prapat reviews and merges. Task briefs: project file `tasks/task-briefs.md`.
