# Apps

`apps/` 是最终交付单元的容器，包括 Runtime App 与 Distribution App。判断边界取决于是否直接面向外部、是否拥有独立安装、版本、发布和兼容生命周期，而不只取决于能否被打包发布。

规范真源：

- [目录与 App 形态](../skills/exdh-core/references/project-structure.md#app-内部职责)
- [源码依赖、构建输入与外部安装](../skills/exdh-core/references/dependency-rules.md#app-依赖)
- [命名约定](../skills/exdh-core/references/naming-conventions.md#app-命名)
- [激活与演进](../skills/exdh-core/references/project-evolution.md)
- [工具链与运行时配置](../skills/exdh-core/references/toolchain-and-runtime.md)

每个 App 自主选择 Web、Mobile、Node.js、Bun、Python 或其他运行时、框架、依赖与源码结构。用户负责安装额外运行时和依赖；App 在自己的 README 与生态清单中声明安装、构建、启动、检查和交付方式。具有兼容 `package.json` 的 App 可以加入根 Bun Workspace，其他 App 使用自己的清单、锁文件和原生检查。若本页与 `exdh-core` 冲突，以 Skill References 为准。
