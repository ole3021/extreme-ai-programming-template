# Application delivery units

This directory intentionally contains no application component in the template.
Create `apps/<app>/` only for a real independently operated runtime or
product-facing delivery boundary. The app owns its applicable composition,
delivery or presentation adapters, technical implementations, lifecycle, and
app-level verification; business rules remain in bounded contexts.

## Activation checklist

Use this checklist when the first accepted behavior requires an app:

1. Confirm the independently operated runtime or product-delivery lifecycle and
   choose one stable kebab-case `<app>` identity. Do not create an app for a
   screen, handler, framework, shared utility, or speculative delivery channel.
2. Create `apps/<app>/` with the first real entrypoint or behavior and its test.
   Add only the role directories required by that behavior; never copy an empty
   app skeleton or create placeholder adapters, resources, or mappers.
3. For Bun/TypeScript, add a uniquely named workspace `package.json`, explicit
   public `exports`, and a component-owned `scripts.check`. Declare every
   allowed cross-component dependency with `workspace:*` and import only public
   exports. Add `checks.json` only for a current extension or replacement need.
4. Create `docs/apps/<app>.md` in the same change. Record purpose, delivery and
   lifecycle ownership, native layout, consumed public surfaces, technical
   edges, assumptions, a Checks section linking every contributing check
   source, and a Code map containing only paths that now exist.
5. Replace `None` in the Applications section of `docs/index.md` with a link to
   the new app document. Update other owner documents only where the activation
   creates a real relationship or public-surface dependency.
6. Keep ordinary app files inside the component. If activation genuinely adds
   a new repository-wide root entry, follow `docs/root-entries.md` and update
   `root-entries.json`; `apps/<app>/` itself needs no root-entry declaration.
7. Run `bun doctor --list`, `bun doctor --dry-run`, and `bun doctor` at the
   repository root. Resolve blocked gates and report platform skips as partial
   verification.

Use this neutral Code map shape inside the app document. Replace every
placeholder with a real role and working Markdown link; omit unused rows.

```markdown
| Logical role or owned edge | Current path | Notes |
| --- | --- | --- |
| <entrypoint-or-public-surface> | <link-to-current-path> | <ownership-or-lifecycle-note> |
| <composition-or-adapter-role> | <link-to-current-path> | <consumed-public-surface> |
| <component-check-source> | <link-to-package-or-check-manifest> | <host-or-environment-assumption> |
```

New TypeScript apps use the workspace, Expo, React, command, bootstrap, and
file-evolution defaults in
[`docs/technology.md`](../docs/technology.md), selecting only the framework
parts required by their delivery shape. All apps preserve the ownership and
dependency rules in
[`docs/architecture.md`](../docs/architecture.md).

Never import another app's internals. When independent consumers need the same
stable technical implementation, use the qualification rules in
[`docs/architecture.md`](../docs/architecture.md#6-technical-packages); the
optional package area remains absent before that trigger.
