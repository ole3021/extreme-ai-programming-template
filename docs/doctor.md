# Repository Doctor

Doctor is the canonical diagnostic and verification front door for humans and
AI agents. It translates structure, documentation, component-gate, platform,
environment, and tool availability failures into stable rule codes with the
governing document and a scoped repair hint. Doctor itself does not create
components, rewrite configuration, install dependencies, format files, or
publish artifacts.

The authoritative full verification command is:

```sh
bun doctor
```

After diagnosis succeeds, it runs root type checking, Biome, governance tests,
and every applicable normalized component gate through the protocol in
[`component-checks.md`](component-checks.md). `bun run check` remains a
compatibility alias; new instructions use `bun doctor`.

## Read-only modes

```sh
bun doctor --list
bun doctor --dry-run
bun doctor --json
```

- `--list` validates repository structure and check configuration, then prints
  the normalized component gates in stable qualified-ID order without executing
  component tools.
- `--dry-run` also validates working directories and preflights applicable
  platform, environment, and executable prerequisites. It executes no component
  gate.
- `--json` emits schema version 1 with the command status, error and warning
  counts, diagnostics, and normalized check plan. It is intended for agent and
  tool consumption and executes no component gate.

All modes fail non-zero for an error. A platform mismatch is a warning and a
planned `skip`; it remains partial verification that must run on a compatible
host before delivery.

## Diagnostic contract

Each diagnostic identifies:

- a stable rule code and severity;
- the affected repository-relative path;
- the observed problem and governing invariant;
- a bounded repair direction and documentation links;
- whether the mechanical repair is classified as AI-fixable or requires
  semantic review.

`ai-fixable` is classification metadata, not permission to mutate the
repository automatically. An agent still reads the linked source of truth,
preserves current ownership, inspects affected code and tests, and proposes only
an in-scope change. Consumer independence, business boundaries, delivery
lifecycle, and exception approval always require review even when a nearby file
edit is mechanical.

JSON output uses schema version 1 with `command`, `ok`, `summary`,
`diagnostics`, and the normalized `checks` plan. Each diagnostic contains
`code`, `severity`, `path`, `message`, `title`, `explanation`, `repair`,
`documentation`, and `aiFixable`. New fields require a schema-version decision;
existing fields keep their meaning within version 1.

## Workspace diagnostics

Doctor applies the Bun/TypeScript physical mapping from
[`technology.md`](technology.md#bun-workspace-and-public-surfaces) through five
deterministic rule families:

| Code | Checked invariant |
| --- | --- |
| `WORKSPACE-001` | The root is a private coordinator with the exact governed workspace areas and one root `bun.lock`; workspace components do not own JavaScript lockfiles. |
| `WORKSPACE-002` | Every activated Bun/TypeScript component has a unique portable package name and an explicit valid `exports` declaration. An empty object is the valid declaration for no public entrypoint. |
| `WORKSPACE-003` | Direct workspace dependencies are declared by provider package name with `workspace:*` in every applicable dependency field; statically discovered workspace imports have a matching declaration. |
| `WORKSPACE-004` | Components neither consume the governance root nor an app, contexts and contracts do not consume technical packages, and technical-package dependencies are acyclic. |
| `WORKSPACE-005` | Declared export targets remain inside their owner, and statically discoverable JavaScript and TypeScript access neither escapes a component through filesystem paths, file URLs, or source links nor bypasses exported package subpaths. |

When Git metadata is available, source inspection uses tracked plus unignored
files, so ignored generated output is not mistaken for owned source while a
tracked generated file remains governed. Literal static imports, re-exports,
type imports, `require` calls, and dynamic imports are inspected. A native
component without `package.json` remains outside this Bun-package evaluator and
must provide equivalent evidence through its explicit native checks.

These rules do not prove lockfile freshness, external-package correctness,
dependency necessity, generated or computed imports, tool-specific path-alias
resolution, export-target existence, or the final artifact dependency closure.
The component type/build gates and, when a deliverable exists, its clean-room
artifact gate own that stronger evidence.

## Human and AI workflow

1. Run `bun doctor --json` for a machine-readable inventory or
   `bun doctor --dry-run` for a human-readable preflight.
2. Resolve errors in rule-code order by following each diagnostic's linked
   governing document. Do not silence a finding with a placeholder component,
   invented evidence, or a weaker gate.
3. Re-run the same read-only mode until diagnosis is clear.
4. Run `bun doctor` for root verification and applicable component gates.
5. Report every remaining platform skip and the compatible host still required.

Doctor is a repository maintenance interface, not a generator or another
architecture owner. New repair automation still requires the repeated-workflow
threshold in [`evolution.md`](evolution.md#5-automation-threshold). The empty
template intentionally supplies no CI workflow.

## Doctor framework

The implementation uses a thin `tools/doctor.ts` entrypoint and focused modules
under `tools/doctor/`:

1. evaluators inspect repository state and emit a stable rule code, path, and
   observed message;
2. the rule catalog attaches the invariant, repair boundary, documentation,
   and AI-fixability classification;
3. reporters render the same model as readable text or schema-versioned JSON;
4. the entrypoint delegates root verification and component-gate execution only
   after diagnosis and preflight succeed.

A deterministic rule is added only when repository state can decide its result.
Every new code needs positive and negative tests, catalog metadata, an owning
document, and repair guidance that cannot fabricate business meaning. Semantic
ownership and lifecycle decisions remain review boundaries.

The execution freeze covers configuration contributed by `package.json` and
`checks.json` plus the normalized plan. It deliberately does not fingerprint
scripts, executables, fixtures, artifacts, or transitive inputs. Stronger
artifact isolation belongs to an explicit component-native gate.
After all full-run gates finish, Doctor repeats repository diagnosis so a gate
cannot leave a newly invalid structure behind and still report success.

If the Doctor entry module itself cannot load, `bun run check:structure` is the
minimal recovery command for locating a missing or invalid governance
entrypoint. It is not a substitute for a successful full Doctor run.
