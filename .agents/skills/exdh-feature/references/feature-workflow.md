# Feature workflow

## Discover and contract

Use Core Preflight and Doctor `projectMap` to discover current owners, public
surfaces, dependencies, Domain Model entrypoints, and native checks. Read the
owning `domain/model.md` and every directly linked Domain fragment before code.

Expand a one-line request into Core Protocol v2 `FeatureContract`:

- actor, goal, and observable business result;
- owned terms and rules;
- success, rejection, and important edge scenarios;
- scope and non-goals;
- existing or newly activated owners;
- public-surface, compatibility, and migration effects;
- acceptance criteria and exact evidence plan.

Write business prose in configured `domain.language`. Keep protocol keys
unchanged. Leave real unknowns in `openQuestions`; do not disguise them as
implementation choices. Choose semantic ownership before framework, route,
table, provider, or requested folder.

## Confirm once

Present one compact artifact covering meaning, scenarios, scope, ownership,
compatibility, migration, evidence, and material external/destructive effects.
Ask for one accept-or-revise decision. After acceptance set contract and
confirmation states to `confirmed`.

Do not ask again for local naming, tests, or reversible mechanics inside the
accepted envelope. Reconfirm only if new evidence changes business meaning,
ownership, compatibility, migration, destructive scope, or external authority.

## Implement text first

Text-first is one atomic working sequence, not a requirement to validate an
intentionally incomplete tree. Apply a confirmed contract in this order:

1. Draft the owning Domain Model's goal, language, rules, and scenarios before
   executable behavior. For a new Context, create all five configured-language
   section headings as part of the same vertical slice.
2. Change executable Domain behavior, application orchestration, Context public
   surfaces, and ports.
3. Change App-owned adapters, delivery paths, and composition.
4. Activate a Contract only when independent participants are confirmed.
5. Add tests, exports, dependencies, native checks, and short App/Contract
   intent READMEs.
6. Finish the Implementation map with the actual code and test paths after its
   targets exist.

Treat these steps as one mutation unit. Do not run Doctor, deliver the branch,
or ask an unresolved Implementation map to pass structural validation between
them. The final coherent state must contain all five non-empty Domain sections,
valid map targets, implementation, tests, exports, dependencies, and checks.

When explicitly splitting that unit across parallel agents, give each one
non-overlapping owners. Subtasks run narrow native gates and return `partial`
evidence naming unintegrated claims; only the final integrator runs Doctor and
may return `complete`.

Feature may maintain existing Domain fragments but must not create, nest, merge,
or reorganize them. Emit a Pressure Candidate for repeated readability pressure
and leave splitting to an explicitly invoked Evolve workflow.

Do not create `docs/`, a Feature Contract file, an ExDH review file, a Code map,
or a manually synchronized project index. Current business meaning belongs only
to the Domain Model; Doctor derives mechanical project facts.

Preserve unrelated user changes. Stop when a safe narrow integration is not
possible. Do not translate untouched Domain knowledge as incidental cleanup.

## Activate accepted components

Activation is part of the confirmed vertical slice, never a separate
scaffolding pass:

- **Context:** confirm its business boundary and portable identity; create the
  five-section `domain/model.md` first, then the first Domain/application
  behavior, intentional exports, dependencies, and native gate.
- **App:** confirm an independent operating or product-delivery lifecycle; add
  its first real entrypoint or delivery behavior, composition, intentional
  exports, dependencies, and native gate. Add a short colocated `README.md`
  only for non-derivable operating intent.
- **Boundary Contract:** confirm independently evolving participants; move only
  their smallest versioned serializable wire agreement and compatibility
  policy, add its gate, and update every current producer and consumer
  atomically. Keep method/path with the App unless confirmation explicitly
  establishes a public HTTP protocol and compatibility lifecycle. Never move
  matcher, URL parsing, route registration, dispatch, CORS, status mapping,
  framework code, validation, mapping, ports, Domain behavior, or orchestration
  into the Contract. Without the public-protocol exception, each consumer App
  declares only the endpoints its adapter actually calls rather than importing
  a Service-wide route inventory.

When the first product component activates, update both root `README.md` and
`README_ZH_CN.md` in the same slice. Replace their empty-template identity and
"no product component" statements with the current project name, purpose, and
human start/verification entrypoints. Keep both files as human navigation only:
do not copy business rules, scenarios, ownership maps, component inventories,
or architecture protocol into them. Domain Models and Doctor remain the
authoritative business and mechanical sources.

For one behavior spanning several owners, apply it in semantic order: Domain
text and behavior, optional Contract, producing App mapping, consuming App
mapping. Never leave an empty component or placeholder layer between steps.

For published artifacts, hosted functions, schedules, replay, or restartable
workloads, apply Core `delivery-shapes.md` before deciding the App boundary and
include its candidate-artifact, isolation, recovery, or redelivery claims in
the native evidence plan. Do not turn a handler, provider project, trigger,
package format, or technical checkpoint into a semantic owner by itself.

## Verify

Build evidence from acceptance criteria rather than a generic checklist:

1. run the root-pinned `biome check --write <touched paths>` only on touched
   supported files, then inspect its changes;
2. use narrow phase gates while implementing: first owning Domain/Contract
   behavior, then affected App adapters, then their cross-boundary behavior;
3. test Service delivery with independent literal requests or consumer-owned
   fixtures; tests that derive every request from the Service route constants
   cannot prove route compatibility. A confirmed public HTTP protocol still
   needs a consumer-side compatibility gate;
4. treat an in-process handler test as deterministic translation evidence, not
   as proof that a server binds, becomes ready, accepts a real connection, or
   coordinates another process;
5. when the claim includes an HTTP server, worker, restart, or process boundary,
   exercise a real socket/process smoke path with readiness, bounded input, and
   cleanup; obtain a permitted environment or report partial evidence when the
   sandbox blocks binding;
6. after implementation and runtime evidence are stable, run `bun doctor
   --list`, then `bun doctor --dry-run`, then exactly one final full `bun
   doctor`.

Do not repeatedly run the full repository Doctor as a development loop. A
narrow gate localizes phase failures; the final Doctor proves the integrated
repository state.

Record command, status, and bounded claim. Do not publish, deploy, migrate
destructively, or write externally without explicit confirmed authority.

## Return evidence

Return the complete task-local contract and Delivery Evidence. Use `complete`
only when every required claim passed without skips; use `partial` for useful
delivery with missing evidence or skips, and `blocked` when required work cannot
continue.

Emit no Pressure Candidate in the normal case. One failure, one large file,
file count, possible reuse, or symmetry is not architecture pressure. A
candidate records observed friction and evidence without choosing a solution or
starting Evolve.
