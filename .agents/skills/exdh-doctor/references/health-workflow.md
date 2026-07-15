# Health workflow

## Source contract

Treat sources in this order: instructions, valid ExDH configuration, Domain
Model business facts, Doctor v2 current project facts, Core Protocol, then AI
interpretation. Doctor decides deterministic findings; AI may explain but never
override or reproduce them.

| Mode | Command | Evidence boundary |
| --- | --- | --- |
| diagnose | `bun doctor --json` | Read-only diagnostics, project map, decision records, and planned gates |
| verify | `bun doctor` | Root verification and applicable gates that actually ran |

A nonzero JSON command with valid schema 2 is a valid failing diagnosis. If the
Doctor entrypoint at `.exdh/doctor` cannot load, report Doctor unavailable and
the command evidence. Do not run a second scanner or compatibility fallback.

## Consume schema v2

Preserve existing diagnostic fields without changing meaning. Use:

- `diagnostics` for stable rule findings and repair boundaries;
- `projectMap` for discovered components, Domain entrypoints, dependencies,
  exports, and check sources;
- `decisionRecords` for validated historical decisions, never current business
  truth;
- root ownership diagnostics for the optional
  `.exdh/root-ownership.json`, never as a replacement project map;
- `checks` for planned gates, not proof that they ran.

Do not follow a removed `docs/` link or add another deterministic scan. Use
`bun doctor --explain <RULE_CODE>` when a human explanation is needed.

## Classify observations

Create one evidence-backed observation per issue:

| Classification | Use when |
| --- | --- |
| local-defect | Code or configuration violates an existing rule without ownership change |
| environment-gap | Platform, executable, credential, service, or environment blocks evidence |
| architecture-pressure | Current product evidence shows ownership, dependency, public-surface, or repeated structural pressure |
| delivery-evidence-gap | A claimed behavior or artifact lacks required proof |
| unknown | Evidence cannot distinguish the above |

File count, one large model, one failure, or an anticipated consumer is not
architecture pressure. A recurrence key enables later comparison only.

Recommend Feature for a confirmed behavior defect, Evolve only for evidenced
product pressure, environment for prerequisite work, manual review for Core or
ambiguous ownership, and none for a complete diagnosis.

## Health Report and brief

Use the exact interfaces in Core
[`health-contracts.md`](../../exdh-core/references/health-contracts.md).

Build Core Protocol v2 `HealthReport` from observed command evidence. Diagnose
never claims gates ran. Verify distinguishes PASS, FAIL, BLOCKED, SKIP, and
missing evidence. Any platform skip makes delivery evidence partial.

Create `EvolutionBrief` only when another workflow has a useful bounded action.
Copy observations without strengthening them, name supported axes and blocked
claims, preserve Core constraints, and propose no target architecture. Core,
template, Doctor, profile, generator, or Skill pressure routes to manual review.

Render a natural-language handoff from the complete final object, never the
reverse. Rendering does not invoke the next workflow.

Always state that ExDH Doctor made no repository changes.
