# Bun/TypeScript profile v1

## Workspace

The root is a private Bun coordinator. It owns workspace membership, one
`bun.lock`, pinned governance TypeScript and Biome, and the Doctor runtime at
`.exdh/doctor`; it owns no product source and is never a component dependency.

An activated Bun/TypeScript App, Context, Contract, or qualified Package has:

- a unique portable `package.json#name`;
- explicit `exports` for every supported public entrypoint (an empty object is
  valid when none exists);
- a non-empty component-owned `scripts.check`, unless a complete valid native
  `checks.json` replaces the default;
- only its required dependencies.

Give every activated component this `tsconfig.json` baseline:

```json
{
  "compilerOptions": {
    "lib": ["ESNext"],
    "target": "ESNext",
    "module": "Preserve",
    "moduleDetection": "force",
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "types": ["bun"]
  },
  "include": ["src/**/*.ts"]
}
```

Add only evidence-required component options. A component that owns TSX adds
`"jsx": "react-jsx"` and `src/**/*.tsx`; do not weaken the baseline to make a
failing dependency or source file disappear. Keep component typechecking in its
native gate, normally before its component tests, so root governance
typechecking does not stand in for product evidence.

Cross-component dependencies use `workspace:*` and package public exports.
Repository-relative cross-component imports, undeclared workspace access,
component lockfiles, root-package imports, and deep imports are invalid.

## Native gates

`package.json#scripts.check` becomes the default `bun run check` gate.
`checks.json` may extend it with other IDs or replace it with an explicit
`check` ID. Explicit commands are argv arrays with repository-contained working
directories and declared platform/environment prerequisites. Platform mismatch
is `SKIP` and therefore partial evidence; missing applicable prerequisites are
`BLOCKED`.

Use `bun doctor --list`, then `--dry-run`, then full `bun doctor`. Root tests
govern the ExDH control plane only; product tests run through their owning
component gate.

## Restricted environments

When the default temporary or Bun cache directory is not writable, create
ignored repository-local `.exdh-local/tmp` and `.exdh-local/bun-cache`
directories and set `TMPDIR` and `BUN_INSTALL_CACHE_DIR` for the affected Bun
command. Do not redirect generated state into a tracked component.

```sh
mkdir -p .exdh-local/tmp .exdh-local/bun-cache
TMPDIR="$PWD/.exdh-local/tmp" \
  BUN_INSTALL_CACHE_DIR="$PWD/.exdh-local/bun-cache" \
  bun install --lockfile-only
```

If workspace manifests changed, first synchronize only the committed root
lockfile with `bun install --lockfile-only`. This does not materialize
`node_modules` and is not install evidence. Run `bun install
--frozen-lockfile` with the same local temp/cache settings only when dependencies
or workspace links must be materialized. If the frozen install cannot use the
available cache or network, report the gate as blocked; do not rewrite versions
or omit the lockfile to make it pass.

## Physical evolution

Create only the native role needed by the first accepted behavior. Keep one
behavior per implementation file with any owner-required test adjacent. Add the
smallest cohesive subgroup only after repeated peers make the flat role unclear;
do not create CQRS, service catalogs, or one directory per behavior by symmetry.

Keep initial runtime wiring in the native entrypoint. Extract `boot.ts` only
when several dependencies or reusable startup make composition clearer;
`boot.ts` wires and returns lifecycle controls but owns no business flow.

Create a Context snapshot only when an adapter must reconstruct encapsulated
state. Create an App-owned provider mapper only for non-trivial or repeated
translation. Database selection alone triggers neither.

## Root governance

Product source belongs to component owners. Generic root `src`, `shared`,
`services`, `test`, and `tests` buckets are forbidden. Doctor owns the standard
root allowlist; Git-ignored local output is not project architecture.

Any other tracked direct root entry requires optional
`.exdh/root-ownership.json` with schema 1 and one non-empty-purpose declaration
per entry:

```json
{
  "schemaVersion": 1,
  "entries": [
    { "path": "Dockerfile", "kind": "file", "purpose": "Root container build" }
  ]
}
```

Each `path` is one portable direct-root segment and `kind` is `"file"` or
`"directory"`. Do not register standard, ignored, nested, missing,
type-mismatched, case-colliding, non-portable, or symbolic-link entries. Omit
the file when no exception exists; an empty registry is invalid. `.exdh/`
contains only Doctor, optional Decision Records, and this optional registry.
Component roots appear only when current content requires them.
