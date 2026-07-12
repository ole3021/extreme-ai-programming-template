# Technology defaults

This repository is Bun- and TypeScript-first. The logical ownership and
dependency rules remain independent of frameworks, while new components use
these defaults unless a current platform requires an explicit native mapping.
This file is authoritative for the default physical workspace, file, and
toolchain mapping; it does not redefine logical ownership from
[`architecture.md`](architecture.md).

## Runtime and framework defaults

- Bun is the default package manager, workspace coordinator, script runner,
  test runner, and root governance runtime.
- TypeScript is the default implementation language.
- Mobile apps use Expo and its React Native conventions.
- Browser-facing apps use React and a current Node.js-compatible framework.
- Service and worker apps use a current Bun- or Node.js-compatible framework.
- A platform-native component may use another toolchain through `checks.json`;
  its document maps native paths and commands to the logical architecture.

Framework names and generated layouts do not create app or context boundaries.
The owning component keeps framework configuration and generated entrypoints.

## Bun workspace and public surfaces

The root package is a private workspace coordinator. It owns the workspace
membership, one root `bun.lock`, pinned language-tool dependencies, repository
Biome policy, governance-tool TypeScript configuration, and governance
commands; it owns no product source and is never imported by a component.

Every activated Bun/TypeScript app, context, boundary contract, or technical
package is a workspace package with:

- a unique, portable `package.json#name`;
- an explicit `exports` map for every supported public entrypoint;
- a component-owned `scripts.check` aggregate;
- only the dependencies required by that component.

A consumer declares another workspace component in its own `package.json`
using `workspace:*` and imports only the provider's package name or exported
subpaths. Repository-relative imports across component roots, undeclared
workspace access, deep imports around `exports`, and dependencies on the root
package are invalid. Apps never depend on another app; the logical dependency
rules still decide whether a valid dependency points to a context, contract, or
qualified technical package.

Doctor enforces the deterministic workspace declaration, lockfile, dependency
direction, package export, and statically discoverable import rules under the
`WORKSPACE-*` codes described in [`doctor.md`](doctor.md#workspace-diagnostics).
It does not replace component-native type, build, or artifact isolation gates.

Run `bun install` at the repository root so all workspace packages use the
single lockfile. A deliverable artifact gate stages the declared workspace and
external dependency closure and rejects output that succeeds only because the
source workspace exposes undeclared or non-exported files. A platform-native
component that cannot participate in the Bun package graph documents the native
module or target boundary and enforces the equivalent public-surface and
dependency rules through its explicit native checks.

## TypeScript and Biome baseline

The root pins TypeScript and Biome. `tsconfig.tools.json` defines strict,
no-emit verification for repository governance tools, while `biome.json`
defines repository-wide formatting, linting, and import organization. These
files coordinate tools but do not make the root a source owner.

An activated component adds the narrow TypeScript configuration its native
framework and public surface require, then records that mapping in its component
document. Do not make the governance-tools configuration a product base config;
extract a reusable component TypeScript profile only after a second component
proves the same mapping and checks.

Each component remains responsible for invoking every applicable type, format,
test, build, integration, or artifact check through its own `scripts.check` or
explicit manifest. Root verification aggregates component gates; it does not
infer delivery correctness from the presence of a root configuration or from
arbitrary package scripts.

The empty template intentionally defines no CI workflow. A real project adds a
delivery environment only when its supported hosts, credentials, release
authority, and platform coverage are known; that environment runs the same root
and component gates without becoming another architecture owner.

## Default component commands

By default, every Bun/TypeScript component has a `package.json` with a non-empty
`check` script. The script is the component's authoritative aggregate
correctness gate. This minimal profile uses executable commands and omits a
build until the component has a real deliverable:

```json
{
  "name": "@project/component",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "check": "bun run typecheck && bun test && bun run lint",
    "typecheck": "tsc --noEmit",
    "lint": "biome check ."
  }
}
```

Replace the neutral package name and export path with the component's accepted
identity and public surface. Only `check` is required by the repository
protocol. Add framework-native build, integration, or artifact commands to the
aggregate only when the component's current delivery claim requires them.
Commands that need a different platform, environment, working directory,
toolchain, or independently visible failure boundary use the optional
`checks.json` extension described in
[`component-checks.md`](component-checks.md).

## Runtime bootstrap

A runtime app uses these default file roles when wiring is large enough to
justify separate files:

- `main.ts` is the thinnest process or platform entrypoint. It invokes boot,
  translates terminal startup failure to an exit result, and owns process
  signal callbacks when the platform exposes them.
- `boot.ts` creates technical clients and adapters, creates context use cases,
  connects ports to implementations, creates delivery entrypoints, and returns
  the app lifecycle needed by `main.ts` or tests.

`boot.ts` contains no input validation, business decision, use-case sequence,
query, persistence mapping, or provider operation. A small app may keep its
initial wiring in `main.ts`; extract `boot.ts` when several dependencies or a
reusable test startup path make the boundary useful.

## Behavior layout and evolution

Create the applicable role directory with the first accepted behavior of that
role, and keep one implementation file per behavior with its test adjacent. Do
not precreate empty role directories, and do not create one directory per use
case, route, handler, command, or query.

```text
src/
└── application/
    ├── first-behavior.ts
    ├── first-behavior.test.ts
    ├── second-behavior.ts
    └── second-behavior.test.ts
```

The fourth peer behavior inside the same role directory triggers the smallest
subgroup for an accepted sub-role or business capability. The existing role
directory remains the ownership boundary; the trigger does not add another
architectural layer. Preserve one file per behavior inside the subgroup.
Examples of acceptable subgroup names are a real native sub-role or an accepted
business capability; a generic `services/` or one same-name directory per
behavior is not acceptable.

Move all affected behavior files, adjacent tests, public exports, Code map
links, and imports in one atomic change. An individual behavior may gain its own
directory earlier only when it already owns several current supporting
artifacts and the flat role layout has become unclear.

## Persistence mapping defaults

A context-owned snapshot is created only when a technical adapter must persist
and reconstruct encapsulated domain state through an approved public mapping
surface. A snapshot is not an HTTP DTO, database row, or shared Domain Model.

An app-owned row mapper is created only when an activated persistence adapter
must translate between provider records and the context-owned snapshot, and the
translation is non-trivial or used in more than one current path. Small one-use
translations remain private functions beside the adapter until that trigger.

Snapshot reconstruction validates context invariants. Row mapping converts
names and technical representations such as nulls, dates, enums, versions, and
provider scalar types; it makes no business decision.

These defaults amend the earlier Bun workflow in
[ADR-0008](decisions/ADR-0008-bun-typescript-default-workflow.md) and are recorded
in [ADR-0009](decisions/ADR-0009-workspace-and-component-activation.md).
