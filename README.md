# Extreme AI Programming Template

[中文说明](README_ZH_CN.md)

A Bun- and TypeScript-first empty project template for human and AI iterative
development. It keeps product ownership small, delivers features vertically,
and delays new structure until current evidence requires it.

## Start here

```sh
bun install
bun doctor --map
bun doctor --dry-run
bun doctor
```

`bun doctor` is the deterministic verification entrypoint. `bun run check` is
its compatibility alias. Use `bun doctor --json` for the structured report and
`bun doctor --explain <RULE_CODE>` for one rule's repair boundary.

`ExDH.json` contains only the configuration that can vary per project: its
schema version and Domain prose language. Doctor's checked-in implementation is
an internal ExDH control plane under `.exdh/doctor/`; people, CI, and Skills use
it only through `bun doctor`.

Repository-scoped workflows live in `.agents/skills/`:

- `$exdh-core` explains and routes the ExDH method.
- `$exdh-feature` confirms and delivers one product behavior.
- `$exdh-doctor` interprets Doctor output without repairing files.
- `$exdh-evolve` reorganizes a product only after accepted structural pressure.

## Sources of truth

| Knowledge | Authoritative source |
| --- | --- |
| Current business meaning | `contexts/<context>/domain/model.md` and its directly linked fragments |
| Current components, dependencies, exports, and checks | Directories, manifests, code, and `bun doctor --map` |
| Reusable architecture and workflow rules | Versioned ExDH Skills and Core Protocol |
| Accepted structural and compatibility decisions | `.exdh/decisions/*.json` |

An activated Context starts with one Domain Model containing Goal and
boundaries, Language, Business rules, Scenarios, and an Implementation map.
Read it before code and update it first when business meaning changes. Domain
fragments are added only through the controlled split protocol in ExDH Evolve;
`model.md` remains their only discovery entrypoint.

Apps and boundary contracts may keep a short colocated `README.md` for intent
that code cannot reliably reveal, such as why an independently operated
boundary exists or which compatibility policy applies. Do not hand-maintain
dependency lists, Code maps, check commands, or copies of business rules there;
Doctor derives the mechanical project map.

Boundary contracts normally share only the smallest serializable messages.
Apps keep their delivery routes and transport implementation. Standard root
entries need no inventory; a genuine non-standard tracked entry is declared
only when needed in `.exdh/root-ownership.json`.

The empty template intentionally contains no product component, generated
framework project, example business behavior, or CI workflow. Create an app,
Context, contract, or technical package only when the relevant ExDH activation
rule has a current owner and evidence.
