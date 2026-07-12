# Agent entrypoint

Before changing repository files:

1. Read [`docs/index.md`](docs/index.md).
2. Read [`docs/architecture.md`](docs/architecture.md).
3. Read [`docs/technology.md`](docs/technology.md) before choosing component
   layout, bootstrap files, or commands.
4. Identify every affected component: app, bounded context, activated
   boundary contract, or activated technical package.
5. Read its document under the corresponding `docs/apps/`, `docs/contexts/`,
   `docs/contracts/`, or `docs/packages/` area when that area exists.
6. Before activating a new app or context, follow the checklist in its
   [`apps/README.md`](apps/README.md) or
   [`contexts/README.md`](contexts/README.md) navigation root.
7. Read the relevant code and colocated tests before editing.
8. Read [`docs/evolution.md`](docs/evolution.md) before creating a new
   component, shared abstraction, contract, profile, or generator.
9. When changing app delivery shape, cross-app reuse, or external distribution,
   also read [`docs/adaptation.md`](docs/adaptation.md).
10. Before adding or removing a repository-root file or directory, read
   [`docs/root-entries.md`](docs/root-entries.md) and update
   `root-entries.json` in the same change.

While working:

- Follow the ownership, dependency, public-surface, and evolution rules in
  [`docs/architecture.md`](docs/architecture.md).
- Update affected component documents and `docs/index.md` with implementation
  paths in the same change.
- For template pressure tests, follow
  [`docs/evolution.md`](docs/evolution.md); never copy the disposable scenario
  instance into this repository.

After changing code, run `bun doctor` at the repository root. It validates the
governance tools and aggregates every applicable component gate; `bun run check`
is a compatibility alias for the same full path. Report all platform skips; a
local run with skips is partial evidence and requires a compatible verification
environment before delivery.

The architecture rules have one source of truth:
[`docs/architecture.md`](docs/architecture.md). Do not duplicate them here.
