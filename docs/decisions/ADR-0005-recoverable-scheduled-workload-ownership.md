# ADR-0005: Recoverable scheduled workload ownership

**Status:** Accepted

## Context

A disposable pressure workspace exercised one independently operated finite
workload through both scheduler and manual-replay entrypoints. The runtime used
an app-owned checkpoint, overlap lock, storage adapters, and structured run
events while one bounded context owned business calculation, durable result
identity, and duplicate-delivery semantics.

Native gates injected a failure before business persistence and a failure after
business commit but before checkpoint advance. They then restarted the workload
and exercised duplicate scheduling, replay, overlap rejection, corrupt and
future checkpoint versions, input-source mismatch, and operational events. The
root runner executed the complete app and context gates successfully.

The existing adaptation guide mapped scheduled work to an app but did not yet
define app grouping, technical checkpoint versus business progress, crash-window
correctness, or the verification boundary.

## Decision

- A scheduled or finite workload is a runtime app only when it has an
  independently operated lifecycle. Different schedules, trigger modes,
  handlers, or technical stages do not create apps when deployment, composition,
  permissions, scaling, recovery, release, and retirement remain shared.
- Scheduler, administrative, and manual-replay entrypoints are inbound adapters
  of that app. Replay invokes the same context public surfaces and current
  invariants as ordinary delivery.
- The app owns technical iteration and run state: cursors, offsets, partitions,
  attempts, checkpoint serialization, retry timing, leases, and operational
  telemetry. A context owns state that changes business eligibility,
  obligations, allowed transitions, external results, or audit facts.
- A technical checkpoint advances only after the effect owner confirms durable
  success. When effect and checkpoint are not one atomic commit, redelivery is
  expected. The effect owner supplies the required idempotency, version check,
  uniqueness, fencing, compensation, or reconciliation.
- Locks and leases are app-level liveness and overlap mechanisms. They do not by
  themselves prove business uniqueness, particularly after expiry or a stale
  worker.
- Checkpoints are versioned and bound to the input identity they resume.
  Corrupt, unsupported, or mismatched state fails closed or follows an explicit
  migration; it never silently restarts at zero.
- Scheduling time, timezone, and observed trigger time belong to the app. A
  cutoff or calendar value affecting a business decision is passed explicitly
  to the context, whose domain never reads the system clock directly.
- App observability contains technical run, attempt, cursor, partition,
  checkpoint, lease, log, metric, and trace data. Business audit facts remain
  context-owned.
- A restartability gate is one self-contained native scenario in fresh
  disposable state. It owns fault injection, restart, duplicate and overlap
  execution, checkpoint compatibility, result and effect inspection, and
  cleanup. Root checks neither retry it nor coordinate mutable state between
  separate gates.
- No `jobs/`, `workflows/`, `pipelines/`, `schedulers/`, or `checkpoints/`
  top-level product owner is introduced. External formats and technical
  implementations follow the existing contract and package promotion rules.

## Consequences

- The empty template gains no new directory or product component.
- Workload grouping follows ownership and operations instead of cron syntax or
  diagram steps. A stage becomes a separate app only when its lifecycle becomes
  independently operable.
- App and context tests jointly cover recovery responsibilities: the app verifies
  injected failure windows, its persistence adapter, restart, checkpoint, and
  overlap behavior; the context verifies business identity and sequential
  duplicate-delivery semantics. Review still decides whether progress is a
  business fact and whether every owned effect is covered.
- The stack-neutral root guard can reject an unregistered product-style root,
  but a plausible manifest purpose can still conceal product code. The root
  registry proves declaration shape, not semantic ownership; review remains
  mandatory.
- Structure checks can accept one app per step because filesystem shape cannot
  prove lifecycle independence. The component Code map and architecture review
  must justify grouping.
- Context-native dependency gates can reject a technical checkpoint that imports
  filesystem or runtime APIs into domain code. They cannot decide whether a
  particular progress value has business meaning; that remains a semantic
  review.
- No `checks.json` retry, expected-failure, dependency, or checkpoint fields are
  added. Such declarations would not prove recovery and could hide flaky or
  stateful tests.
- No scheduled-workload generator, workflow DSL, or agent Skill is added. One
  pressure scenario has not proven stable reusable inputs, migrations, or
  failure policy.
- The pressure evidence uses deterministic in-process fault injection, one file
  lock, explicit source identity, and structured events. It does not certify
  process termination, power-loss or filesystem-flush durability, checkpoint
  migration, stale-worker concurrency, or the semantic completeness of
  telemetry fields.
- Distributed lease expiry, stale-worker fencing, event time, watermarks, late
  arrival, timezone and daylight-saving behavior, calendar policy, historical
  replay, multi-worker partitioning, and distributed transactions remain
  deferred until dedicated scenarios prove their boundaries.

## Rejected alternatives

- One app per schedule, handler, or processing step: replaces a shared lifecycle
  with speculative cross-app protocols and duplicated recovery policy.
- A root jobs, workflows, or pipelines area: categorizes execution style rather
  than semantic ownership.
- Put every checkpoint in the domain: leaks cursor formats and runtime recovery
  mechanisms into business code when the state has no business meaning.
- Treat a lease as exactly-once correctness: stale workers and non-atomic effect
  boundaries still permit duplicate execution.
- Advance the checkpoint before durable effect confirmation: can lose work after
  a crash.
- Let replay bypass the context public surface: bypasses current business
  invariants and creates a second implementation of business behavior.
- Split crash and restart across root gates: the root stops on failure and has
  no state-transfer contract; leftover state would make the result order-
  dependent.
- Add a generic checkpoint, retry, lease, or observability package after one
  workload: no second independently runnable app has proven identical technical
  semantics.
