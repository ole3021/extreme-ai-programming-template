# Bounded contexts

This directory intentionally contains no bounded-context component in the
template. Create `contexts/<context>/` only when accepted business language,
rules, or ownership form a distinct boundary. A context owns its domain
behavior, application orchestration, ports, and controlled public surface; it
does not own delivery protocols or provider implementations.

## Activation checklist

Use this checklist when the first accepted business behavior requires a
context:

1. Confirm the distinct business language, rules, or ownership and choose one
   stable kebab-case `<context>` identity. Do not create a context for a screen,
   route, technical layer, framework, database, or speculative capability.
2. Create `contexts/<context>/` with the first real behavior and its adjacent
   test. Add the applicable role directory with that behavior, but do not
   precreate empty tactical-pattern, port, event, snapshot, or mapping
   directories.
3. For Bun/TypeScript, add a uniquely named workspace `package.json`, explicit
   public `exports`, and a component-owned `scripts.check`. Declare allowed
   workspace dependencies with `workspace:*`; consumers use only the context's
   exported surface. Add `checks.json` only for a current extension or
   replacement need.
4. Create `docs/contexts/<context>.md` in the same change. Record purpose,
   authoritative language, accepted features and rules, public surface,
   relationships, ports and effects, a Checks section linking every
   contributing check source, and a Code map containing only paths that now
   exist.
5. Add accepted terms to `docs/glossary.md` as links to their authoritative
   definitions in the context document. Record cross-context distinctions when
   the same word has different meanings.
6. Replace `None` in the Bounded contexts section of `docs/index.md` with a link
   to the new context document. If activation genuinely adds a repository-wide
   root entry, follow `docs/root-entries.md`; the normal context directory needs
   no root-entry declaration.
7. Run `bun doctor --list`, `bun doctor --dry-run`, and `bun doctor` at the
   repository root. Resolve blocked gates and report platform skips as partial
   verification.

Use this neutral Code map shape inside the context document. Replace every
placeholder with a real role and working Markdown link; omit unused rows.

```markdown
| Logical role or behavior | Current path | Public status |
| --- | --- | --- |
| <public-surface> | <link-to-current-path> | exported |
| <application-or-domain-behavior> | <link-to-current-path> | internal-or-exported |
| <component-check-source> | <link-to-package-or-check-manifest> | verification configuration |
```

New TypeScript contexts use the workspace, command, role-directory, subgroup,
and persistence-mapping defaults in
[`docs/technology.md`](../docs/technology.md). All contexts preserve the
ownership and dependency rules in
[`docs/architecture.md`](../docs/architecture.md).
