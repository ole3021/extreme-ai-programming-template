# ADR-0002: Optional shared technical packages

**Status:** Accepted, amended by ADR-0008 and ADR-0009

**Extended by:**
[ADR-0004: External qualification for technical packages](ADR-0004-external-technical-package-qualification.md)

## Context

A disposable multi-runtime pressure scenario contained several independently
runnable apps and bounded contexts. Two apps needed the same technical
implementation with identical behavior. Keeping the implementation inside one
app forced the other app to deep-import its internals; copying it created two
implementations that could drift.

The architecture already named a second real consumer as the promotion trigger
for a technical package, but it did not define a directory, ownership protocol,
documentation evidence, or root-gate discovery. An unregistered `packages/`
directory therefore passed every repository check even when its native gate was
invalid.

## Decision

- `packages/<technical-capability>/` is the optional ownership area for a
  focused non-business implementation needed at current, locatable production
  call sites in at least two existing, independently runnable in-repository
  apps. At least one local implementation is exercised first; extraction and
  connection of both apps happen atomically.
- `packages/` and `docs/packages/` both remain absent until the first proven
  package is created. Once active, both roots have navigation READMEs and at
  least one real package; an empty area is invalid.
- Every package has one document, one native check source, a Code map, and a
  Consumers section linking at least two existing app documents. ADR-0008
  permits the Bun default or an explicit `checks.json` plan. ADR-0009 maps an
  activated Bun/TypeScript package to a workspace package with explicit public
  exports and requires consumers to declare it with `workspace:*`.
- The package public surface, failure semantics, configuration model, and
  runtime behavior are shared. App-specific lifecycle, credentials, resources,
  policy, and context translation remain in each app.
- Apps do not import other apps. Packages do not import apps or context
  internals. Business behavior remains in contexts and wire agreements remain
  in boundary contracts.
- Names describe one technical capability; generic buckets such as `shared`,
  `common`, `utils`, and `helpers` are invalid package boundaries.
- The root component registry discovers package checks and applies the same
  naming, mapping, documentation, link, and symbolic-link safeguards as other
  component kinds.

This decision validates only the cross-app technical-implementation role. A
foundational library imported by context code or a publishable package whose
consumers live outside the repository requires separate scenario evidence and
an accepted decision. ADR-0004 later accepts the external non-business package
role; the inward foundational-library role remains deferred.

## Consequences

- The empty template gains no placeholder package directory.
- A shared technical implementation has an owner independent of either app and
  participates in root verification.
- Consumer evidence remains visible and reviewable, reducing speculative or
  convenience-driven extraction.
- The stack-neutral guard verifies the two distinct app-document declarations,
  not production dependency semantics; native gates and review supply that
  stronger evidence.
- Technology-specific import-boundary enforcement still belongs to native
  component gates or a proven technology profile.
- When fewer than two app consumers remain, the package is inlined or removed
  unless the external-consumer qualification accepted in ADR-0004 remains
  satisfied.

## Rejected alternatives

- Cross-app deep imports: reverse ownership and couple independent runtimes.
- Copying the implementation: permits behavior and fixes to drift.
- A precreated `shared/`, `common/`, or `utils/` area: has no capability owner
  or creation trigger.
- Treating every native package or library as top-level `packages/`: confuses a
  compilation mechanism with repository ownership.
- Moving shared business models or wire schemas into a technical package:
  bypasses context and contract ownership.
