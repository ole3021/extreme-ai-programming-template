# Domain Model protocol

## Authority and entrypoint

Every activated Context owns one textual Domain Model rooted at:

```text
contexts/<context>/domain/model.md
```

It is the authoritative current source for accepted business meaning. Executable
Domain code enforces that meaning at runtime; a mismatch is a defect and neither
silently overrides the other. The model is not an HTTP contract, persistence
schema, generated-code input, roadmap, or substitute for executable evidence.

`README.md` and `goal.md` are not compatible entrypoints. A Feature Contract's
`intent.goal` describes one change; the Domain Model describes durable current
behavior.

## Required sections

The entrypoint contains five non-empty second-level sections in the configured
language:

| Role | English | Simplified Chinese |
| --- | --- | --- |
| Context purpose and exclusions | Goal and boundaries | 业务目标与边界 |
| Owned terms and distinctions | Language | 业务语言 |
| Decisions, invariants, permissions, failures, and outcomes | Business rules | 业务规则 |
| Success, rejection, and important edge examples | Scenarios | 业务场景 |
| Rule groups to smallest current code and evidence | Implementation map | 实现映射 |

Use the team's business language. Stable rule IDs help traceability but Core
does not prescribe a business naming scheme.

## Controlled fragments

Start with one `model.md`. Only Evolve may introduce fragments after repeated,
stable readability or rule-organization pressure is accepted. File length,
rule count, symmetry, or one Feature is not sufficient.

When fragments exist:

1. Keep all five sections in `model.md`.
2. Link every authoritative Markdown fragment directly from exactly one of
   those sections.
3. Keep fragments beneath the same `domain/` directory. Use portable
   kebab-case names and cohesive concerns such as `rules/lifecycle.md`.
4. Do not let a fragment link another Domain Markdown fragment. `model.md` is
   the only navigation layer.
5. Leave no orphan Markdown file below `domain/`.
6. State each fact in one place. The entrypoint may introduce a linked concern
   but must not restate its rules or scenarios.
7. Preserve meaning, rule identity, scenario coverage, and implementation
   traceability when splitting or recombining fragments.

The logical source remains one Domain Model even when its directly declared
physical fragments are several files.

## Implementation map

Map each current rule group to the smallest relevant implementation or evidence
inside the owning Context and outside the textual `domain/` directory. Links
must exist and remain inside `contexts/<context>/`; never reach another
Context's internals. Do not maintain a general code inventory here—Doctor owns
the mechanical project map.

## Change workflow

- Read `model.md` and all direct fragments before implementation.
- Change business text and scenarios before executable behavior when meaning
  changes.
- Let Feature update the single model or existing fragments; Feature cannot
  create a split.
- Let Evolve split or merge fragments only through a confirmed preservation
  contract.
- Keep Feature Contracts and delivery reports task-local. Persist only current
  business facts in the Domain Model and qualifying historical structural
  decisions in `.exdh/decisions`.
