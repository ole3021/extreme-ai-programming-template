# Extreme AI Programming Template

[English](README.md)

这是一个以 Extreme Programming + DDD + Hexagonal 结合的人与 AI 迭代开发空模板。它强调明确的产品所有权、纵向交付，以及在真实压力出现后再增加结构。

- **人机共创：** 人负责业务意图、边界与验收，AI 负责协助建模、实现并保持变更一致。
- **领域为本：** 以领域文档统一业务语言、规则与场景，并以此指导代码实现。
- **边界自治：** Context、App、Contract 与 Adapter 各有明确所有权和独立验证边界。
- **依赖向心：** 技术依赖应用端口，应用依赖领域，所有技术实现统一在 App 中组装。
- **垂直切片：** 每次只交付一条完整、可验证、可回退的端到端行为路径。
- **证据驱动：** 每项功能声明都要有与风险匹配的测试、检查或运行证据。
- **按需演进：** 不为未来预建结构，只在真实压力出现时进行最小重构。

## 开始使用

```sh
bun install
bun doctor --map
bun doctor --dry-run
bun doctor
```

`bun doctor` 是确定性验证入口，`bun run check` 是兼容别名。使用
`bun doctor --json` 获取结构化报告，使用
`bun doctor --explain <RULE_CODE>` 查看一条规则的解释和修复边界。

`ExDH.json` 只保留每个项目真正可变的配置：配置 schema 版本和 Domain
文字语言。Doctor 的实现位于内部控制面 `.exdh/doctor/`；人、CI 和 Skill
都只通过 `bun doctor` 使用它。

仓库内置四个 ExDH Skill：

- `$exdh-core`：解释并路由 ExDH 方法。
- `$exdh-feature`：确认并交付一个产品行为。
- `$exdh-doctor`：解释 Doctor 结果，不自动修复。
- `$exdh-evolve`：只在结构压力得到确认后组织产品项目。

## 唯一事实源

| 信息 | 权威来源 |
| --- | --- |
| 当前业务含义 | `contexts/<context>/domain/model.md` 及其直接链接片段 |
| 当前组件、依赖、导出和检查 | 目录、manifest、代码与 `bun doctor --map` |
| 可复用架构和工作流 | 版本化 ExDH Skill 与 Core Protocol |
| 已确认的结构和兼容性决定 | `.exdh/decisions/*.json` |

一个 Context 首先使用单个 Domain Model，固定包含“业务目标与边界、业务语言、业务规则、业务场景、实现映射”。修改业务含义时先修改文字模型，再修改代码。只有 ExDH Evolve 在重复且稳定的阅读或规则组织压力下才能拆分片段；`model.md` 始终是唯一发现入口。

App 和 Boundary Contract 可以在组件根保留极简 `README.md`，只说明无法从代码可靠推导的运行边界或兼容性意图。不要手工维护依赖表、Code map、检查命令或业务规则副本；机械项目地图由 Doctor 动态生成。

Boundary Contract 默认只共享独立参与者需要的最小可序列化消息；路由和
传输实现仍由 App 所有。标准根条目不需要清单，只有确实需要的非标准受
跟踪根条目才在 `.exdh/root-ownership.json` 中声明用途。

空模板不包含产品组件、框架生成项目、示例业务或 CI 工作流。只有当当前行为已经证明所有权和激活条件时，才创建 App、Context、Contract 或技术 Package。
