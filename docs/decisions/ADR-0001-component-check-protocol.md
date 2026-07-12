# ADR-0001: Machine-readable component checks

**Status:** Accepted, amended by ADR-0008 and ADR-0009

## Context

Two heterogeneous disposable pressure scenarios both required the same
maintenance loop: create a component, document its native gate, discover the
gate from the repository root, identify an unavailable platform or tool before
partial execution, and propagate a real failure.

A command copied into Markdown is human-readable but cannot be executed safely
or kept synchronized automatically. A repository-wide shell command would
either assume one technology ecosystem or require unsafe shell parsing.

## Decision

Every real app, context, and activated boundary contract owns a versioned native
check source defined by
[`docs/component-checks.md`](../component-checks.md). ADR-0008 later established
`package.json#scripts.check` as the Bun/TypeScript default and made
`checks.json` the explicit extension and replacement mechanism. ADR-0009 limits
the frozen-plan guarantee to configuration integrity and requires component
documents to link every source contributing a normalized gate.

- Commands are non-empty argv arrays and never shell strings.
- The working directory is relative to the component and cannot escape the
  repository.
- Manifests declare platform and environment prerequisites but never environment
  values or secrets.
- Missing tools block applicable checks; version 1 has no skip-on-missing
  option.
- A platform mismatch is visible as not applicable and must be covered by a
  compatible verification environment.
- Root verification validates and preflights every component before any native
  gate executes, then runs applicable gates sequentially in stable order.
- The runner reloads and replans before and after every gate and blocks
  observable configuration or prerequisite changes. This guarantee covers the
  normalized plan and its configuration sources, not referenced scripts,
  executables, source files, artifacts, or transitive inputs.
- The component document links the active check source and explains
  prerequisites without copying commands.

## Consequences

- Polyglot components share one discovery and failure protocol without sharing a
  package manager or source layout.
- Human and AI agents can list and dry-run gates before changing external state.
- Complete verification may require more than one platform; a visible platform
  skip is not evidence that the skipped gate passed.
- A default Bun/TypeScript component reuses its package manifest; other
  toolchains and extended plans add one governance file.
- Version 1 intentionally omits profiles, command filtering, parallelism,
  caching, retries, timeouts, injected environment values, and optional
  missing-tool behavior.

## Rejected alternatives

- Markdown-only commands: duplicated, not safely executable, and hard to audit.
- Repository-wide shell strings: unsafe quoting and hidden shell semantics.
- One package-manager workspace as the registry: excludes other ecosystems.
- Silent skip for missing tools or environment: creates false green results.
