# Project map

This document is the navigation entrypoint for humans and AI agents. It links
project knowledge to the code without repeating implementation details.

## Top-level areas

| Area | Responsibility |
| --- | --- |
| [`apps/`](../apps/) | Operated runtime and product-facing delivery units with their entrypoints, public surfaces, and technical edges |
| [`contexts/`](../contexts/) | Bounded contexts containing business rules and use-case orchestration |
| [`docs/`](./) | Architecture, ubiquitous language, context maps, and durable decisions |
| [`tools/`](../tools/) | Executable architecture and documentation constraints |

## Applications

None. Add the first application only when the project has a real independently
operated runtime or product-facing delivery boundary. Follow
[`apps/README.md`](../apps/README.md).

## Bounded contexts

None. Add the first context only after a business boundary is identified.
Follow [`contexts/README.md`](../contexts/README.md).

## Boundary contracts

None. The optional `contracts/` and `docs/contracts/` areas remain absent until
independent consumers require one versioned serializable agreement. Follow the
promotion rules in
[`architecture.md`](architecture.md#7-ports-collaboration-and-boundary-contracts).

## Technical packages

None. The optional `packages/` and `docs/packages/` areas remain absent until
at least two independent current consumers need the same exercised
non-business implementation. Consumers may be runnable apps in this repository,
supported consumers outside it, or both; external qualification additionally
requires `distribution.json` and clean-room compatibility gates. The promotion
rules are in [`architecture.md`](architecture.md#6-technical-packages).

## Knowledge

- [Architecture rules](architecture.md) — the only source of truth for code and
  dependency boundaries.
- [Evolution protocol](evolution.md) — how scenarios become neutral rules and
  how the repository grows without speculative structure.
- [Technology defaults](technology.md) — Bun workspace and public exports,
  root TypeScript tooling and Biome policy, runtime mappings, composition
  files, and role-directory evolution.
- [Application-shape adaptation](adaptation.md) — pressure-tested delivery
  mappings, current coverage, and deliberately unresolved shapes.
- [Component check protocol](component-checks.md) — machine-readable native
  gates, default-plus-extension configuration, integrity scope, and root
  aggregation behavior.
- [Repository Doctor](doctor.md) — read-only human and AI diagnostics, stable
  repair metadata, and the path from preflight to full verification.
- [Repository-root entry protocol](root-entries.md) — explicit registration and
  purpose for technology-neutral workspace configuration and tool metadata.
- [Ubiquitous language index](glossary.md) — accepted terms and cross-context
  distinctions.
- [Application activation](../apps/README.md) and
  [application documentation](apps/README.md) — creation checklist and required
  record for each runtime or published delivery unit.
- [Context activation](../contexts/README.md) and
  [context documentation](contexts/README.md) — creation checklist and required
  record for each bounded context.
- [Architecture decisions](decisions/README.md) — durable decisions and their
  rationale.

## Current status

The repository is an initialized, zero-product architecture skeleton. Its root
coordinates governance and the default Bun/TypeScript workspace policy, but it
has no application, bounded context, feature, port, adapter, boundary contract,
technical package, or business behavior.
