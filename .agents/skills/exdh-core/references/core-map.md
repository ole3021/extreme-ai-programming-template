# Core Preflight and routing

## Authority

Authority is scoped by concern rather than one global precedence list:

- applicable system, user, and nearest `AGENTS.md` instructions bound all work;
- Core Protocol and Core references own reusable workflow, ownership,
  dependency, activation, and evidence rules;
- the current Domain Model owns accepted business language, rules, and
  scenarios for its Context;
- Doctor, manifests, exports, dependencies, and code own current mechanical
  project facts;
- Decision Records explain reviewed history but never override a current
  source;
- Feature, Doctor, and Evolve references own their ordered execution steps
  inside those constraints.

Do not let one source claim another concern. Core cannot invent product
meaning, a Domain Model cannot reverse dependency rules, and Doctor cannot
convert observed code into accepted business intent. `ExDH.json` selects only
the supported Domain prose language; it never overrides business meaning,
semantic ownership, dependency direction, or native evidence.

## Core Preflight

Feature, Doctor, and Evolve execute these steps directly:

1. Find the repository root and inspect the dirty worktree without cleaning,
   reverting, staging, or overwriting it.
2. Read every applicable `AGENTS.md`.
3. Read `ExDH.json` and `exdh-config.md`. Require configuration schema 3. Core
   Protocol 2 and the Bun/TypeScript profile are fixed method requirements,
   not configuration fields.
4. Read shared `core-contracts.md` plus each directly linked contract family
   consumed by the workflow. Reject every handoff whose numeric
   `schemaVersion` is not `2`.
5. Run `bun doctor --json` when structured project discovery is required, or
   `bun doctor --map` for a human inventory. Treat `projectMap`, manifests, and
   code as current mechanical project facts.
6. Identify every affected App, Context, Contract, adapter, and qualified
   technical Package. Read their manifests, public surfaces, and native checks.
7. For each affected Context, read `contexts/<context>/domain/model.md` plus
   every Domain Markdown fragment it directly links. Follow its Implementation
   map to the smallest relevant code.
8. Read a colocated App or Contract `README.md` only when it records current
   operating-boundary or compatibility intent that cannot be derived.
9. Load the relevant Core reference for ownership, activation, technology, or
   Domain Model rules. Do not search for a `docs/` governance tree.
10. Record protected paths, dirty overlap, required confirmation, applicable
    gates, platform requirements, and missing evidence. Stop rather than infer
    missing semantics or authority.

Keep the Preflight result task-local. It is not another persisted contract.

## Scope

ExDH v2 supports this empty template and projects created from it that retain:

- a valid `ExDH.json`;
- repository-scoped ExDH Skills and Core Protocol v2;
- the deterministic Doctor at `.exdh/doctor` exposed through `bun doctor`;
- the Bun/TypeScript technology profile;
- Context business truth rooted at `domain/model.md`.

Do not retrofit unrelated repositories. Leave migration to a future
`exdh-adopt` workflow.

## Workflow routing

| Request | Route | Boundary |
| --- | --- | --- |
| Add, change, or repair product behavior | `$exdh-feature` | Confirm meaning once and deliver one vertical slice |
| Diagnose health or verify delivery readiness | `$exdh-doctor` | Interpret deterministic Doctor; never repair |
| Reorganize current product structure from evidence | `$exdh-evolve` | Confirm an Evolution Contract; preserve behavior |
| Explain concepts or choose a route | `$exdh-core` | Explain only |
| Adopt an unrelated repository | Unsupported | Do not imitate adoption |
| Change Core, Doctor, profile, template, generator, or Skills | Manual Core review | Product Evolve cannot apply it |

No workflow starts another automatically. A candidate or brief is evidence for
an explicit later invocation, not an approved continuation.

## Human confirmation

Require confirmation before accepting or changing:

- Domain language, rules, rejection behavior, or business boundaries;
- component ownership or activation;
- public compatibility, migration, retirement, or rollback policy;
- an Evolution Contract;
- destructive, external, security-sensitive, or materially costly effects.

Do not add confirmation for reversible implementation details inside an already
confirmed semantic boundary.
