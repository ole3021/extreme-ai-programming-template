# Application-shape adaptation guide

This guide records how the current architecture has responded to different
application delivery shapes. It is a routing and validation ledger, not a second source of
architecture rules; ownership and dependency decisions remain authoritative in
[`architecture.md`](architecture.md).

The pressure-tested shapes use the repository's Bun/TypeScript defaults when
their platform permits it; Expo, React, service, and worker mappings are
described in [`technology.md`](technology.md). A framework choice does not
change the ownership result in this ledger.

## Status meanings

- **Pressure-tested**: exercised in a disposable multi-component workspace with
  real native gates; only the generalized conclusion entered the template.
- **Mapped**: the current rules give a plausible owner, but that shape has not
  yet received a dedicated disposable pressure test.
- **Deferred**: an unresolved ownership, release, or verification question must
  be tested before the template claims support or adds automation.

Status describes structural evidence, not certification of a framework,
provider, operating system, or deployment platform.

## Ownership routing

| Observed need | Narrowest current owner | Expansion trigger |
| --- | --- | --- |
| An executable, deployable, or platform-hosted delivery unit | `apps/<app>/` | A real independent runtime, delivery boundary, or operated lifecycle exists |
| Business language, rules, state transitions, or use cases | `contexts/<context>/` | A distinct semantic or ownership boundary is accepted |
| A serializable agreement shared across an independent boundary | `contracts/<contract>/` | Independent consumers require one versioned wire agreement |
| One app's delivery or provider implementation | The owning app | Keep it local while there is one real app consumer |
| The same stable technical implementation needed by two runnable apps | `packages/<technical-capability>/` | Current call sites in both apps and identical technical semantics are evidenced; extraction connects both atomically |
| The same non-business implementation needed by at least two independent consumers, including one outside the repository | `packages/<technical-capability>/` plus `distribution.json` | Current external integration evidence, a stable artifact identity, and clean-room compatibility gates are registered |

Native packages, modules, targets, and libraries remain inside their semantic
owner unless the corresponding promotion trigger is met. Physical compilation
units do not decide repository ownership.

## Delivery-shape coverage

| Delivery shape | Status | Current mapping | Remaining pressure |
| --- | --- | --- | --- |
| Native interactive client | Pressure-tested | One app owns platform lifecycle, presentation, resources, and adapters; business behavior stays in contexts | Platform-specific gates require a compatible host |
| Browser-hosted client | Pressure-tested | One app owns browser bootstrap, routing, rendering, and delivery adapters | Dependency enforcement remains component-native until another component proves a reusable profile |
| Request/response service | Pressure-tested | One app owns transport, composition, runtime configuration, and technical edges | Process contracts appear only across an independent boundary |
| Background worker | Pressure-tested | A separate app exists only for an independent lifecycle or deployment; business decisions remain in contexts | Delivery guarantees and replay policy need scenario-specific checks |
| Several apps consuming the same contexts | Pressure-tested | Apps compose context public surfaces; neither app nor context is duplicated per delivery channel | Native import rules must prevent deep imports |
| Several apps sharing one technical implementation | Pressure-tested | Promote only the smallest stable implementation to an optional technical package | Actual dependency enforcement remains ecosystem-specific |
| Command-line executable | Mapped | Treat an independently runnable command as an app | Needs a dedicated packaging, terminal-I/O, and release pressure test |
| Scheduled or batch execution | Pressure-tested | One independently operated workload is an app; schedules, replay entrypoints, and technical steps sharing its lifecycle remain inbound modes or internal stages | Process termination and storage-flush durability, distributed lease expiry, stale-worker fencing, event-time/watermark behavior, calendar policy, and multi-worker partition recovery remain scenario-specific |
| Independently deployed function | Pressure-tested | Group handlers that share one operated lifecycle; split independently controlled deployment units, keep provider edges in each app, and build each final artifact without sibling app source | Remote provider deployment, IAM, secrets, network initialization, latency, traffic shifting, provenance, multi-app infrastructure, and warm-instance concurrency remain platform-specific |
| Externally distributed non-business SDK | Pressure-tested | Use an externally or jointly qualified technical package; distribution format alone does not create another component kind | Registry authentication, provenance, signing, and multi-platform compatibility remain component-native concerns |
| Business-facing or aggregate published facade | Pressure-tested | Use a published delivery app for the independently released product surface; keep rules and processes in contexts, serialized agreements in contracts, and verify the exact artifact in clean consumers | Registry publication, signing, provenance, multi-language generation, long support windows, and direct single-context publication remain scenario-specific |
| Model-backed or non-deterministic runtime | Deferred | Deterministic orchestration still follows app/context rules | Evaluation ownership, model assets, prompt versions, and quality gates need a dedicated scenario |

## Cross-shape conclusions

- An independent deployment does not automatically create a bounded context.
- A new screen, route, handler, or queue consumer does not automatically create
  an app; lifecycle and delivery independence decide.
- A platform handler does not decide a function app boundary. The smallest set
  released, rolled back, configured, permissioned, scaled, operated, and retired
  together is one app; an entrypoint with independent control becomes another.
- Compiling one context public surface into several independently deployable
  artifacts duplicates bytes, not business ownership. It neither permits
  cross-app imports nor requires converting the context into a network service.
- Function artifact isolation follows the native protocol in
  [`component-checks.md`](component-checks.md#isolated-function-artifact-gates).
  Lifecycle grouping still requires review because generic checks cannot infer
  operational independence.
- Apps never import other apps. Shared behavior moves according to semantics:
  business behavior to a context, wire agreements to a contract, and proven
  non-business implementations to a technical package.
- Publication does not decide ownership. An executable remains an app, a pure
  versioned wire agreement remains a contract, and a non-business SDK remains
  a technical implementation. A single outside consumer stays with the
  narrowest current owner until a second independent consumer or a separately
  validated ownership lifecycle exists.
- An independently released artifact that exposes product-specific use cases is
  an app delivery surface even without a long-running process. Its artifact
  format does not make it a technical package, and its consumer-facing
  serializable shapes do not move implementation or business rules into a
  contract.
- A multi-context facade may translate and combine read or presentation results.
  A conditional command, transaction, or durable process across contexts needs
  an explicit context owner; a green facade test cannot establish semantic
  ownership.
- Published delivery compatibility follows the native protocol in
  [`component-checks.md`](component-checks.md#published-business-delivery-compatibility).
  App creation is triggered by an actual product delivery lifecycle, not the
  two-consumer reuse threshold used to qualify a technical package.
- A schedule, handler, replay mode, or processing step does not decide app
  ownership. Independent deployment and operating lifecycle decide; technical
  run state stays in the app while durable business progress stays in a
  context.
- A checkpoint and lease do not create exactly-once business behavior. The app
  advances only after durable effect confirmation and assumes redelivery across
  a non-atomic crash window; correctness remains with the effect owner.
- A context may serve several app shapes through one public surface. Delivery
  adapters translate each platform without duplicating the Domain Model.
- Platform `SKIP` results are partial evidence. Every applicable delivery shape
  still needs its native gate on a compatible verification host.

## Next useful pressure tests

The highest-value unresolved shapes are a model-backed application with
deterministic correctness gates separated from non-deterministic quality
evaluation, a command-line executable with packaging and release pressure, and
direct publication of one context surface without a separate delivery lifecycle.
Streaming event-time recovery, distributed lease fencing, and infrastructure
that spans several independently operated apps also remain outside current
evidence. Do not add their directories or automation until a disposable
scenario resolves the open ownership questions.
