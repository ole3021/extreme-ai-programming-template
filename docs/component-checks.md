# Component check protocol

Every real app, context, activated boundary contract, and activated technical
package owns a machine-discoverable native correctness gate. A normal
Bun/TypeScript component declares a non-empty `package.json#scripts.check`; the
root normalizes it to `bun run check` in that component. This is the smallest
default and lets the component decide whether its aggregate includes type
checking, tests, build, linting, or other delivery evidence.

`checks.json` is optional. Add it only when the component needs separately
visible gates, another working directory or toolchain, or explicit platform and
environment prerequisites. The component document links every source
contributing a normalized gate from `## Checks`: `package.json` when its default
is active, `checks.json` for explicit gates, and both when explicit gates extend
the default. It explains assumptions without copying commands.

The root protocol normalizes both forms to argv-based checks. It invokes
explicit manifest argv directly and never constructs a shell command. The
default `bun run check` intentionally delegates the contents of the aggregate
script to Bun's native package-script semantics.

## Default and merge behavior

| Component source | Normalized checks |
| --- | --- |
| Non-empty `package.json#scripts.check`, no `checks.json` | One `check` gate with `bun run check` |
| Default script plus explicit checks with other IDs | Default `check` plus the explicit gates |
| Default script plus an explicit check with ID `check` | The explicit `check` replaces the default; remaining explicit gates are retained |
| No default script, valid `checks.json` | The explicit manifest is the complete plan |
| Neither source | Configuration failure; no component gate runs |

Merge behavior determines the set of normalized gates, not their execution
order. List, dry-run, and run modes order the complete normalized plan by stable
qualified ID (`<component-root>:<check-id>`). Manifest array position is not an
ordering contract, and gates must not depend on output from an earlier gate.

If `package.json` exists, it must be regular, strict JSON. A declared
`scripts.check` must be a non-empty string even when an explicit manifest also
exists; malformed configuration is not silently ignored. Duplicate JSON keys
in either source fail validation.

## Optional manifest version 1

```json
{
  "schemaVersion": 1,
  "checks": [
    {
      "id": "verify",
      "argv": ["native-tool", "verify"],
      "cwd": ".",
      "requires": {
        "platforms": ["linux"],
        "env": ["REQUIRED_VARIABLE"]
      },
      "onMissingTool": "fail"
    }
  ]
}
```

| Field | Rule |
| --- | --- |
| `schemaVersion` | Exactly `1` |
| `checks` | Non-empty array with unique checks |
| `id` | Portable kebab-case identifier, unique inside the component |
| `argv` | Non-empty argv array; no shell expansion or command string |
| `cwd` | Required portable path relative to the component root; it may reach another directory only while remaining inside the repository and contains no control characters |
| `requires.platforms` | Optional process-platform allowlist: `aix`, `android`, `darwin`, `freebsd`, `linux`, `openbsd`, `sunos`, or `win32` |
| `requires.env` | Optional names of required inherited environment variables; values and secrets never enter the manifest |
| `onMissingTool` | Version 1 accepts only `"fail"` |

Unknown fields, missing or empty manifest fields, absolute working directories,
repository escapes, empty arguments, control characters in working directories,
NUL characters in argv, invalid environment names, and duplicate identifiers
or JSON object keys are manifest-validation failures. No command runs when a
manifest is invalid.

Arguments are visible in list and dry-run output. Never place credentials or
other secrets in `argv`; pass them through externally managed environment
variables and declare only their names in `requires.env`.

Package scripts and manifests are executable repository configuration. Review
`bun doctor --list` and `bun doctor --dry-run` before the first full check of an
unfamiliar repository. The runner never inserts an implicit shell between
itself and the declared argv.

## Root commands

```sh
bun doctor --list
bun doctor --dry-run
bun doctor --json
bun doctor
```

- `doctor --list` diagnoses the repository, validates component check sources,
  merges their normalized plans, and prints registered argv without executing
  component tools.
- `doctor --dry-run` diagnoses the repository, validates every working
  directory, determines platform
  applicability, then preflights environment and tools for applicable gates. It
  prints `RUN`, `SKIP`, or `BLOCKED` and exits non-zero when a gate is blocked.
- `doctor --json` performs the same read-only diagnosis and emits a structured
  report for agents and other tooling; it does not execute component gates.
- `doctor` without a mode is the authoritative full entrypoint. It diagnoses
  and validates the repository, preflights all gates, runs root TypeScript and
  Biome checks plus governance-tool tests, records the normalized configuration
  plan, then executes applicable component gates sequentially in stable
  qualified-ID order. Before and after each gate, it reloads and replans the
  full set; an observable configuration change blocks the run instead of
  accepting stale or replaced declarations. `bun run check` remains a
  compatibility alias for the same full path.

A platform mismatch is an explicit `SKIP`, not a silent success. A run containing
one or more skips reports `PARTIAL verification`; it proves only the applicable
gates on that host. A compatible verification host must execute every skipped
gate before delivery. The empty template supplies no CI workflow; a real
project chooses delivery automation only after its host and release constraints
are known.
For a valid normalized check, a missing on-disk working directory, missing or
empty required environment value, or unresolved executable is `BLOCKED` during
preflight.
An executed gate's non-zero exit code stops the sequence and is propagated.
Component gates must not rewrite their `package.json` or `checks.json`, or
invalidate another gate's working directory, executable, or prerequisites
during the same run. The runner's integrity guarantee covers the gate
configuration contributed by `package.json` and `checks.json`, including the
normalized argv, working directories, and declared prerequisites. It does not
fingerprint a script, executable, source file, generated artifact, or transitive
input referenced by that configuration; component-native tests and review own
those implementation-integrity claims.

## External technical-package compatibility

An external or jointly qualified technical package lists one or more
`compatibilityCheckIds` in its `distribution.json`. Every identifier resolves
to a normalized check owned by that package. The root structure check validates
the reference; the normal root runner executes the gate without introducing a
separate release path.

A referenced compatibility gate deterministically creates or inspects the final
candidate artifact, loads it from a disposable clean-room consumer through only
documented public exports, rejects repository-relative imports, deep imports,
workspace-only links, and undeclared dependencies, and enforces the package's
current support policy. One check may cover all of those responsibilities, or
several checks may divide them. A root check never publishes, changes registry
state, rotates credentials, or mutates a consumer system. Actual publication
remains an explicit release workflow outside repository verification.

The root can prove that compatible gates are registered and run. It cannot
prove that declared consumers are independent, that external evidence is
current, or that a compatibility policy is appropriate; those remain review
and native-test responsibilities.

## Published business-delivery compatibility

An app that distributes a business-facing artifact registers an app-native
compatibility gate as an explicit `checks.json` entry. The gate creates the exact
candidate, installs or loads it in a unique disposable consumer through only
documented public exports, rejects repository-relative imports, deep imports,
workspace-only links, and undeclared dependencies, exercises the current
language-native API and promoted serializable contracts, and removes its
output. It never publishes or mutates a registry or consumer system.

Unlike optional technical-package qualification, creating an app does not
depend on counting two reuse consumers, so this protocol adds no app-level
`distribution.json`. The app document records the artifact identity, current
consumer evidence, release authority, support and deprecation policy, and gate
assumptions. Add a strict app distribution manifest only after another scenario
proves stable cross-ecosystem fields and a deterministic decision that Markdown
plus native gates cannot enforce.

The root runner proves only that the registered gate exits successfully. It
cannot prove that the artifact is business-facing, that a facade contains no
cross-context business decision, that external consumers are independent, or
that release and support evidence is current. Those remain semantic review and
release-system responsibilities.

## Stateful recovery gates

A restartable workload registers its crash-and-recovery verification as one
self-contained app-native check. The check creates a unique clean state area,
injects and observes the intended failure, restarts within the same harness,
asserts business state and owned effects, waits for every child process, and
removes disposable state. It does not depend on output left by another check or
by an earlier run.

Do not model crash, restart, or replay as root-level check dependencies. The
runner stops on the first non-zero exit, deliberately has no cross-gate state
transfer, and does not retry a failed gate. It waits for the direct process; the
native harness remains responsible for awaiting and terminating every child it
starts. A root success proves that the registered harness exited successfully,
not that its recovery assertions were complete or semantically adequate.

## Isolated function artifact gates

An app that claims an independently deployable function artifact registers a
component-native artifact gate. In a unique disposable stage, it makes only the
app and its declared `workspace:*` component closure and external dependencies
available through public exports; sibling app source is absent. It builds the
final candidate, runs that candidate outside the source workspace in a fresh
supported runtime, exercises the declared handlers or composition paths
relevant to the claim, waits for child processes, and removes the stage and
outputs.

For several handlers grouped into one app, the gate also demonstrates that the
claimed handlers are delivered by the same candidate or atomic artifact set.
The native ecosystem decides how to install locked external dependencies and
how to represent a clean runtime without concealing repository-relative or
workspace-only imports. A platform-specific gate may be skipped only through
the normal explicit platform rule and remains partial verification until run on
a compatible host.

The root runner can prove that the gate is registered and exited successfully.
It cannot infer whether two handlers truly share an operating lifecycle or
certify remote deployment, permissions, secrets, network initialization,
latency, traffic shifting, artifact provenance, or warm-instance concurrency.
Those claims require review and provider-native or operational evidence.

## Deliberate limits

Repository tests are reserved for governance code under `tools/`. Product and
component tests run only through the owning component gate, avoiding double
execution or accidental ownership by the root control plane.

Version 1 has no shell strings, injected environment values, optional
missing-tool behavior, dependency graph, parallel execution, filtering, cache,
retry, timeout, publication action, or technology profile. Add one of those
capabilities only after a repeated real workflow proves its semantics and
failure policy.
