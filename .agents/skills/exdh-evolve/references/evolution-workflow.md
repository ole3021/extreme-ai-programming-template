# Product evolution workflow

## Scope guard

Evolve may change current product-owned Apps, Contexts, Contracts, qualified
Packages, their Domain Model, implementation, adapters, exports, dependencies,
manifests, checks, migrations, compatibility intent, and Decision Records.

It may not change Core references or protocol, `.agents/skills/**`, `AGENTS.md`,
`ExDH.json`, `.exdh/doctor`, the empty template baseline, reusable profiles,
generators, or scaffolding. Treat those as manual Core pressure.

## Evidence and classification

Re-read current Domain facts, Doctor `projectMap`, manifests, consumers, public
surfaces, checks, and affected code. Accept a structural change only for current
pressure such as:

- responsibility belongs to another owner;
- identity, lifecycle, language, or invariants are distinct;
- qualifying current consumers prove shared semantics;
- a public surface can no longer remain clear;
- stable friction repeats across relevant behaviors;
- the current structure obscures accepted ownership or behavior.

Reject file size/count, symmetry, anticipated reuse, framework convention, one
failure, or pattern completion as proof.

Promote canonical HTTP method/path into a Boundary Contract only when current
independently evolving participants prove pressure for one versioned public
HTTP protocol and compatibility lifecycle. Repeated route spelling inside one
release lifecycle is not enough. Never promote matcher, URL parsing, route
registration, dispatch, CORS, status mapping, or framework integration.

- `accepted`: current evidence identifies the narrowest owner and preservation
  plus verification are available now;
- `deferred`: exact consumer, recurrence, ownership, compatibility, environment,
  or evidence is missing;
- `rejected`: speculative, incorrectly owned, duplicated, protected, or outside
  product scope.

Name reopening evidence for deferred candidates and the violated rule for
rejected candidates.

## Domain Model split

Only Evolve may introduce, merge, or reorganize Domain Markdown fragments.
Accept a split only when at least two current rule/scenario groups repeatedly
need independent reading or change and the single model causes observed review
or navigation friction. Line count and one Feature are non-triggers.

A confirmed split must:

1. keep `domain/model.md` and its five required sections;
2. move cohesive facts without changing meaning or rule identity;
3. link every fragment directly from exactly one owning section;
4. keep fragments inside the current `domain/` and prohibit fragment-to-
   fragment Domain Markdown navigation;
5. leave no orphan or duplicate fact;
6. preserve scenarios and valid same-Context Implementation map links;
7. prove behavior and text-first discoverability after the move.

## Contract and confirmation

Create Core Protocol v2 `EvolutionContract` before mutation. State inputs and
classification, preserved claims, ownership changes, public compatibility,
migration order, rollback, verification, and protected paths. If meaning must
change, stop and route it through Feature.

Present accepted, deferred, and rejected decisions plus the complete contract
for one human confirmation. An explicit request to implement an already
complete contract counts as confirmation.

## Atomic change and records

Apply only confirmed accepted decisions:

1. update Domain navigation or ownership references without changing meaning;
2. move implementation and adjacent tests;
3. update exports, imports, dependencies, adapters, composition, manifests,
   native checks, and affected intent READMEs;
4. migrate current consumers before removing old paths;
5. remove obsolete structure only after replacement evidence exists.

Persist a Core Protocol `DecisionRecord` under `.exdh/decisions` only when the
confirmed outcome changes architecture, a boundary, compatibility, or
migration. Record accepted, deferred, or rejected reviewed outcomes when they
materially prevent repeated debate. Use `authority: "historical"` and link
current Domain references; never copy current business rules into the record.

## Verification and handoff

Run preservation regressions, every affected native gate, migration and
compatibility checks, full Doctor, and the smallest changed runtime path. Remote
or destructive external actions require explicit confirmation. Skips or missing
evidence make delivery partial.

Return the decision ledger, confirmed Evolution Contract, Delivery Evidence,
persisted Decision Record paths, and any separate Core Pressure Proposal using
the exact interfaces in Core
[`evolution-contracts.md`](../../exdh-core/references/evolution-contracts.md).
