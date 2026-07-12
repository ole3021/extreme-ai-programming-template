# Context documents

Create one document named `<context>.md` for every `contexts/<context>/`
directory. The document captures business intent and navigation without
restating implementation.
Activate the component with the checklist in
[`contexts/README.md`](../../contexts/README.md).

Each context document contains only sections that have current content:

- status and purpose;
- authoritative definitions for the ubiquitous language owned by the context;
- mapping from logical surfaces to native packages, modules, or targets;
- the workspace package identity, public exports, and declared component
  dependencies when the context participates in the Bun workspace;
- accepted features and business rules;
- public surface and relationships to other contexts;
- application ports, state changes, events, and external effects;
- when applicable, the owned duplicate-delivery, idempotency or fencing
  semantics, durable business progress, explicit business cutoffs, and audit
  facts used by scheduled or replayed workloads;
- a Checks section linking to `package.json` for the default aggregate gate,
  `checks.json` for explicit gates, and both when explicit gates extend the
  default, plus relevant runtime, platform, or environment assumptions;
- a Code map linking to current paths.

Record a context-owned snapshot mapping surface only when a real adapter must
persist and reconstruct encapsulated state. It is not a required context layer.

The repository check rejects missing and orphaned context documents.
