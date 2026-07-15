---
name: exdh-evolve
description: Evaluate evidenced product structural pressure and evolve a current ExDH project through a confirmed Core Protocol v2 EvolutionContract. Use when the user explicitly invokes $exdh-evolve with ownership, dependency, public-surface, Domain Model readability, or repeated structural pressure. Never modify Core, template governance, Doctor, profiles, generators, or Skills.
---

# ExDH Evolve

Restructure only from current evidence while preserving accepted behavior.

## Load

1. Read `AGENTS.md`, `ExDH.json`, Core
   [configuration](../exdh-core/references/exdh-config.md),
   [shared protocol](../exdh-core/references/core-contracts.md),
   [Evolution contracts](../exdh-core/references/evolution-contracts.md),
   [Feature evidence contracts](../exdh-core/references/feature-contracts.md),
   [Preflight](../exdh-core/references/core-map.md),
   [project model](../exdh-core/references/project-model.md),
   [component lifecycle](../exdh-core/references/component-lifecycle.md), and
   [Domain Model protocol](../exdh-core/references/domain-model-protocol.md).
2. Read [Health contracts](../exdh-core/references/health-contracts.md) only
   when consuming an `EvolutionBrief`.
3. Read [Evolution workflow](references/evolution-workflow.md).
4. Run Core Preflight and stop on protected scope, configuration schema other
   than 3, a Core handoff schema other than 2, unresolved ownership, or unsafe
   dirty overlap.

## Evolve

1. Re-read project facts behind the request, `PressureCandidate`, or
   `EvolutionBrief`; a suggested solution is not evidence.
2. Classify each candidate accepted, deferred, or rejected.
3. Draft an `EvolutionContract` covering preservation, ownership, public
   surfaces, migration, rollback, protected scope, and verification.
4. Obtain one human confirmation and apply only accepted decisions.
5. Move affected product text, code, tests, exports, dependencies, adapters,
   manifests, checks, and intent records atomically.
6. Persist a `DecisionRecord` only for a confirmed boundary, compatibility,
   migration, or architecture decision.
7. Verify all preservation and delivery claims and return Delivery Evidence.

## Boundaries

- Size, count, age, symmetry, anticipated reuse, or one failure triggers
  inspection only.
- A Domain split requires repeated stable readability or rule-organization
  evidence and must preserve the single `model.md` entrypoint.
- Route business-meaning changes back to Feature.
- Never modify `.agents/skills`, `AGENTS.md`, ExDH configuration,
  `.exdh/doctor`, template governance, profiles, or generators. Emit a
  task-local Core Pressure Proposal instead.
- Never begin another evolution round automatically.
