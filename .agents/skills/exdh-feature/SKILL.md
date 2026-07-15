---
name: exdh-feature
description: Expand a short product request into a Core Protocol v2 FeatureContract, obtain one semantic confirmation, and deliver the smallest verified vertical slice in an ExDH Bun/TypeScript project. Use for adding, changing, or repairing product behavior. Do not use for health-only diagnosis, speculative abstraction, Core changes, or standalone restructuring.
---

# ExDH Feature

Deliver one confirmed, text-first vertical slice with bounded evidence.

## Load

1. Before confirmation, read `AGENTS.md`, `ExDH.json`, and Core
   [configuration](../exdh-core/references/exdh-config.md),
   [shared protocol](../exdh-core/references/core-contracts.md),
   [Feature contracts](../exdh-core/references/feature-contracts.md),
   [Preflight](../exdh-core/references/core-map.md),
   [Domain Model protocol](../exdh-core/references/domain-model-protocol.md),
   and [Feature workflow](references/feature-workflow.md).
2. Load [project ownership](../exdh-core/references/project-model.md) and
   [component lifecycle](../exdh-core/references/component-lifecycle.md) only
   when ownership or activation is in scope.
3. After confirmation and before physical edits, read the
   [Bun/TypeScript profile](../exdh-core/references/bun-typescript-profile.md).
4. When the request concerns a published artifact, hosted function, worker,
   schedule, replay, or restartable workload, also read Core
   [delivery-shape ownership](../exdh-core/references/delivery-shapes.md).
5. Run Core Preflight. Stop on configuration schema other than 3, a Core
   handoff schema other than 2, unresolved ownership, missing business meaning,
   or unsafe dirty overlap.

## Deliver

1. Expand the request into a draft `FeatureContract`.
2. Obtain one semantic confirmation before mutation. An explicit request to
   implement an already complete approved contract counts as confirmation.
3. Update `domain/model.md` or an existing directly linked fragment before
   executable behavior. Feature cannot introduce a Domain split.
4. Implement one coherent vertical slice, including affected exports,
   dependencies, adapters, intent READMEs, checks, and evidence.
5. Run affected gates, Doctor list/dry-run/full verification, and the smallest
   runtime path required by the accepted claim.
6. Return task-local `FeatureContract`, `DeliveryEvidence`, and only
   evidence-backed `PressureCandidate` objects.

## Boundaries

- Never persist a routine Feature Contract or review as product truth.
- Do not infer business meaning, independent consumers, compatibility, or
  migration authority.
- Do not create a shared abstraction, Contract, Package, profile, generator, or
  Domain fragment merely because one Feature exists. Contract activation still
  requires confirmed independently evolving participants and the Core trigger.
- Do not modify Core or automatically invoke Evolve.
- Treat every platform skip as partial evidence.
