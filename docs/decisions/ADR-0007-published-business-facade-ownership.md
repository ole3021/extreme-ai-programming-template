# ADR-0007: Published business-facade ownership

**Status:** Accepted

**Resolves:** the business-facing facade role deferred by
[ADR-0004: External qualification for technical packages](ADR-0004-external-technical-package-qualification.md)

## Context

A disposable pressure workspace exercised one independently released
business-facing package, two bounded contexts, one versioned serializable
contract, and two independently installed consumers outside the repository. The package had
no long-running process. Its delivery adapter exposed separate context use cases
and one read-oriented composition while the contexts retained their business
rules.

The app-native compatibility gate created the final tarball, installed that
exact candidate into both clean consumers without workspace links, rejected
repository-coupled output, and ran their public-surface tests. Context and
contract gates ran independently.

Two deliberately wrong variants also passed every generic and native gate. One
placed a conditional business approval across contexts inside the facade. The
other declared product-specific context behavior as an externally qualified
technical package with structurally valid consumer evidence. These results show
that executable checks can prove artifact mechanics but cannot infer semantic
process ownership or non-business classification.

The prior architecture distinguished runtime apps, contracts, and externally
distributed technical packages, but left a business-facing facade spanning
several semantic owners deferred.

## Decision

- `apps/<app>/` represents independently operated product delivery boundaries,
  including an independently versioned and supported business-facing artifact
  with no long-running process.
- Publication alone does not create an app. If an artifact is exactly one
  context's native public surface and shares its ownership and release
  lifecycle, packaging stays with that context. A distinct delivery translation
  or lifecycle, or one product surface composing several contexts, triggers an
  app.
- The published app owns its language-native public API, delivery translation,
  composition, packaging, artifact identity, release authority, compatibility,
  deprecation, support, retirement, and delivery verification.
- Contexts retain business language, invariants, commands, and application use
  cases. A facade may combine independent read or presentation results but does
  not condition a command in one context on another context's result, protect a
  cross-context transaction, or own durable business process progress.
- An accepted cross-context decision or long-running process belongs to an
  explicit context application owner. Introduce a process context only after
  its business language and lifecycle are real.
- A boundary contract owns only independently required versioned serializable
  fields and messages. The app retains function, method, or class API semantics,
  mapping, implementation, and release behavior.
- A product-specific facade is not a technical package, even when it contains
  only delegation code, has several consumers, and is distributed through a
  package registry. The technical-package owner remains limited to stable
  non-business capabilities.
- A published delivery app registers an ordinary app-native compatibility gate
  that creates the exact candidate and exercises documented entrypoints in a
  clean consumer without repository-relative or undeclared workspace
  dependencies. Root verification never publishes or mutates external systems.
- No `facades/`, `libraries/`, `sdks/`, or registry-named top-level area is
  introduced.

## Consequences

- The empty template gains no product component, contract, package, example
  artifact, or new top-level directory.
- `apps/` now explicitly covers runtime delivery and independently released
  business-facing product delivery. This is a semantic owner rather than a file
  format category.
- A real product delivery surface creates an app without satisfying the
  two-consumer technical-reuse threshold. Its actual user and independent
  delivery lifecycle are the trigger.
- The app may bundle compiled context and contract code while their semantic
  owners remain unchanged. Deep context imports and cross-app imports remain
  forbidden.
- App documents record artifact and consumer evidence, release and support
  responsibility, compatibility and deprecation policy, and clean-room gate
  assumptions.
- No app-level `distribution.json` is added. Unlike technical-package
  qualification, app creation does not require a machine-counted reuse
  threshold, and one scenario has not proven stable cross-ecosystem manifest
  fields.
- Generic gates cannot determine whether facade composition is a business
  decision or whether an artifact is genuinely non-business. Code maps,
  ubiquitous language, context ownership, consumer evidence, and review remain
  authoritative for those classifications.
- The pressure scenario proves one language-native package and local clean-room
  installation. Registry authentication, publication, signing, provenance,
  generated clients, multi-language compatibility, long support windows, and
  direct single-context publication remain outside its evidence.
- No facade generator, package template, technology profile, or agent Skill is
  added. The stable workflow and cross-ecosystem failure policy have not repeated
  across distinct scenarios.

## Rejected alternatives

- Add a `facades/` or `libraries/` component kind: classifies by packaging and
  duplicates the existing product-delivery, context, contract, and
  technical-package owners.
- Treat every published library as an app: publication without a
  product-delivery lifecycle is not an ownership trigger.
- Treat a business facade as a technical package: consumer count and registry
  format cannot make product-specific use cases non-business.
- Treat facade code as a boundary contract: serializable agreements own shape,
  not executable delegation, context rules, or release orchestration.
- Let the facade own cross-context business approval or transactions: delivery
  composition has no authority to invent invariants or durable process state.
- Require two consumers before creating a published delivery app: confuses
  product delivery with delayed extraction of a reusable technical
  implementation.
- Reuse technical-package `distribution.json` for apps: its consumer-count
  qualification answers a different ownership question.
- Test source entrypoints or a workspace link instead of the packed candidate:
  can hide missing files, undeclared dependencies, and broken exports.
- Publish from the root compatibility gate: deterministic verification must not
  create external state.
