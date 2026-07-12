# ADR-0009: Bun workspace and component activation

**Status:** Accepted

**Amends:**
[ADR-0001: Machine-readable component checks](ADR-0001-component-check-protocol.md),
[ADR-0002: Optional shared technical packages](ADR-0002-optional-technical-packages.md),
and
[ADR-0008: Bun and TypeScript default workflow](ADR-0008-bun-typescript-default-workflow.md)

## Context

The Bun/TypeScript default established aggregate component gates and delayed
file grouping, but it left several activation details open. A growing workspace
needs one install graph, enforceable component public surfaces, a shared
language-quality baseline, and an unambiguous first-behavior layout. The check
documentation also described manifest merge, execution, and source integrity in
several places, which allowed links and guarantees to drift.

The template must solve those governance questions without adding a product
component, example implementation, provider choice, CI workflow, or generated
skeleton.

## Decision

- The root private Bun package coordinates workspace membership, one root
  lockfile, governance commands, pinned TypeScript and Biome tooling,
  repository-wide Biome policy, and strict TypeScript verification for
  governance tools. It owns no product source and is not a component
  dependency.
- Every activated Bun/TypeScript app, context, boundary contract, and technical
  package is a uniquely named workspace package with explicit public `exports`
  and a component-owned aggregate check.
- Cross-component package dependencies use `workspace:*`. Consumers import
  only package names and exported subpaths; repository-relative cross-component
  imports, undeclared workspace access, and deep imports are invalid. Logical
  architecture still decides which component dependencies are allowed.
- A platform-native component that cannot participate in the Bun package graph
  documents its native mapping and enforces equivalent dependency and public-
  surface constraints with explicit native checks.
- A component creates the applicable role directory with the first real
  behavior of that role and keeps one behavior per file with its test adjacent.
  The fourth peer inside that role triggers the smallest accepted subgroup
  within the existing role directory. Empty role directories, one directory per
  behavior, generic service catalogs, and automatic CQRS remain invalid.
- Root TypeScript and Biome tooling provide a consistent governance baseline.
  Each component owns its native TypeScript mapping and `check` aggregate and
  explicitly includes every type, format, test, build, integration, or artifact
  claim applicable to its delivery. A reusable component profile still needs a
  second proving component.
- `package.json#scripts.check` remains the default gate and `checks.json`
  remains the extension and replacement mechanism. Component documents link
  every contributing configuration source, so a default-plus-extension
  component links both files.
- Gate configuration is reloaded around component execution. The integrity
  guarantee covers `package.json`, `checks.json`, and the normalized plan; it
  does not fingerprint the scripts, executables, sources, artifacts, or
  transitive inputs referenced by that plan.
- `architecture.md` owns logical ownership, dependencies, public boundaries,
  and creation triggers. `technology.md` owns default workspace and physical
  layout. `component-checks.md` owns normalized gate configuration and
  execution. Navigation documents link those sources instead of restating
  their protocols.
- `apps/README.md` and `contexts/README.md` carry neutral activation checklists
  and inline Code map shapes. The template adds no empty component skeleton,
  generator, or agent Skill until repeated workflows satisfy the automation
  threshold.
- The empty template contains no CI workflow. A real project adds delivery
  automation only after its supported hosts, platform coverage, credentials,
  and release authority are known.

## Affected boundaries

- Repository-root workspace, lockfile, language-tool, and verification
  coordination.
- Physical activation and public package surfaces for every Bun/TypeScript
  component kind.
- Documentation responsibility across architecture, technology, component
  checks, navigation roots, and component records.
- No product ownership boundary is activated by this decision.

## Consequences

- A root install produces one reproducible workspace dependency graph while
  component ownership remains explicit.
- Public exports and declared `workspace:*` edges give native gates a concrete
  boundary to enforce and make clean artifact staging less dependent on source-
  workspace accidents.
- The first behavior has a predictable shallow location; the fourth-peer rule
  manages navigation without inventing another architectural layer.
- Shared compiler and formatter policy does not transfer correctness ownership
  to the root. A component can adopt native exceptions without weakening root
  discovery or documentation.
- Documentation can state configuration integrity precisely without claiming
  that arbitrary gate implementation content is immutable.
- Activation remains a small reviewed workflow. Automation may be proposed only
  after different disposable scenarios prove stable inputs, outputs, conflicts,
  and failure handling.
- The empty template still has no app, bounded context, contract, technical
  package, business behavior, framework-generated project, or CI configuration.

## Rejected alternatives

- Use repository-relative imports between components: bypasses package public
  surfaces and can make source-workspace builds pass with undeclared coupling.
- Give every component an independent lockfile: permits dependency resolution
  to drift and weakens root reproducibility.
- Put product source or reusable implementation in the root package: erases
  semantic ownership.
- Keep behavior files at a component root until the fourth peer: hides their
  logical role and makes the later move change ownership and navigation at once.
- Create all role and pattern directories with the first component: adds empty
  structure without accepted behavior.
- Let root TypeScript or Biome success substitute for component checks: cannot
  prove component delivery, tests, platform behavior, or artifacts.
- Fingerprint every file reachable by a gate command: has no stable language-
  neutral definition and would turn check orchestration into a build system.
- Add a generic CI workflow now: supported hosts and release policy are project-
  specific and have not been pressure-tested.
