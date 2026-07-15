---
name: exdh-core
description: Explain and route the ExDH method for this template and compatible Bun/TypeScript projects. Use only when the user explicitly invokes $exdh-core or asks to learn ExDH ownership, dependency, Domain Model, component activation, evidence, or workflow routing. Do not use for feature implementation, health repair, or product restructuring.
---

# ExDH Core

Explain the method and route work. Never implement, repair, verify, or
restructure product code.

## Load the method

1. Read the applicable `AGENTS.md`, `ExDH.json`,
   [configuration](references/exdh-config.md),
   [Preflight and routing](references/core-map.md), and
   [shared protocol](references/core-contracts.md). Stop on incompatibility.
2. For a structured handoff, load only its family:
   [Feature](references/feature-contracts.md),
   [Health](references/health-contracts.md), or
   [Evolution](references/evolution-contracts.md).
3. Load only topic-specific references:
   - [Project model](references/project-model.md) for ownership and dependencies;
   - [Component lifecycle](references/component-lifecycle.md) for activation and
     delayed structure;
   - [Bun/TypeScript profile](references/bun-typescript-profile.md) for physical
     layout and verification;
   - [Domain Model protocol](references/domain-model-protocol.md) for business
     truth and controlled fragments;
   - [Delivery-shape ownership](references/delivery-shapes.md) only for
     published artifacts, hosted functions, workers, schedules, replay, or
     restartable workloads;
   - [Disposable scenario testing](references/scenario-testing.md) only when
     pressure-testing this template with temporary projects.
4. Use `bun doctor --map` or Doctor JSON for current project facts. Read an
   affected Context's Domain Model before explaining its product behavior.

## Explain and route

- Explain in the user's language; separate reusable rules from project facts.
- Route product behavior to `$exdh-feature`, health interpretation to
  `$exdh-doctor`, and evidenced product restructuring to `$exdh-evolve`.
- Explain each component's trigger and non-trigger. Preserve confirmation for
  meaning, ownership, compatibility, migration, and evolution.

## Boundaries

- Do not act as a subroutine. Other Skills run Core Preflight directly.
- Do not infer missing business meaning, independent consumers, or operating
  lifecycle.
- Require Core Protocol schema version 2. Reject incompatible handoffs rather
  than translating them silently.

Return scope, facts read, constraints, explanation, and route.
