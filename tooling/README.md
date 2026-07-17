# Tooling

`tooling/` 是开发、检查、迁移和维护工具的容器。Tooling 不参与生产运行时，App、Context、Platform 和 Package 的生产代码不得依赖它。

规范真源：

- [目录与职责](../skills/exdh-core/references/project-structure.md#tooling)
- [依赖规则](../skills/exdh-core/references/dependency-rules.md#tooling-依赖)
- [命名约定](../skills/exdh-core/references/naming-conventions.md#tooling-命名)
- [激活与演进](../skills/exdh-core/references/project-evolution.md)

本阶段不预建依赖检查器、生成器或激活自动化。若本页与 `exdh-core` 冲突，以 Skill 为准。
