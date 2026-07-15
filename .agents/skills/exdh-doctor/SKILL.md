---
name: exdh-doctor
description: Diagnose or fully verify an ExDH Bun/TypeScript repository by interpreting its deterministic Doctor v2 output. Use when the user invokes $exdh-doctor, asks for project health, needs diagnostics explained, or requests delivery-readiness verification. Default to read-only diagnose; never repair files or evolve architecture.
---

# ExDH Doctor

Interpret repository Doctor; never duplicate its checks or change files. The
deterministic engine lives independently at `.exdh/doctor` and is exposed by
the root `bun doctor` entrypoint.

## Load

1. Read `AGENTS.md`, `ExDH.json`, Core
   [configuration](../exdh-core/references/exdh-config.md),
   [shared protocol](../exdh-core/references/core-contracts.md),
   [Health contracts](../exdh-core/references/health-contracts.md), and
   [Preflight](../exdh-core/references/core-map.md).
2. Read [Health workflow](references/health-workflow.md).
3. Preserve the dirty worktree; never clean, stage, overwrite, format, install,
   or repair it.

## Modes

- `diagnose` is default and runs `bun doctor --json` only.
- `verify` runs full `bun doctor` only when explicitly requested.
- There is no repair mode. `aiFixable` is classification, not authority.

Require ExDH configuration schema 3, then consume Doctor JSON schema 2 exactly.
Use its diagnostics, `projectMap`,
`decisionRecords`, and checks; never recreate deterministic evaluators. Read
Domain facts only when needed to interpret an observation.

Return a concise outcome, Core Protocol v2 `HealthReport`, optional
`EvolutionBrief`, and a prompt rendered from that brief. Never choose an
architecture or automatically invoke Feature or Evolve.
