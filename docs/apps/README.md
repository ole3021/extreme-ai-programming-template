# Application documents

Create one document named `<app>.md` for every `apps/<app>/` directory. The
document is a navigation record, not a duplicate specification.
Activate the component with the checklist in
[`apps/README.md`](../../apps/README.md).

Each application document contains only sections that have current content:

- purpose and delivery boundary;
- technology profile or native layout conventions;
- lifecycle entrypoint, module or target map, and owned platform resources;
- the thin native entrypoint and app-owned composition paths when composition
  has been extracted, using the names defined by the current technology
  profile;
- the workspace package identity, public exports, and declared component
  dependencies when the component participates in the Bun workspace;
- consumed context public surfaces;
- consumed technical-package public surfaces, when the optional area exists;
- delivery, presentation, and outbound adapters;
- presentation state, runtime configuration, and external effects;
- for a published business-facing artifact, the product delivery purpose,
  language-native public API, consumed context surfaces, optional serialized
  contracts, artifact identity and publication path, current consumer evidence,
  release authority, versioning and compatibility policy, deprecation and
  retirement policy, and why the surface needs an app instead of direct context
  publication;
- a link to the clean native compatibility gate that creates the exact published
  candidate and exercises documented entrypoints without repository-relative or
  undeclared workspace dependencies, when external artifact delivery is claimed;
- for platform-hosted functions, the deployment unit, owned handlers and
  provider resources, the release/rollback/scaling/permission/retirement facts
  that justify grouping or splitting, the final artifact boundary, and cold-
  and warm-runtime assumptions;
- a link to the clean native artifact gate that builds with sibling app source
  absent and exercises the final candidate from outside its source workspace,
  when independent function deployment is claimed;
- scheduled or restartable trigger modes, operating lifecycle, delivery
  guarantee, and the reason several schedules or steps share or split an app,
  when applicable;
- the applicable checkpoint ownership and compatibility, retry and replay
  policy, overlap/lease/fencing boundary, explicit time model, and technical
  observability for a restartable workload;
- a Checks section linking to `package.json` for the default aggregate gate,
  `checks.json` for explicit gates, and both when explicit gates extend the
  default, plus relevant runtime, platform, or environment assumptions;
- a link to the self-contained native recovery gate and harness covering
  crash/restart, duplicate delivery, checkpoint compatibility, and the declared
  overlap policy when the app claims recoverable execution;
- a Code map linking to current paths.

Record a named provider-record translation in the Code map only when it meets
the current threshold in
[`technology.md`](../technology.md#persistence-mapping-defaults). Do not
document placeholder adapter or mapping directories.

The repository check rejects missing and orphaned application documents.
