# Extreme AI Programming Template

这是一个以领域文档驱动人机协作、使用 Bun + TypeScript 维护仓库并允许 App 自主选择运行时的项目模板。

人负责使用自然语言完成领域建模、业务决策、架构边界和验收标准；AI 在这些已确认约束下完成局部设计、编码、测试与保持语义不变的重构。

## 项目地图

```text
.
├── contexts/            # 按业务边界组织规格、实现、Adapter 与测试
├── apps/                # Runtime App 与 Distribution App 等最终交付单元
├── platform/            # 无业务语义的基础设施与平台能力
├── packages/            # 供生产组件源码复用的业务中立能力
├── tooling/             # 仓库内部开发、CI、检查、迁移与生成工具
├── skills/              # 结构规则与项目 Skills 的唯一可编辑真源
├── docs/                # 面向人的导航与项目说明
├── exdh.json            # Context 文档语言与开发语言配置
├── package.json         # Bun Workspace 协调器
├── bun.lock             # Bun Workspace 唯一依赖锁文件
├── tsconfig.json        # 组件继承的 TypeScript 公共选项
└── AGENTS.md            # AI 工作约束
```

完整的规范目录树、依赖方向、命名和规模演进规则以 [ExDH Core](skills/exdh-core/SKILL.md) 及其 [项目目录结构 Reference](skills/exdh-core/references/project-structure.md) 为唯一真源。[项目目录结构导航](docs/project-structure.md) 只提供面向人的入口。

## 一套结构，按需激活

小型、中型和大型项目遵循同一套目录语义和依赖方向，区别只在于实际激活的槽位数量：

- 小型项目只创建当前功能需要的 Context、规格、Adapter、Platform 能力、Package、Tooling 和 App。
- 中型项目在出现新的运行入口、外部集成或独立业务边界时，在规定槽位内增加目录。
- 大型项目继续按 Context 和 Platform 能力拆分独立 Workspace 包，不另造第二套结构。

不得为了目录对称创建空层级。项目增长时，应把既有代码增量重构到规范位置，而不是在根目录增加 `common`、`misc`、`utils` 或新的平行架构。

## 核心职责

- `contexts/<context-name>/`：一个业务边界的唯一所有者；同时拥有业务规格、领域与用例实现、Ports、技术 Adapter 和分层测试。
- `platform/`：提供数据库、消息、缓存、LLM、可观测性、安全、配置及测试等无业务语义能力。
- `apps/<app-name>/`：直接面向外部、拥有独立安装、版本、发布和兼容生命周期的最终交付单元；既可运行，也可为数据或资源型发布包。
- `packages/<package-name>/`：供仓库生产组件复用的业务中立源码能力。
- `tooling/<tool-name>/`：只供仓库开发、CI、检查、迁移和生成使用，不成为生产依赖。
- `skills/`：Skill 内容与结构规则的唯一可编辑真源；发布组装不能取代它，Agent 发现目录只允许使用相对符号链接。
- `docs/`：保存面向人的导航和项目说明，不复制 Skill 规则。

## Bun Workspace

根 Workspace 发现以下位置中实际存在且拥有 `package.json` 的组件：

- `contexts/*`
- `apps/*`
- `packages/*`
- `tooling/*`
- `platform/infrastructure/*/*`
- `platform/observability/*`
- `platform/security/*`
- `platform/configuration/*`
- `platform/testing/*`

每个实际加入 Bun Workspace 的组件拥有自己的 `package.json` 和检查脚本，共享根 `bun.lock`。包含 TypeScript 源码或检查的组件再增加薄 `tsconfig.json`，继承根公共选项并用自己的 `include` 限制编译范围。

## Bun 工具链与 App 运行时

本模板使用 Bun 完成仓库依赖安装、Workspace 协调、内部工具、测试、类型检查和构建。模板自身对外发布的可执行工具与 JavaScript 工具包以 Node.js 为目标运行时，不要求消费者安装 Bun。

`apps/<app-name>/` 不受 Node.js 或 Bun 运行时限制。模板支持生成 Web、Mobile、Node.js、Bun、Python 或其他形态的 App；用户负责安装该 App 额外需要的运行时、SDK、包管理器和依赖。App 在自己的 README 与生态清单中声明源码结构、安装、构建、启动和原生检查。完整边界见 [工具链与运行时配置](skills/exdh-core/references/toolchain-and-runtime.md)。

## 配置

项目使用精确小写文件名 `exdh.json`：

```json
{
  "schemaVersion": 1,
  "context": {
    "language": "zh-CN",
    "developmentLanguage": "ts"
  }
}
```

`context.language` 只支持 `en` 和 `zh-CN`；第一版 `context.developmentLanguage` 只支持 `ts`。验收步骤关键字 `Scenario`、`Given`、`And`、`When`、`Then` 始终使用英文。

## 工作方式

1. 人先确认 Context 边界、词汇、Domain Model、Use Case、Port、Event 和验收 Scenario。
2. AI 先读取 [ExDH Core](skills/exdh-core/SKILL.md) 中适用的结构规则，再从 Context 的 `README.md` 读取 `context.md`、`glossary.md` 和相关 `specs/`。
3. AI 按 Skill 中的依赖规则实现 `src/`、Adapter、App 组装和分层测试。
4. 每个 Scenario 使用相同稳定 ID 编写 Acceptance Test。
5. 业务语义变化先修改规格并由人确认，再修改实现。

## 常用检查

```sh
bun install --frozen-lockfile
bun run typecheck
bun run test
bun run check
```

使用根 Workspace 聚合脚本，不要用会扫描整个仓库的裸 `bun test` 代替 `bun run test`。未加入 Bun Workspace 的 App 还必须使用其 README 和生态清单声明的原生命令单独验证。

`backup/` 是被忽略的只读迁移参考；`.temp/` 只用于临时工作。两者都不属于正式项目、Workspace、测试、发布物或规则真源。
