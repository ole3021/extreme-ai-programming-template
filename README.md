# Extreme AI Programming Template

这是一个以领域文档驱动人机协作的 Bun + TypeScript 项目模板。

人负责使用自然语言完成领域建模、业务决策、架构边界和验收标准；AI 在这些已确认约束下完成局部设计、编码、测试与保持语义不变的重构。

## 项目地图

```text
.
├── contexts/            # 按业务边界组织规格、实现、Adapter 与测试
├── apps/                # API、Worker、Scheduler、MCP、CLI、Web 等运行入口
├── platform/            # 无业务语义的基础设施与平台能力
├── packages/            # 无具体业务模型的生产运行时基础库
├── tooling/             # 不进入生产依赖的开发与检查工具
├── skills/              # 结构规则与项目 Skills 的唯一可编辑真源
├── docs/                # 面向人的导航与项目说明
├── exdh.json            # Context 文档语言与开发语言配置
├── package.json         # Bun Workspace 协调器
├── bun.lock             # 全仓唯一依赖锁文件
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
- `apps/<app-name>/`：实现进程入口、启动、配置与组装，不重新定义业务规则。
- `packages/<package-name>/`：提供无具体业务模型的生产运行时基础能力。
- `tooling/<tool-name>/`：提供开发期检查与维护能力，不成为生产依赖。
- `skills/`：Skill 内容与结构规则的唯一真源；Agent 发现目录只允许使用相对符号链接。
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

每个实际组件拥有自己的 `package.json`、`tsconfig.json` 和检查脚本，共享根 `bun.lock`。根 `tsconfig.json` 只提供公共编译选项且不选择源码；组件必须用自己的 `include` 限制编译范围。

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

使用根 Workspace 聚合脚本，不要用会扫描整个仓库的裸 `bun test` 代替 `bun run test`。

`backup/` 是被忽略的只读迁移参考；`.temp/` 只用于临时工作。两者都不属于正式项目、Workspace、测试、发布物或规则真源。
