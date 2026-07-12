# Architecture rules

This file is the single source of truth for logical ownership, dependency
direction, public-surface boundaries, and structure-creation triggers. The
current physical file and workspace mapping lives in
[`technology.md`](technology.md); normalized gate configuration and execution
live in [`component-checks.md`](component-checks.md). Navigation documents link
to those sources instead of redefining them.

The architecture combines Domain-Driven Design, ports and adapters, and the
Extreme Programming principles of simple design, vertical delivery, fast
feedback, and delayed abstraction.

The rules describe logical responsibilities and dependency direction. A
technology profile or a component's native ecosystem may map those
responsibilities to different physical paths, modules, targets, or packages, but
must not reverse the dependency direction.

The repository's current Bun/TypeScript mapping is defined in
[`technology.md`](technology.md). It is a default implementation profile, not a
second architecture or a reason to change semantic ownership.

## 1. Vocabulary

- **App** or **application delivery unit**: an independently operated product
  delivery boundary. A runtime app is executable, deployable, or
  platform-hosted; a published delivery app is an independently released business-facing
  artifact. An app owns the applicable composition, delivery or presentation
  concerns, app-specific technical implementations, and app-level verification.
  A library or asset is not an app merely because it is published.
- **Application layer**: use-case orchestration inside a bounded context. It is
  not an app.
- **Bounded context** or **context**: a boundary that owns a business language,
  rules, application use cases, and a controlled public surface.
- **Port**: a capability required by application orchestration but implemented
  outside it.
- **Adapter**: a translation between an external or technical mechanism and a
  public surface or port.
- **Boundary contract**: a versioned, serializable interoperability agreement.
  It is not a Domain Model.
- **Technical package**: a focused, non-business implementation with an
  independent repository owner only after at least two independent current
  consumers need the same technical capability and semantics. Consumer
  evidence may come from runnable apps in this repository or supported
  consumers outside it. The term describes repository ownership; a native
  package, module, target, SDK, or library is not automatically a top-level
  technical package because it is compiled or distributed.
- **Technology profile**: a reusable mapping from these logical roles to one
  technology ecosystem's layout, naming, commands, and executable checks.

## 2. Empty base and top-level responsibilities

The template base contains no product component. `apps/` and `contexts/` are
tracked navigation roots, not placeholder implementations.

| Area | Responsibility | Creation rule |
| --- | --- | --- |
| `apps/` | Operated runtime and product-facing delivery units with their entrypoints, public delivery surfaces, and technical edges | Add a child only for a real independently operated runtime or product-facing delivery boundary |
| `contexts/` | Business boundaries with domain rules and use-case orchestration | Add a child only after a business boundary is identified |
| `docs/` | Architecture, navigation, language, component maps, and durable decisions | Keep synchronized with every boundary change |
| `tools/` | Stack-neutral repository checks and check orchestration | Add checks only for enforceable current rules |

Optional top-level areas are created only when a current trigger exists:

- `contracts/<contract>/` for a versioned boundary contract shared by
  independent consumers;
- `packages/<technical-capability>/` when at least two independent current
  consumers need the same exercised technical semantics and the internal or
  external qualification protocol in section 6 is satisfied;
- reusable technology profiles proven by at least two components;
- non-deterministic quality evaluations that are distinct from correctness
  tests.

Product code must belong to an owning app, context, or explicitly approved
optional area. A generic root `src/`, `shared/`, or `services/` area is not an
ownership boundary.

Every version-controlled root entry is either a registered ownership or
governance area or is declared with a repository-wide purpose in
`root-entries.json`. This includes root files and hidden directories. Local
output may remain unregistered only when Git authoritatively reports it ignored.
Root configuration may coordinate the repository, but product source still
belongs to a component owner. The machine-readable rules are defined in the
[repository-root entry protocol](root-entries.md).

## 3. Dependency direction

Dependencies point toward business behavior:

```text
delivery or presentation adapter
    → context public surface
        → application
            → domain

composition root
    → adapters + context public surfaces

app composition or app-local adapter
    → qualified technical package
        → provider SDK or platform mechanism

external artifact consumer
    → technical package public surface
        → boundary contract or provider mechanism

external business-artifact consumer
    → app delivery public surface
        → context public surfaces + boundary-contract mapping

outbound adapter
    → application port
    → explicitly approved domain mapping surface, when reconstruction requires it
```

- Domain code imports neither application code nor apps.
- Application code may depend on its own context's domain, but never on an
  adapter, provider SDK, process environment, or app.
- A delivery or presentation adapter uses a context's public application
  surface and never reaches into domain or application internals.
- An outbound adapter implements an application port. It may use a deliberately
  exposed domain mapping surface only for persistence mapping or aggregate
  reconstruction.
- A composition root may wire all participating parts but contains no business
  rule or use-case flow.
- One app never imports another app. Reusable behavior moves to its semantic
  owner: a context for business behavior, a boundary contract for a wire
  agreement, or a proven technical package for shared technical behavior.
- One context never imports another context's domain internals.

These rules apply whether collaboration happens through an in-process module,
an inter-process protocol, generated code, or another language boundary.

## 4. Bounded context responsibilities

Every context owns three logical surfaces:

```text
public surface
application
domain
```

Their physical paths are determined by the component's native layout or
technology profile and recorded in `docs/contexts/<context>.md`.

A bounded context is a semantic ownership boundary, not automatically a
repository, process, package, module, target, or service. Begin with the
smallest native compilation boundary that can protect the public surface.
Introduce another package, module, or target only when a real need appears,
such as dependency enforcement, independent release, separate deployment, or
measurable build isolation. A technical module boundary does not by itself
create a bounded context.

Do not infer a context from a screen, route, data table, provider integration,
or delivery flow. Those are evidence of technical or interaction boundaries;
a context requires accepted business language, rules, or ownership.

### Domain

Domain contains business rules, invariants, state transitions, and business
facts. It does not depend on repositories, frameworks, SDKs, environment
variables, databases, networks, files, system clocks, or random generators.
Values produced by those mechanisms are passed into domain behavior explicitly.

Use a tactical DDD concept only when the current business model requires it:

- an Aggregate protects a transactional consistency boundary;
- an Entity has identity and an independent lifecycle;
- a Value Object has value semantics, validation, or business behavior;
- a Domain Event states a business fact that has occurred;
- a Policy expresses a named pure business decision that has no natural entity
  owner.

A directory named after a pattern is not evidence that the pattern is needed.

### Application

Application code organizes vertical features. A feature loads required state
through ports, invokes domain behavior, persists resulting changes, coordinates
external capabilities, and returns a result. Business invariants remain in the
domain.

Name a feature with an action and business outcome in the ubiquitous language.
Technology profiles may define role suffixes or file conventions, but those
conventions must clarify ownership rather than expose framework details to the
domain.

Begin with one implementation unit per accepted behavior and keep its test
adjacent. Do not create one ownership boundary per use case, command, query,
route, or handler merely to complete a pattern. Group peers only when repeated
behavior creates the current technology profile's accepted navigation trigger.
The trigger permits the smallest role or business-capability group, not
speculative CQRS, generic service catalogs, or one same-name group per
behavior. Move behavior, tests, public surfaces, documentation links, and
dependencies together. The default physical threshold and layout are defined
only in [`technology.md`](technology.md#behavior-layout-and-evolution).

### Public surface

A context exposes the smallest stable application surface its consumers need:

- accepted use cases and their input and result contracts;
- outbound ports required by owning adapters;
- a narrow domain mapping surface only when a real adapter or approved test
  needs it;
- shared test support only after a second real test consumer appears.

Consumers use that public surface. Deep imports or references that bypass it are
forbidden. A component-native gate enforces the concrete module or package
mechanism; a technology profile may reuse that enforcement only after another
component proves the same mapping.

A context snapshot is such a mapping surface only when an adapter must persist
and reconstruct encapsulated domain state. It expresses context-owned state in
technology-neutral values, is validated during reconstruction, and is neither
an HTTP contract nor a provider row. Do not expose that mapping surface before
the reconstruction need exists; the technology profile owns its physical form.

## 5. Application delivery responsibilities

An app owns the mechanisms that expose behavior through platform entrypoints or
published public surfaces:

- its platform lifecycle and composition root, when applicable;
- delivery or presentation adapters;
- navigation and presentation state;
- app-specific outbound technical adapters;
- platform resources, capabilities, permissions, packaging, and runtime
  configuration;
- integration and end-to-end verification for its owned edges.

The app's ecosystem determines its physical layout. When the ecosystem uses
different names, its document maps native paths to these logical roles. Native
conventions may change paths; they may not move business rules into the app or
technical details into a context.

For a runtime with extracted composition, the platform or process entrypoint is
thin and delegates dependency construction to an app-owned composition
boundary. That boundary connects technical implementations to context public
surfaces and exposes only the lifecycle controls needed by the entrypoint or
tests. It contains no input validation, business rule, use-case sequence,
persistence mapping, or provider operation. Keep small initial wiring in the
native entrypoint until extraction improves startup or test reuse. The default
file mapping is defined in
[`technology.md`](technology.md#runtime-bootstrap).

An app always owns its choice and composition of technical implementations,
delivery configuration, and integration verification. It owns credentials and
resource lifecycle when those concerns apply. An implementation that satisfies
the promotion trigger in
[Technical packages](#6-technical-packages) may move to that
independent owner; the consuming app keeps its app-specific translation and
operational policy.

Inbound adapters validate and translate external input, invoke a context public
surface, and translate the result. They contain no business rule. Outbound
adapters translate an application port to a technical capability and isolate
provider SDKs, serialization, storage, and process details.

Provider-record translation belongs to the activated app adapter and maps only
through the context's approved public mapping surface. It may convert technical
representations and names but neither reconstructs invariants on its own nor
makes business decisions. The default profile decides when a private conversion
becomes a named mapper; see
[`technology.md`](technology.md#persistence-mapping-defaults).

Presentation state prepares context results for rendering and interaction. It
may contain formatting, navigation, loading, or retry state, but no business
invariant. Durable business state and its transitions remain in a context.

Platform callbacks and resource lifecycles may trigger a public use case. The
owning adapter translates platform state into explicit input values when that
state has business meaning; platform SDK types and resource handles do not cross
the context public surface.

Organize technical implementations by capability first. Introduce a
provider-specific subdivision only when a provider exists; do not prebuild a
provider catalog.

### Published business-facing artifacts

Publication format does not decide ownership. An independently versioned,
supported, deprecated, and retired artifact that exposes product-specific use
cases to outside users is an app delivery boundary even when it has no
long-running process. It owns the consumer-facing API translation, composition,
packaging, release policy, compatibility support, and delivery verification.
One current product delivery surface is enough to create that app; the
two-consumer technical-package promotion threshold does not apply.

When an artifact is exactly one context's native public surface and shares that
context's ownership and release lifecycle, keep its packaging with the context.
Create an app only when a distinct delivery translation or lifecycle appears,
or when one product surface composes several context public surfaces. Compiled
context code may be included in the final artifact without moving its semantic
ownership.

A facade may translate inputs and results, select delivery adapters, and combine
independent read or presentation results. It does not decide whether one
context's result permits a command in another, protect a cross-context
transaction, or own durable process progress. Such behavior belongs to an
accepted context application owner or to an explicit process context introduced
only when the business semantics exist.

The app owns its language-native public API and support policy. A boundary
contract owns only a versioned serializable agreement needed by independent
consumers; it contains no facade implementation or business rule. A
product-specific facade is not a technical package even if it is distributed
through a package registry and contains only delegation code. Do not introduce root
`facades/`, `libraries/`, `sdks/`, or registry-named product buckets.

A published delivery app owns native compatibility evidence for its exact final
candidate, documented public entrypoints, and current support policy. Consumer
independence and semantic ownership remain review responsibilities, while root
verification never publishes, changes a registry, or mutates a consumer
system. The normative clean-consumer gate protocol and evidence limits live in
[`component-checks.md`](component-checks.md#published-business-delivery-compatibility).

### Platform-hosted functions and isolated artifacts

A function, handler, trigger, route, or provider project is not automatically
an app. The app boundary is the smallest set of runtime entrypoints controlled
as one operated lifecycle. Keep handlers together when their artifact or atomic
artifact set, release, rollback, runtime configuration, permissions, scaling,
failure policy, operating ownership, and retirement are governed together; the
concrete settings do not need to be identical. Split an app when one of those
entrypoints gains genuinely independent control. Using the same language,
provider, repository, or bounded context does not merge otherwise independent
lifecycles.

The app owns its handler adapters, bootstrap and composition, provider-facing
deployment description, app-specific infrastructure and resources, environment
translation, packaging, and cold- and warm-runtime policy. A provider account,
stack, or source-code bundle is a technical container rather than a product
owner. Do not add root `functions/`, `lambdas/`, `serverless/`, or provider-named
product buckets.

Several independently deployable apps may compile the same context public
surface into their artifacts. Replicated compiled bytes do not duplicate
semantic ownership and do not require turning the context into a network
service. Apps still never import another app. Shared wire schemas and shared
technical implementations follow the existing contract and technical-package
promotion rules.

An independently deployable function app owns native evidence that its final
artifact uses only declared dependencies, excludes sibling app source, runs in
a supported isolated runtime, and contains the handlers claimed by its operated
lifecycle. The normative artifact-gate procedure and evidence limits live in
[`component-checks.md`](component-checks.md#isolated-function-artifact-gates).

Cold-start verification does not certify warm-instance concurrency or remote
provider behavior. Authoritative business state never relies on module globals,
process reuse, or an in-memory cache; those remain app-local optimizations. A
provider emulator or compatible host is still required when local execution
cannot represent the packaging or runtime contract.

### Scheduled and restartable workloads

A schedule, trigger mode, handler, or processing step is not automatically an
app. Create or split a runtime app only when the workload has an independently
operated lifecycle, such as separate deployment, operating ownership,
permissions, scaling, failure recovery, release, or retirement control.
Scheduler, administrative, and manual-replay entrypoints that share composition
and operational policy are inbound modes of one app. Purely technical stages
remain inside that app until one gains an independent lifecycle; do not create
root `jobs/`, `workflows/`, `pipelines/`, `schedulers/`, or `checkpoints/`
ownership buckets.

The app may coordinate technical iteration, chunking, retry timing, resource
limits, and calls to context public surfaces. If a sequence makes a business
decision, protects business consistency, or owns durable business progress, an
explicit context application layer coordinates it. A composition root still
performs wiring only.

Operational run state such as a cursor, offset, partition, attempt, heartbeat,
checkpoint format, or lease belongs to the app when losing or rebuilding it
changes only execution cost or recovery position. State belongs to a context
when it changes business eligibility, obligations, allowed transitions,
external results, or audit facts. An app-owned checkpoint is versioned and
bound to the input identity it resumes; corrupt, unsupported, or mismatched
state follows an explicit fail-closed or migration policy and never silently
restarts at zero.

Advance a technical checkpoint only after the owned effect is durably
confirmed. When the effect and checkpoint cannot commit atomically, the app
assumes that a crash may redeliver work. Duplicate business operations pass
through the same context public surface, whose owner defines idempotency,
version checks, uniqueness, fencing, compensation, or reconciliation as the
business requires. Backoff and transport idempotency tokens may stay in the
app; a technical lock or lease improves liveness but never substitutes for
correctness at the effect owner. Do not claim generic exactly-once delivery.

Replay uses the same public surface and current invariants as normal delivery.
If replay, backfill, or a cutoff has distinct business meaning, represent it as
an explicit context use case or input rather than an adapter bypass. Scheduling
time, timezone, and observed trigger time belong to the app; a time or calendar
value that affects a business decision is passed explicitly to the context.

Technical run, attempt, cursor, partition, checkpoint, lease, log, metric, and
trace data belong to app observability. Business audit facts remain in the
owning context and do not depend on a telemetry SDK. An external input format
stays in the app adapter until independent consumers satisfy the boundary-
contract promotion rule.

## 6. Technical packages

A native package, module, target, SDK, or library stays inside its owning app or
context while it has only one current consumer and no separately proven owner.
It may still be packaged or published from that owner. `packages/` is an
optional governance area for independently owned technical reuse, not an
ecosystem workspace convention and not a generic location for code that
happens to compile or ship as a library.

A product-specific published facade remains an app delivery surface rather than
a technical package. Consumer count, a package manifest, and a green artifact
gate cannot turn business vocabulary, use cases, or cross-context delivery
composition into a non-business technical capability.

Promote an implementation to `packages/<technical-capability>/` only when the
common rules and at least one qualification path below are satisfied.

Common rules:

1. At least two independently controlled current consumers have locatable
   integration points. Tests, fixtures, downloads, future plans, and multiple
   entrypoints inside one app do not count.
2. The consumers need the same capability, public API semantics, failure
   behavior, configuration model, and supported runtime behavior.
3. At least one local implementation has been exercised. The promotion change
   extracts the smallest stable implementation and connects every qualifying
   consumer changed in this repository atomically.
4. The implementation can be verified independently and does not branch on a
   consumer's identity.
5. It contains no business rule, use-case orchestration, navigation, process
   lifecycle, app configuration, or shared wire schema.

The **internal qualification** is satisfied when at least two consumers are
existing, independently runnable apps in this repository. Their app documents
are linked with current usage evidence from the package document.

The **external qualification** is satisfied when at least one qualifying
consumer is outside this repository and the package owns a stable distributable
artifact plus an explicit public-surface compatibility obligation. One outside
consumer alone does not create a top-level package; keep that implementation
with its current app, context, or other narrow owner until a second independent
current consumer or a separately validated ownership lifecycle exists. An
internal app and an outside consumer may together satisfy the two-consumer
threshold.

An externally qualified package owns `distribution.json` at its component root:

```json
{
  "schemaVersion": 1,
  "artifactId": "stable-version-independent-artifact-id",
  "externalConsumers": [
    {
      "id": "consumer-one",
      "evidence": {
        "kind": "https",
        "ref": "https://evidence.example/independent-consumer-one"
      }
    },
    {
      "id": "consumer-two",
      "evidence": {
        "kind": "repository",
        "ref": "../../docs/packages/capability.md#consumer-two"
      }
    }
  ],
  "compatibilityCheckIds": [
    "public-api-compatibility"
  ]
}
```

Version 1 is strict: unknown or duplicate fields are invalid. `artifactId` is a
trimmed, non-empty, single-line stable identity and contains no control or
bidirectional formatting characters. `externalConsumers` contains one record
per current independently controlled outside consumer. Its portable `id` is
unique and is the machine-counted identity; review proves that the identities
are genuinely independent rather than aliases for one consumer.

Each record has exactly one evidence object. `kind: "https"` requires a
trimmed absolute HTTPS `ref` without embedded credentials; the root check never
fetches it. `kind: "repository"` requires a portable `ref` relative to
`distribution.json` whose base resolves to an existing regular,
non-symbolic-link file inside the repository. A repository reference may use a
fragment to identify one consumer's record in a shared evidence file; the
checker does not interpret the anchor. It rejects queries, absolute filesystem
paths, `file:` URLs, missing targets, and repository escapes. Evidence
references need not be unique because one review record may cover several
consumers.

Each unique portable `compatibilityCheckIds` entry names an existing normalized
check owned by this package. The referenced native gate verifies the final
candidate artifact from an isolated consumer through public entrypoints,
without repository-relative imports or undeclared workspace dependencies, and
enforces the documented compatibility policy. It may write disposable local
output but never publishes or mutates an external system.

If `distribution.json` exists, it must remain valid even when two internal apps
also qualify the package. The package document has non-empty Consumers,
Distribution, and Compatibility sections; Distribution links the manifest.
The stack-neutral check verifies declaration shape, link targets, check IDs,
and the declared consumer count by adding the number of distinct existing app
documents linked from Consumers to the number of valid unique external consumer
IDs. At least two are required. Review and component-native gates prove that
each ID represents one real, independent consumer, the evidence is current, the
artifact is self-contained, and compatibility semantics are adequate. Adding a
manifest does not by itself prove external qualification.

The smallest shared implementation moves. App-specific resource lifecycle,
security policy, configuration, and translation to a context port stay in each
app. If the shared package itself implements the same context port for several
apps, it may depend on that context's public port and explicitly approved
mapping surface, but never on context internals. A package may consume a
boundary contract; a boundary contract never depends on a technical package.

A technical package never imports an app. In the currently validated roles,
context domain and application code do not depend on `packages/`; a future
inward foundational-library role requires separate scenario evidence and an
accepted decision. Package-to-package dependencies require an independent
current use and must remain acyclic.

Name a package after one technical capability. Names such as `shared`,
`common`, `utils`, and `helpers` are not capability boundaries. A provider name
belongs in the package name only when that provider is itself the stable public
boundary.

Every package document records purpose and non-goals, owner, qualification
path, consumer and usage evidence, classification against context and contract
ownership, public surface, dependency direction, configuration and resource
ownership, supported runtimes, retirement trigger, Checks, and Code map. An
external or combined qualification additionally records artifact identity,
publication path, release authority, versioning and compatibility policy,
breaking-change approval, deprecation and support window, and clean-room
verification assumptions.

Internal and external qualification retire independently. Losing internal
consumers does not remove a package while its external compatibility obligation
is supported. External distribution follows its documented deprecation and
support window and known consumers migrate before `distribution.json` is
removed. If at least two internal apps still qualify the package, it becomes
internal-only; if fewer than two total independent consumers and no separately
validated owner remain, inline, relocate, or remove it. The stack-neutral root
check verifies structural declarations and a small set of reserved generic
bucket names; review and component-native dependency gates prove call sites,
shared semantics, import direction, release responsibility, and retirement
readiness.

## 7. Ports, collaboration, and boundary contracts

An outbound port belongs to the application need that requires it. The domain
does not query repositories or invoke technical services directly.

```text
Used by one feature
→ keep the port with that feature

Used by a second feature in the same context
→ promote the stable port within that context

Used across a runtime, deployment, language, or ownership boundary
→ expose a narrow public operation or versioned boundary contract
```

Moving a port must preserve its public identity so adapters do not change merely
because internal organization evolved.

Cross-context collaboration uses one of these explicit boundaries:

- a consumer-facing public application operation;
- an application port implemented by an app-level adapter;
- a versioned integration event or other boundary contract.

An app may coordinate presentation, navigation, or platform lifecycle across
several contexts. If a sequence makes a business decision, protects a
transaction, or defines durable process state, the owning context's application
layer coordinates it. Introduce a dedicated process coordinator with an
explicit owning context only after such a long-running business process is
accepted; the composition root still performs wiring only.

A Domain Event belongs to one domain and describes a business fact. An
Integration Event is a versioned, serializable boundary message. Application or
adapter code maps between them; they are never the same type.

Create a shared boundary contract only when independent consumers need the same
interoperability agreement. Never share Domain Models as transport schemas.

A published app's language-native function, method, or class API remains owned
by that app. Promote only the independently required serializable field and
message agreement to a boundary contract; do not move facade implementation,
context rules, or release orchestration into `contracts/`.

Promote a contract to `contracts/<contract>/` only when a second real consumer
can evolve, deploy, compile, or be owned independently and still requires the
same versioned serializable agreement. Tests, fixtures, and multiple adapters
inside one app do not count as independent consumers. Promotion moves only the
wire schema, compatibility policy, and their verification; Domain Models,
ports, adapters, and business orchestration remain with their owners. The
contract document records its owner, consumer evidence, versioning and
compatibility policy, generation or publication path, Checks, and Code map.

## 8. Evolution and delayed abstraction

Begin with the smallest structure that expresses accepted behavior. Split or
promote a concept only when semantics demand it, such as:

- identity or lifecycle becomes independent;
- multiple values acquire meaningful behavior;
- a business fact or policy is named;
- concepts have different invariants or test scenarios;
- a second consumer proves a shared capability;
- the current public surface can no longer remain clear.

File size, anticipated reuse, symmetry, and a desire to complete a pattern are
not sufficient triggers.

Use these current-need triggers:

| Need observed now | Add | Do not add yet |
| --- | --- | --- |
| An independently operated runtime or product-facing delivery boundary | `apps/<app>/` and `docs/apps/<app>.md` | A generic app base, one app per handler, or a cross-app package |
| One externally supported artifact exposes product-specific use cases | A published delivery app with app-native artifact compatibility gates | A technical package, root facade area, or a two-consumer requirement |
| A published surface composes several contexts | Delivery translation and read composition in one app; rules and commands in their context owners | A facade-owned business decision, transaction, or durable process |
| Independent consumers require a serialized published shape | A boundary contract plus app-owned mapping and language-native API | Facade implementation or Domain Models in the contract |
| Several function handlers share one operated lifecycle | One app with several inbound handlers and one documented artifact boundary | One app per handler, trigger, route, or provider resource |
| A function entrypoint gains independent release or operating control | A separate app with its own deployment description and native artifact gate | A provider-named root bucket or an import from another app |
| Several function apps need the same business behavior | Compile the owning context's public surface into each declared artifact as appropriate | Duplicating the Domain Model or turning the context into a service only for reuse |
| A scheduled or finite workload has an independent operating lifecycle | One runtime app with its trigger adapters, composition, and recovery policy | One app per schedule, handler, run mode, or technical step |
| A workload needs a restart position that has no business meaning | An app-local versioned checkpoint adapter and native recovery tests | A domain cursor, root checkpoint area, or generic recovery package |
| Progress changes business eligibility, obligations, results, or audit facts | State and coordination in the owning context | Treating business progress as an operational checkpoint |
| Distinct business language, rules, or ownership | `contexts/<context>/` and `docs/contexts/<context>.md` | Empty tactical-pattern directories |
| A role has not reached its technology profile's grouping trigger | One implementation unit per behavior with its adjacent test | A subgroup or one ownership boundary per behavior |
| A role reaches its technology profile's grouping trigger | The smallest accepted role or business-capability group, moved atomically with tests, public surfaces, docs, and dependencies | Automatic CQRS, generic service catalogs, or one group per behavior |
| One feature needs an outbound capability | A port beside that feature | A shared port catalog |
| A second feature in one context needs the same stable port | Promote the port within that context | A repository-wide shared port |
| An adapter must persist and reconstruct encapsulated domain state | A narrow context-owned snapshot mapping surface | Snapshots, mappers, or mapping directories for every entity or database |
| Provider-record translation outgrows a private adapter detail under the current technology profile | App-owned technical translation inside the persistence-adapter boundary | Business rules in technical translation or a repository-wide mapper owner |
| Runtime wiring gains several dependencies or needs reusable test startup | An app-owned composition boundary with a thin native entrypoint | Business flow or request handling in composition |
| A versioned boundary has independent consumers | A contract at the narrowest common owner | Shared Domain Models |
| Two independently runnable apps need the same stable technical implementation | An internally qualified `packages/<technical-capability>/` and its document | Cross-app imports, duplicated adapters, or a generic `shared` directory |
| At least two independent consumers, including one outside the repository, need the same non-business implementation and supported public artifact | An externally or jointly qualified technical package with `distribution.json` | A top-level package for one consumer, business rules in an SDK, or a release command in root verification |
| A native layout needs a one-off mapping to a logical role | Document the mapping in the component Code map | A reusable technology profile |
| A second component proves the same mapping and checks | A reusable technology profile | A profile that changes core dependency rules |
| Distinct scenarios repeat the same creation or migration workflow | A reviewed generator or agent Skill | Automation inferred from one scenario |

Do not create a directory, port, contract, event, service, shared package,
technology profile, generator, or agent Skill without a current use. A reusable
automation mechanism additionally requires a repeated, stable workflow with
known inputs, decisions, outputs, failure modes, and verification.

Generated changes support a dry run, reject conflicts, are idempotent, update
code and documentation as one consistent planned change, leave no partial result
on failure, and finish by running the relevant checks.

The scenario-to-template promotion protocol is defined in
[`evolution.md`](evolution.md).

## 9. Verification

- Domain unit tests stay with domain behavior and run without I/O or technical
  mocks.
- Application unit tests stay with a feature and use simple fake outbound
  ports.
- Adapter integration tests verify an app's technical edge against the real
  mechanism or its authoritative test environment.
- App end-to-end tests verify complete paths from an owned delivery or
  presentation boundary.
- Integration tests do not duplicate application use-case tests.
- A fixture stays beside its only consumer and is promoted only after a second
  real consumer appears.
- Non-deterministic quality evaluations are separated from deterministic
  correctness tests.

Each component makes the native claims appropriate to its delivery shape. An
isolated function artifact proves its declared dependency closure; a published
business artifact proves its documented consumer surface; a restartable
workload proves its failure and recovery semantics as one component-owned
scenario. A green gate proves only the exercised claim. Remote deployment,
consumer independence, semantic ownership, release authority, and operational
policy remain review, release-system, or provider responsibilities as
applicable.

Each real app, context, activated boundary contract, and activated technical
package owns at least one machine-discoverable native gate. Configuration
sources, merge and replacement behavior, ordering, prerequisites, execution,
configuration-integrity guarantees, specialized artifact protocols, and their
limits are defined only by the
[component check protocol](component-checks.md). Governance tests under
`tools/` belong to the root; product tests belong to their owning component
gate. A technology profile may extract reusable dependency, build, test,
formatting, or platform checks only after a second component proves the mapping
and cannot weaken core rules.

## 10. Documentation and decisions

Documentation records intent, ownership, boundaries, navigation, and durable
decisions; it does not restate implementation.

- Every `apps/<app>/` has exactly one `docs/apps/<app>.md`.
- Every `contexts/<context>/` has exactly one
  `docs/contexts/<context>.md`.
- If `contracts/` exists, every `contracts/<contract>/` has exactly one
  `docs/contracts/<contract>.md`; the whole area remains absent until its
  creation trigger is met.
- If `packages/` exists, every `packages/<technical-capability>/` has exactly
  one `docs/packages/<technical-capability>.md`; the whole area remains absent
  until an internal, external, or combined qualification trigger is met. Each
  package declares at least two independent current consumers through existing
  app-document links, external consumer evidence, or both. External evidence
  follows the `distribution.json` protocol in section 6.
- An activated optional area and its documentation area each have a navigation
  README and at least one real component. Remove both areas when they would
  otherwise be empty.
- Each component document maintains a Code map linking logical roles, features,
  effects, and checks to current paths.
- Each component document has a Checks section linking every active
  configuration source: `package.json` for the Bun default, `checks.json` for an
  explicit manifest, and both when explicit gates extend the default. It
  records runtime, platform, or environment assumptions
  without duplicating commands.
- `docs/index.md` lists the current components and knowledge entrypoints.
- Context documents own business-term definitions. `docs/glossary.md` indexes
  accepted terms and records cross-context distinctions.
- A durable decision records changes to ownership boundaries, dependency
  direction, shared contracts, reusable profiles, public surfaces, technology
  defaults, verification or governance protocols, delivery policy, or approved
  exceptions.

Relative documentation links and Code map paths must resolve. Executable checks
enforce structural rules where a deterministic check is possible.
