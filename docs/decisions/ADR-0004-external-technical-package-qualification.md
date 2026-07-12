# ADR-0004: External qualification for technical packages

**Status:** Accepted

## Context

A disposable pressure workspace contained one runtime app, one bounded context,
one versioned boundary contract, and a non-business SDK. The SDK was packed as
a final artifact and two independently controlled workspaces outside the
repository installed that same artifact and passed their public-surface tests.

The SDK was neither a runtime app nor a wire agreement. Its implementation and
public API were technical, while the boundary contract retained ownership of
the serialized schema. The existing package rule nevertheless rejected the
workspace because it recognized only links to two in-repository app documents.
The rejection occurred before any package-native gate could run.

## Decision

- `packages/<technical-capability>/` remains the owner for a focused,
  non-business technical implementation. A publication or compilation format
  does not create a new component kind.
- A top-level technical package still requires at least two independent current
  consumers with locatable integration evidence. Existing app documents and
  supported outside consumers may be combined to meet that threshold.
- A package with at least one outside consumer owns a strict
  `distribution.json` containing `schemaVersion`, a stable version-independent
  `artifactId`, unique external-consumer identities with typed evidence, and
  unique `compatibilityCheckIds` that reference checks in the same package.
- Each `externalConsumers` record has a unique portable `id` and one evidence
  object. HTTPS evidence is absolute and contains no credentials; repository
  evidence is relative to `distribution.json` and targets a regular file inside
  the repository, optionally with a fragment identifying one record. The root
  check validates local containment or remote URL shape but neither interprets
  anchors nor performs network requests. Evidence references may be shared;
  consumer identity, not the number of links, is the declared count.
- The package document has non-empty Consumers, Distribution, and Compatibility
  sections and links `distribution.json` from Distribution.
- A referenced compatibility gate validates the final candidate artifact in an
  isolated consumer through its public surface, rejects undeclared workspace
  coupling, and enforces the documented support policy. Repository verification
  never publishes or mutates an external system.
- If `distribution.json` exists, it is validated even when two internal apps
  independently qualify the package. A broken external declaration cannot hide
  behind valid internal evidence.
- One outside consumer alone remains with the narrowest current owner. A
  separate top-level owner for a single consumer requires future evidence of an
  independent lifecycle that is not merely a distribution format.

## Consequences

- The optional `packages/` and `docs/packages/` areas remain absent in the empty
  template and continue to serve one semantic component kind.
- A package can be internally qualified, externally qualified, or jointly
  qualified without moving directories when its consumer mix changes.
- External support adds explicit artifact, compatibility, deprecation, release,
  and retirement responsibilities without moving business rules or wire-schema
  ownership into the package.
- The stack-neutral check proves manifest shape, documentation links, declared
  consumer count, and registered compatibility gates. Review and native checks
  still prove consumer independence, current usage, artifact integrity, public
  API semantics, and release responsibility.
- External qualification is removed only after the documented deprecation and
  support window ends and known consumers migrate. The package may remain when
  two internal apps still qualify it; otherwise it returns to the narrowest
  valid owner or is removed.
- At the time of this decision, a public facade across several semantic owners
  and an inward foundational library used by context code remained deferred.
  [ADR-0007](ADR-0007-published-business-facade-ownership.md) later resolved the
  business-facing facade; the inward foundational-library role remains deferred.

## Rejected alternatives

- Add `libraries/` for every SDK or published package: classifies by artifact
  format, creates needless moves when an internal package gains outside
  consumers, and overlaps semantic owners.
- Treat the SDK as an app: it owns no process, platform lifecycle, or deployable
  entrypoint.
- Treat the SDK as a boundary contract: implementation behavior and a wire
  agreement have different ownership and compatibility surfaces.
- Accept one external consumer as automatic top-level promotion: weakens
  delayed abstraction when the implementation can remain with its current
  owner.
- Record external qualification only in Markdown: provides explanation but no
  strict schema, stable cross-reference to executable gates, or duplicate-key
  protection.
- Count evidence links as consumer identities: one consumer may have several
  links and several consumers may share one reviewed record; identity and
  evidence location are separate concerns.
- Extend `checks.json`: mixes why a component has an independent owner with how
  its gates execute and would force an unrelated protocol-version migration.
- Run registry publication from the root check: verification must remain
  deterministic and must not create external state.
