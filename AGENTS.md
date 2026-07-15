# Agent entrypoint

Before changing this repository:

1. Read the schema-v3 `ExDH.json`, then require Core Protocol v2 and the
   Bun/TypeScript profile from the repository Skills.
2. Read the applicable repository Skill under `.agents/skills/`: use
   `exdh-feature` for product behavior, `exdh-doctor` for health interpretation,
   and `exdh-evolve` for accepted structural pressure. Use `exdh-core` to learn
   or route the method.
3. Run `bun doctor --map` to discover current components, public surfaces,
   dependencies, Domain Model entrypoints, and native checks.
4. For every affected context, read `contexts/<context>/domain/model.md` and
   every Domain fragment it directly links before reading implementation code.
5. Read an affected app or contract's colocated `README.md` only for current
   operational-boundary or compatibility intent that cannot be derived from
   manifests and code.

Preserve existing user changes. When business meaning changes, update the
Domain Model and receive the semantic confirmation required by ExDH Feature
before changing executable behavior. Do not create a second business truth in
feature notes, review files, contracts, or delivery documentation.

Apps own their delivery routes, matching, transport policy, and status mapping.
Activate a Boundary Contract only for the smallest serializable messages needed
by confirmed independent participants, unless a public HTTP protocol has been
explicitly confirmed. Keep non-standard tracked root entries absent or declare
their repository-wide purpose in `.exdh/root-ownership.json`.

After changing files, run the affected native checks and root `bun doctor`.
Report every platform skip as partial evidence.
