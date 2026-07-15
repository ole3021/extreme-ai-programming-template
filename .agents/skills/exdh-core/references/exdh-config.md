# ExDH configuration v3

Read the exact-case `ExDH.json` at the repository root before every workflow.
Version 3 has this complete shape:

```json
{
  "schemaVersion": 3,
  "domain": {
    "language": "en"
  }
}
```

Require exactly these fields and values. `domain.language` accepts `"en"` or
`"zh-CN"`. Missing files, duplicate or unknown keys, invalid JSON, unsupported
versions, or language values are invalid. Do not infer a fallback or silently
translate configuration v2.

The Domain Model entrypoint is fixed by Core Protocol at
`contexts/<context>/domain/model.md`; it is deliberately not configurable.

## Language behavior

`domain.language` controls new or materially rewritten Domain business prose
and Feature Contract semantic prose. It does not control TypeScript identifiers,
protocol keys, public wire fields, or the agent's conversational language.

| Value | Domain Model headings |
| --- | --- |
| `"en"` | `Goal and boundaries`, `Language`, `Business rules`, `Scenarios`, `Implementation map` |
| `"zh-CN"` | `业务目标与边界`, `业务语言`, `业务规则`, `业务场景`, `实现映射` |

Do not translate untouched business facts merely because configuration changes.
A language migration is a confirmed business-knowledge change.

## Fixed method facts

Core Protocol v2, the Bun/TypeScript profile, domain-first documentation,
intent-only component READMEs, `.exdh/doctor`, and `.exdh/decisions` are fixed
method rules rather than user configuration. The optional
`.exdh/root-ownership.json` records exceptional tracked root entries; it is not
an `ExDH.json` setting.

Core, Feature, and Evolve stop before mutation on invalid configuration. Doctor
may report the invalid configuration but must not invent or repair it.
