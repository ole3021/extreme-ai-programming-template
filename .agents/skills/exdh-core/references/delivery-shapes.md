# Delivery-shape ownership

Delivery technology and packaging do not decide ownership. Use this reference
only when a Feature or explanation involves a published artifact,
platform-hosted function, scheduled process, worker, replay, or restartable
workload.

## Published business-facing artifacts

An independently versioned, supported, deprecated, and retired artifact that
exposes product use cases is an App delivery boundary even without a
long-running process. It owns consumer-facing translation, composition,
packaging, its language-native API, release and support policy, compatibility,
and delivery evidence. The Technical Package two-consumer threshold does not
apply to this product surface.

Keep packaging with a Context only when the artifact is exactly that Context's
native public surface and has the same owner and lifecycle. Activate an App
when a distinct delivery translation or lifecycle appears, or when one surface
composes several Context public surfaces. A facade may translate and combine
independent presentation results but cannot make cross-Context business
decisions or own durable business progress.

The App's native gate verifies the exact final candidate from a disposable
consumer through supported public exports. Root Doctor never publishes,
changes a registry, or mutates a consumer system.

## Platform-hosted functions

A function, handler, trigger, route, provider project, or source bundle is not
automatically an App. The App is the smallest group controlled as one operated
lifecycle: artifact or atomic artifact set, release, rollback, runtime
configuration, permissions, scaling, failure policy, operating owner, and
retirement. Split only when one entrypoint gains genuinely independent control;
using the same provider, language, or Context neither merges nor separates
lifecycles.

The App owns handler adapters, composition, provider-facing deployment shape,
resources, environment translation, packaging, and runtime policy. Several Apps
may compile the same Context public surface without duplicating its semantic
ownership or turning it into a network service. Apps never import one another.

An isolated-artifact gate builds from declared dependencies and public exports,
excludes sibling App source, runs the final candidate in a fresh supported
runtime, and exercises every claimed handler. A local success does not prove
remote permissions, traffic behavior, provenance, or warm-instance concurrency.
Authoritative business state never relies on module globals or process reuse.

## Scheduled and restartable workloads

A schedule, trigger mode, handler, or processing stage is not automatically an
App. Scheduler, administrative, and manual-replay entrypoints remain modes of
one App while they share composition and operating policy. Activate or split an
App only for an independently controlled deployment, owner, permissions,
scaling, recovery, release, or retirement lifecycle.

Technical iteration, chunking, backoff, cursors, attempts, heartbeats,
checkpoints, and leases belong to the App when losing them changes only cost or
recovery position. Eligibility, obligation, allowed transitions, durable
business progress, externally visible results, and audit facts belong to the
Context. A business-significant time or replay mode is explicit Context input;
adapters do not bypass current public use cases.

An App-owned checkpoint is versioned, bound to the resumed input, and has an
explicit fail-closed or migration policy. Advance it only after the owned effect
is durably confirmed. If effect and checkpoint cannot commit atomically, assume
redelivery; the business owner defines idempotency, versioning, uniqueness,
fencing, compensation, or reconciliation. A lease improves liveness but does
not prove correctness, and ExDH never claims generic exactly-once delivery.

A recovery gate injects failure, restarts within one self-contained harness,
asserts business state and owned effects, waits for children, and removes its
disposable state. It cannot rely on another gate's output. Platform gaps remain
explicit `SKIP` or `BLOCKED` evidence.
