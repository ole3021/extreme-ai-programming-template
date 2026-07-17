# Packages

`packages/` 是业务中立的生产运行时基础库容器。只在出现明确、真实的复用需求时创建具体 Package，不预建空包，也不建立 `common`、`shared` 或 `utils` 聚合桶。

规范真源：

- [目录与职责](../skills/exdh-core/references/project-structure.md#packages)
- [依赖规则](../skills/exdh-core/references/dependency-rules.md#package-依赖)
- [命名约定](../skills/exdh-core/references/naming-conventions.md#package-命名)
- [激活与演进](../skills/exdh-core/references/project-evolution.md)

若本页与 `exdh-core` 冲突，以 Skill 为准。
