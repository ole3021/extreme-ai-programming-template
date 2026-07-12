# ADR-0006: Function deployment grouping and artifact isolation

**Status:** Accepted

## Context

A disposable pressure workspace exercised two platform-hosted runtime apps and
one bounded context. One app delivered two handler modes through a shared
artifact and shared release, rollback, scaling, permission, and retirement
policy. The other handler had an independently controlled deployment lifecycle
and therefore used another app boundary. Both artifacts compiled the same
context public surface.

Each app-native gate copied only its own source and the declared context into a
fresh stage, built the final candidate, removed staged source, and invoked the
artifact in fresh runtime processes. A deliberately forbidden cross-app import
passed the stack-neutral structure check but failed this isolated build. A
deliberately over-split handler with a complete document and green native test
passed every generic check even though its deployment description admitted that
all operating controls were shared.

The previous adaptation guide mapped independently deployed functions to apps
but lacked evidence for handler grouping, context reuse across artifacts,
build-closure enforcement, and cold-start verification.

## Decision

- A function, handler, trigger, route, provider resource, or source bundle does
  not automatically define an app. One app is the smallest set of entrypoints
  operated as a unit across artifact delivery, release, rollback, configuration,
  permissions, scaling, failure policy, ownership, and retirement. Settings may
  differ inside the unit; independent control, not value equality, causes a
  split.
- An entrypoint becomes another app when one or more of those lifecycle controls
  is genuinely independent. A common provider, repository, language, or bounded
  context does not merge independent apps.
- Each app owns its provider-facing handlers, bootstrap and composition,
  deployment description, app-specific infrastructure and resources,
  environment translation, packaging, and runtime lifecycle policy.
- Several app artifacts may compile the same context public surface. This does
  not duplicate semantic ownership, create a new context, or require a network
  service. Apps never import sibling apps.
- Every app claiming an independently deployable function artifact registers a
  native clean-artifact gate. The gate stages only the app and its declared
  dependencies, excludes sibling app source, builds the final candidate, runs it
  outside the source workspace in fresh supported runtimes, covers the handlers
  or composition paths relevant to the claim, and cleans up its state and child
  processes.
- A grouped app's native gate covers its declared handlers in the same candidate
  or atomic artifact set. Architecture review still verifies that their
  operating lifecycle is truly shared.
- No root function- or provider-named product area and no new root check-manifest
  fields are introduced.

## Consequences

- The empty template gains no product component, provider manifest, generated
  artifact, or new directory.
- Function boundaries are stable across provider naming differences because
  operational control, not handler syntax, selects the app owner.
- A clean artifact gate can reject accidental cross-app imports that ordinary
  filesystem mapping cannot detect. Native ecosystems remain responsible for
  locked dependency installation and the actual packaging mechanism.
- Generic structure and component checks cannot decide whether lifecycle facts
  are independent. Application documents must state the evidence for grouping
  and splitting, and reviewers must challenge it.
- Cold-process execution proves only the staged build closure and exercised
  paths. It does not certify remote deployment, IAM, secrets, network startup,
  latency, traffic shifting, artifact provenance, provider rollback, or
  warm-instance concurrency.
- Module globals and in-memory caches may be app-local optimizations but never
  authoritative business state. Durable business behavior remains context-owned
  and reaches technical storage through explicit ports and adapters.
- No reusable function generator, deployment schema, technology profile, or
  agent Skill is added. One scenario does not establish stable provider-neutral
  inputs, migrations, or failure policy.

## Rejected alternatives

- One app per handler or trigger: turns provider syntax into ownership and can
  invent boundaries inside one atomic operating lifecycle.
- One app per provider project or source bundle: can hide independently released
  and permissioned runtime units behind a technical container.
- A root `functions/`, `lambdas/`, `serverless/`, or provider-named area:
  categorizes execution technology instead of product ownership.
- Import a sibling app to reuse code: couples independent builds and releases;
  behavior moves to its context, contract, or qualified technical package owner.
- Turn a shared context into a service only because several artifacts need its
  behavior: adds a network and operating boundary without a semantic trigger.
- Build inside the full monorepo and test source entrypoints only: allows
  undeclared workspace and cross-app dependencies to hide outside the final
  artifact boundary.
- Add generic deployment-manifest fields to `checks.json`: a root schema cannot
  express provider lifecycle semantics or prove that grouping evidence is true.
