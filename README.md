# Extreme AI Programming Template

A Bun- and TypeScript-first project skeleton for human and AI collaborative
development. Its logical architecture remains framework-independent and
combines bounded contexts, ports and adapters, and evolutionary design inspired
by Extreme Programming.

The template intentionally contains no application delivery unit, bounded
context, boundary contract, technical package, or business behavior. Those
structures appear only when an accepted requirement creates a real need for
them.

## Start here

1. Read the [project map](docs/index.md).
2. Read the [architecture rules](docs/architecture.md).
3. Read the [technology defaults](docs/technology.md) before choosing a native
   layout or component commands.
4. Read the [evolution protocol](docs/evolution.md) before adding a component or
   extracting an abstraction.
5. Use the [application-shape adaptation guide](docs/adaptation.md) to see which
   delivery forms have been pressure-tested and which remain deliberately open.

Repository governance and normal components use Bun. Expo, React, and
Node.js-compatible frameworks remain native component choices rather than
architecture owners. A platform that needs another toolchain registers its
native checks explicitly.

Activated Bun/TypeScript components join one root workspace, declare
cross-component dependencies with `workspace:*`, expose intentional public
entrypoints, and own their aggregate check. The activation checklists live in
[`apps/README.md`](apps/README.md) and
[`contexts/README.md`](contexts/README.md); they create no placeholder product
structure in the empty template.

```sh
bun install
bun doctor
```

`bun run check` remains a compatibility alias for the same full verification
path.

Architecture rules live only in `docs/architecture.md`; this README is an
introduction, not a second source of truth. Physical defaults live in
`docs/technology.md`, and check execution semantics live in
`docs/component-checks.md`.
