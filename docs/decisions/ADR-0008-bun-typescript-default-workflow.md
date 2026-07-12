# ADR-0008: Bun and TypeScript default workflow

**Status:** Accepted, amended by ADR-0009

**Amended by:**
[ADR-0009: Bun workspace and component activation](ADR-0009-workspace-and-component-activation.md)

## Context

The repository architecture was stack-neutral and required every component to
own a separate `checks.json`. Pressure testing showed that this made the normal
Bun/TypeScript path more verbose than necessary and encouraged premature
directories for use cases, routes, and persistence mapping.

The project has now selected Bun and TypeScript as its default ecosystem. Mobile
apps will normally use Expo, browser apps React with a Node.js-compatible
framework, and services or workers Bun- or Node.js-compatible frameworks. Other
native toolchains remain possible but are exceptions that must declare their
checks and path mapping explicitly.

## Decision

- Every default Bun/TypeScript component owns `package.json#scripts.check` as
  its aggregate correctness gate. Root verification synthesizes one
  `bun run check` component gate when `checks.json` is absent.
- `checks.json` becomes optional. When present, checks other than `check` extend
  the default gate. An explicit check with id `check` replaces the synthesized
  default. A component without a valid default script must provide a complete
  explicit manifest.
- Root list, dry-run, preflight, stable ordering, environment and platform
  checks, direct argv execution, and fail-closed behavior continue to apply to
  the normalized default-plus-extension plan.
- The root records both `package.json` and `checks.json` configuration after
  governance tests and rejects observable configuration-plan changes around
  component execution. ADR-0009 clarifies that referenced implementation
  content is outside this integrity guarantee.
- Component documents link every contributing check configuration source: the
  package manifest, explicit manifest, or both when extension gates retain the
  default.
- Runtime dependency wiring uses the name `boot.ts` when extracted. `main.ts`
  remains the thin platform or process entrypoint; `boot.ts` creates and connects
  adapters, use cases, and delivery entrypoints and returns lifecycle controls.
- Behavior starts as one implementation file with an adjacent test inside its
  applicable role directory. When the fourth peer behavior of the same role
  appears, those peers move into the smallest subgroup inside that role
  directory. Files remain one behavior each; further pattern directories are
  not created for symmetry.
- Context snapshots and app-owned provider-row mappers remain accepted roles,
  but appear only after persistence reconstruction and non-trivial translation
  triggers exist.
- App and context documents remain in `docs/`, and `root-entries.json` remains
  the explicit root ownership registry.

## Consequences

- The common component needs one package script and no extra manifest. Expo,
  React, service, context, and contract packages share the same root entry path
  while retaining framework-native scripts behind `check`.
- A custom native component can replace `check`; a default component can append
  integration, artifact, recovery, platform, or environment gates without
  copying its ordinary correctness command.
- Package scripts may use the package runner's native script semantics. The root
  still never constructs or executes an implicit shell command from
  `checks.json` argv.
- The default aggregate may hide individual sub-command timing from the root;
  teams split a gate only when separate visibility or prerequisites have current
  value.
- Flat behavior files reduce navigation depth early. The fourth peer behavior
  triggers directory management without introducing an automatic framework or
  CQRS pattern.
- Snapshot and row-mapper terminology no longer requires empty mapping
  directories in components without the corresponding technical boundary.
- The empty template gains no app, context, technology-generated project, or
  example business behavior.

## Rejected alternatives

- Require `checks.json` for every component: duplicates the common Bun command
  path and adds ceremony without another execution policy.
- Discover and run `build`, `test`, and `typecheck` independently from arbitrary
  package scripts: can double-run work and cannot know which commands are
  authoritative for delivery.
- Remove explicit manifests entirely: loses platform, environment, custom
  toolchain, compatibility, recovery, and clean-artifact gates.
- Put dependency wiring and business flow in `boot.ts`: turns a technical
  composition boundary into another application layer.
- Create one directory per behavior from the first file: adds depth before a
  navigation problem exists.
- Always create snapshots and row mappers when a database exists: confuses a
  possible pattern with a current mapping need.
