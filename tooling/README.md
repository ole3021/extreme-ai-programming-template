# Tooling

`tooling/` 是只供本仓库开发、CI、检查、迁移和生成使用的内部工具容器，可以使用 Bun 执行。Tooling 不参与生产运行时，App、Context、Platform 和 Package 的生产源码不得依赖它。生成 App 时必须遵守该 App 声明的目标运行时；只有模板自身对外发布的可执行工具和 JavaScript 工具包固定面向 Node.js。

规范真源：

- [目录与职责](../skills/exdh-core/references/project-structure.md#tooling)
- [依赖规则](../skills/exdh-core/references/dependency-rules.md#tooling-依赖)
- [命名约定](../skills/exdh-core/references/naming-conventions.md#tooling-命名)
- [激活与演进](../skills/exdh-core/references/project-evolution.md)
- [工具链与运行时配置](../skills/exdh-core/references/toolchain-and-runtime.md)

具体工具须先确认输入、输出、消费者和边界；确认后的生成器或激活自动化不受全局禁令限制。若本页与 `exdh-core` 冲突，以 Skill 为准。
