# Architecture tools

This directory contains executable checks derived from
[`docs/architecture.md`](../docs/architecture.md). Run the local root
Doctor entrypoint with:

```sh
bun doctor
```

Inspect registered component gates or request an AI-oriented report without
executing them:

```sh
bun doctor --list
bun doctor --dry-run
bun doctor --json
```

The first stack-neutral guard verifies:

- required governance entrypoints;
- the private root Bun coordinator, exact governed workspace membership, and a
  single root `bun.lock` without component-owned JavaScript lockfiles;
- unique component package identities and explicit package `exports`, direct
  `workspace:*` declarations, deterministic forbidden ownership edges, and
  statically discoverable public-surface bypasses;
- every version-controlled root file and directory through registered ownership
  areas or `root-entries.json`, while allowing only Git-ignored local output;
- portable component directory names and clean component roots;
- one-to-one mappings between apps and `docs/apps/`;
- one-to-one mappings between contexts and `docs/contexts/`;
- on-demand one-to-one mappings between boundary contracts and
  `docs/contracts/`, without precreating that optional area;
- on-demand one-to-one mappings between proven technical packages and
  `docs/packages/`, without precreating that optional area;
- at least two declared independent current consumers for every technical
  package, counted from existing app-document links and valid external-consumer
  evidence;
- strict external `distribution.json` declarations, stable artifact identity,
  unique external-consumer identities, safe typed evidence locators,
  documentation sections, and same-package compatibility check references when
  an outside consumer participates;
- project-map registration and Code maps into owning components;
- a valid default `package.json#scripts.check` or explicit `checks.json`, with
  every source contributing to the normalized plan linked from the component
  document;
- symbolic-link-safe governance roots, Code maps, and local link targets;
- inline and reference-style repository-local Markdown links while ignoring
  illustrative links inside code.

Every component registers its current native gate immediately. Bun/TypeScript
components default to `bun run check` when their package defines the aggregate
script. Optional manifest checks extend that plan, and an explicit check named
`check` replaces the default. Components without a valid default can declare a
complete native plan in `checks.json`. Reusable technology-specific dependency,
build, and test logic belongs to a future profile only after another component
proves the same mapping. The root runner executes normalized argv directly and
rejects a configuration-source or normalized-plan change before and after every
gate. It does not claim that referenced scripts or executables are immutable.
See the
[component check protocol](../docs/component-checks.md).

The Doctor framework has a thin `tools/doctor.ts` entrypoint and separates
evaluation, rule metadata, and reporting under `tools/doctor/`. Text and JSON
diagnostics share stable rule codes and include scoped repair guidance plus
links to the owning specification. The public contract and extension rules are
documented in [`docs/doctor.md`](../docs/doctor.md).

Workspace source inspection uses Git's tracked-plus-unignored inventory when
available. It is a deterministic structural guard, not proof of computed import
resolution, external dependency correctness, or final artifact isolation; those
claims remain with component-native gates.

`bun run check:structure` is a recovery-only low-level command for diagnosing a
broken Doctor entrypoint. Normal development finishes with `bun doctor`.

The tools implement the rules; they are not a second source of architecture
policy.
