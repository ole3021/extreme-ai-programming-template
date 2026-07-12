# Architecture decisions

Record a durable Architecture Decision Record when a change affects an
ownership boundary, dependency direction, public surface, shared contract,
technology default, verification or governance protocol, delivery policy,
reusable profile, or an intentional exception to `docs/architecture.md`.

Use sequential names such as `ADR-0001-short-title.md`. Each record states the
status, context, decision, consequences, and affected boundaries. Routine
feature implementation does not require an ADR.

## Records

- [ADR-0001: Machine-readable component checks](ADR-0001-component-check-protocol.md)
  — Accepted; amended by ADR-0008 and ADR-0009
- [ADR-0002: Optional shared technical packages](ADR-0002-optional-technical-packages.md)
  — Accepted; extended by ADR-0004 and amended by ADR-0008 and ADR-0009
- [ADR-0003: Explicit repository-root entries](ADR-0003-explicit-root-entries.md)
  — Accepted
- [ADR-0004: External qualification for technical packages](ADR-0004-external-technical-package-qualification.md)
  — Accepted; its deferred business-facing facade role was resolved by ADR-0007
- [ADR-0005: Recoverable scheduled workload ownership](ADR-0005-recoverable-scheduled-workload-ownership.md)
  — Accepted
- [ADR-0006: Function deployment grouping and artifact isolation](ADR-0006-function-deployment-grouping-and-artifact-isolation.md)
  — Accepted
- [ADR-0007: Published business-facade ownership](ADR-0007-published-business-facade-ownership.md)
  — Accepted; resolves the business-facing facade role deferred by ADR-0004
- [ADR-0008: Bun and TypeScript default workflow](ADR-0008-bun-typescript-default-workflow.md)
  — Accepted; amended by ADR-0009
- [ADR-0009: Bun workspace and component activation](ADR-0009-workspace-and-component-activation.md)
  — Accepted; amends ADR-0001, ADR-0002, and ADR-0008
