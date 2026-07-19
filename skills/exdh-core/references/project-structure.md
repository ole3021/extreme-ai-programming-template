# 项目目录结构规范

本文是 ExDH 项目目录与文件职责的规范真源。目录树描述允许按需激活的语义槽位，不要求一次性创建全部目录。

## 目录

- [总原则](#总原则)
- [标准目录地图](#标准目录地图)
- [顶层目录职责](#顶层目录职责)
- [Context 内部职责](#context-内部职责)
- [App 内部职责](#app-内部职责)
- [Platform、Packages 与 Tooling](#platformpackages-与-tooling)
- [Skills 与 Agent 发现](#skills-与-agent-发现)
- [根文件与 Workspace](#根文件与-workspace)

## 总原则

- 小型、中型和大型项目使用同一套目录语义；规模只决定当前激活多少槽位。
- 不适用的目录可以不创建，不得用空目录、占位包或虚构业务补齐树形结构。
- 项目增长时，把已有职责增量重构到规定位置，不在根目录另建平行分层。
- 业务真源位于 Context 规格；结构规则真源位于本 Skill；项目真实关系按需位于 `contexts/context-map.md`。
- `backup/`、`.temp/`、缓存、生成物和 Agent 发现目录不属于正式项目结构。

依赖方向见 [依赖规则](dependency-rules.md)，名称与后缀见 [命名约定](naming-conventions.md)，增长与拆分见 [项目演进](project-evolution.md)，模板开发与 App 运行时边界见 [工具链与运行时配置](toolchain-and-runtime.md)。

## 标准目录地图

尖括号表示占位符，不是需要原样创建的名称。

```text
repo/
├── contexts/
│   ├── README.md
│   ├── context-map.md                         # 出现多个 Context 或跨 Context 关系时按需创建
│   └── <context-name>/
│       ├── README.md
│       ├── context.md
│       ├── glossary.md
│       ├── specs/
│       │   ├── domain-models/
│       │   │   └── <domain-concept>.domain-model.md
│       │   ├── use-cases/
│       │   │   ├── <use-case>.use-case.md
│       │   │   └── <use-case>.verification-map.md
│       │   ├── ports/
│       │   │   ├── inbound/
│       │   │   │   └── <capability>.inbound-port.md
│       │   │   └── outbound/
│       │   │       └── <capability>.outbound-port.md
│       │   ├── events/
│       │   │   └── <business-fact>.event.md
│       │   └── decisions/
│       │       └── <sequence>-<decision-title>.md
│       ├── src/
│       │   ├── domain-models/
│       │   │   └── <domain-concept>/
│       │   │       ├── <entity-or-aggregate>.ts
│       │   │       └── <value-object>.ts
│       │   ├── use-cases/
│       │   │   └── <use-case>.use-case.ts
│       │   ├── ports/
│       │   │   ├── inbound/
│       │   │   │   └── <capability>.inbound-port.ts
│       │   │   └── outbound/
│       │   │       └── <capability>.outbound-port.ts
│       │   ├── adapters/
│       │   │   ├── inbound/
│       │   │   │   ├── http/
│       │   │   │   │   └── <capability>.http.in-adapter.ts
│       │   │   │   ├── kafka/
│       │   │   │   │   └── <message>.kafka.in-adapter.ts
│       │   │   │   └── cli/
│       │   │   │       └── <command>.cli.in-adapter.ts
│       │   │   └── outbound/
│       │   │       ├── persistence/
│       │   │       │   └── <port-name>.<technology>.out-adapter.ts
│       │   │       ├── messaging/
│       │   │       │   └── <event-stream>.<technology>.out-adapter.ts
│       │   │       └── external/
│       │   │           └── <service>.<protocol>.out-adapter.ts
│       │   └── index.ts
│       ├── tests/
│       │   ├── unit/
│       │   ├── contract/
│       │   ├── integration/
│       │   └── acceptance/
│       ├── package.json
│       └── tsconfig.json
│
├── apps/
│   ├── README.md
│   └── <app-name>/
│       ├── README.md                           # 运行时、依赖、入口与检查
│       ├── <source-root>/                      # 按目标运行时与生态选择
│       ├── <test-root>/                        # 使用该 App 的原生测试结构
│       ├── manifest/                           # Distribution App 按需
│       ├── <runtime-manifest>                  # package.json、pyproject.toml 等按需
│       └── <generated-output>/                 # 生成并忽略
│
├── platform/
│   ├── README.md
│   ├── infrastructure/
│   │   ├── database/
│   │   │   ├── postgres/
│   │   │   └── transaction/
│   │   ├── messaging/
│   │   │   └── kafka/
│   │   ├── cache/
│   │   │   └── redis/
│   │   └── llm/
│   │       ├── openai/
│   │       └── anthropic/
│   ├── observability/
│   │   ├── logging/
│   │   ├── metrics/
│   │   └── tracing/
│   ├── security/
│   │   ├── authentication/
│   │   ├── authorization/
│   │   └── encryption/
│   ├── configuration/
│   └── testing/
│
├── packages/
│   ├── README.md
│   └── <package-name>/
│       ├── src/
│       │   └── index.ts
│       ├── tests/
│       ├── package.json
│       └── tsconfig.json
│
├── tooling/
│   ├── README.md
│   └── <tool-name>/
│       ├── src/
│       │   └── index.ts
│       ├── tests/
│       ├── package.json
│       └── tsconfig.json
│
├── skills/
│   ├── README.md
│   └── <skill-id>/
│       ├── SKILL.md
│       ├── agents/
│       │   └── openai.yaml
│       ├── references/
│       ├── scripts/
│       └── assets/
│
├── docs/
│   └── <human-guide>.md
│
├── .agents/skills/<skill-id> -> ../../skills/<skill-id>
├── .claude/skills/<skill-id> -> ../../skills/<skill-id>
├── exdh.json
├── package.json
├── bun.lock
├── tsconfig.json
├── AGENTS.md
├── README.md
└── .gitignore
```

App 内部结构服从其声明的目标运行时与生态。TypeScript Runtime App 可以使用 `main.ts`、`routes.ts`、`consumers.ts`、`jobs.ts`、`tools.ts` 或 `commands.ts`；Web、Mobile、Python 或其他 App 使用各自原生结构。Distribution App 不需要为了目录形式创建运行时文件。

## 顶层目录职责

| 目录 | 职责 | 不得包含 |
| --- | --- | --- |
| `contexts/` | 业务边界、业务规格、业务实现、Ports、Adapters 和验证 | 其他 Context 的内部实现、全局技术工具桶 |
| `apps/` | 面向外部用户或目标项目、拥有独立安装、版本、发布和兼容生命周期的最终交付单元 | 领域模型、业务规则、供仓库源码复用的基础库 |
| `platform/` | 基础设施集成与横切技术能力 | Context 专属业务语言、状态和失败语义 |
| `packages/` | 业务中立、可复用的生产运行时基础库 | 具体业务模型、App/Context 专属流程、基础设施资源所有权 |
| `tooling/` | 开发、检查、迁移和生成等非生产工具 | 被生产代码导入的运行时能力 |
| `skills/` | Agent 工作流与规则的唯一可编辑真源 | 生产运行时依赖、发现目录副本 |
| `docs/` | 面向人的导航和项目说明 | 本 Skill 已拥有的第二份结构规范 |

不创建 `architecture/`。跨项目复用的结构规则归 `skills/exdh-core/`；真实 Context 关系归 `contexts/context-map.md`；局部决策归所属 Context 的 `specs/decisions/`。

## Context 内部职责

### Context 根文件

- `README.md`：唯一阅读入口，链接边界、词汇、规格、公共出口和测试方式。
- `context.md`：说明目标、责任、边界之外、参与者及上下游。
- `glossary.md`：维护本 Context 的统一业务语言与禁用歧义词。
- `package.json`：声明包身份、公共出口、直接依赖和原生检查脚本。
- `tsconfig.json`：继承根配置，并只包含本 Context 的源码与测试。

### `specs/`

- `domain-models/`：定义实体、聚合、值对象、状态模型和跨用例不变量。
- `use-cases/*.use-case.md`：定义 Use Case ID、意图、输入、结果、业务失败、Rules、验收 Scenarios 和实际使用的边界引用。
- `use-cases/*.verification-map.md`：与 Use Case 同目录、同业务词干，只把每个已进入实现的 Scenario ID 映射到一个主要 Acceptance Test。
- `ports/inbound/`：定义外部可以请求的业务能力。
- `ports/outbound/`：定义 Context 完成业务行为所需的外部能力。
- `events/`：定义已经发生的业务事实及其字段语义和兼容要求。
- `decisions/`：记录已确认且需要长期保留原因的业务或局部架构选择。

同一业务事实只在一个规格位置成为权威定义。Domain Model 不复制 Use Case 流程，Use Case 不复制 Domain 不变量。

Verification Map 是 Use Case 的配对追溯文件，不是业务规格、实现索引或交付历史。每个进入实现或已经实现的 Use Case 恰好维护一份同业务词干的 Map；不得存在没有配对 Use Case 的 Map，移动或重命名时必须成对处理且不得改变稳定业务 ID。Scenario 与 Rule、Acceptance Criterion 的关系只在 Use Case 规格中定义；Map 不复制这些关系，也不记录实现路径、补充测试、RED/GREEN、检查结果、时间、提交或运行历史。主要 Acceptance Test 路径变化时，在同一变更中机械更新 Map；业务语义变化仍必须先修改并确认 Use Case 规格。完成交付时，每个已进入实现的 Scenario 必须有且只有一个主要 Acceptance Test 映射，引用路径必须存在且测试标题必须包含同一 Scenario ID。

### `src/`

- `domain-models/`：实现领域状态、行为和值对象，不执行 I/O。
- `use-cases/`：实现业务功能和编排，只通过 Ports 请求外部能力。
- `ports/`：提供与 Port 规格对应的 TypeScript 边界接口和类型。
- `adapters/inbound/`：把 HTTP、Kafka、CLI 等外部输入映射为业务调用。
- `adapters/outbound/`：实现 Outbound Port，并把业务请求转换为技术调用。
- `index.ts`：Context 唯一公共代码出口，只导出真实消费者需要的符号。

### `tests/`

- `unit/`：验证 Domain Model、Use Case 和纯函数。
- `contract/`：验证 Port、Event 或公共 API 契约。
- `integration/`：验证 Adapter 与真实或可替代技术边界。
- `acceptance/`：验证 Use Case 文档中的 Scenario；每个已确认且进入实现的 Scenario 保留一个主要测试用例，测试名必须包含相同 Scenario ID。

只创建实际需要的测试分类。少量测试可以就近放置，增长后再迁移，不改变 Scenario ID 与可观察结果。

## App 内部职责

App 是最终交付单元，分为两种形态：

- **Runtime App**：API、Worker、Scheduler、CLI、MCP、Web、Mobile 等可启动或部署入口。它使用目标运行时的原生结构负责生命周期与组装，不复制 Context 业务判断。
- **Distribution App**：直接供外部安装或消费的数据型、资源型或可执行型交付包。它按需使用包清单、README、构建入口、发布清单、manifest/schema、tests 和源码配置；没有运行进程时不得为了形式创建 `main.ts`、`bootstrap.ts` 或 `container.ts`。

每个 App 都必须在自己的 README 与适用的生态清单中声明目标运行时、安装前置条件、交付表面、真实消费者和验证方式。可执行 App 声明启动入口，代码包声明公共出口，数据或资源包声明实际发布路径。生成目录、压缩包和缓存必须忽略且不得成为规则或内容真源；具体清单、构建方式和目标运行时由该 App 自己选择。

App 是独立交付单元，但不必是 Bun Workspace 包。具有兼容 `package.json` 的 App 可以加入根 Workspace；其他 App 使用自己的运行时、依赖、锁文件和原生检查。Runtime App 混合不同部署、伸缩或故障边界时应拆分；Distribution App 则以独立安装、版本、发布和兼容生命周期为边界。

## Platform、Packages 与 Tooling

### Platform

Platform 封装数据库、消息、缓存、LLM、可观测性、安全、配置和技术测试设施。它可以拥有连接、客户端、重试、遥测和资源生命周期，但不决定业务结果。

单个 Context 的特定 Port 实现优先留在该 Context Adapter；只有出现跨组件复用、独立生命周期、统一治理或独立验证需求时，才提取 Platform 能力。

### Packages

Package 是供仓库内多个生产组件作为源码库复用的业务中立构件，例如稳定的序列化原语、与供应商无关的类型化结果或通用并发构件。Package 使用具体能力命名，不建立 `utils` 聚合包；“可以对外发布”本身不会把 Package 变成 App。

每个真实 Package 拥有最小公共出口、独立包清单和检查。不要为了未来复用预建 Package，也不要把 Context 领域对象抽成全仓共享模型。

### Tooling

Tooling 保存开发和 CI 使用的确定性工具，例如结构检查、文档检查、迁移辅助或生成器。Tooling 可以读取和操作仓库，但不能成为 App、Context、Platform 或 Package 的生产依赖。

Tooling 是否建立取决于真实的仓库开发或 CI 需求；生成器获得具体输入、输出与边界确认后可以位于这里。

## Skills 与 Agent 发现

- 每个 Skill 以 `SKILL.md` 为入口；`agents/`、`references/`、`scripts/`、`assets/` 只按实际需要创建。
- `skills/<skill-id>/` 是唯一可编辑内容目录。
- `.agents/skills/` 和 `.claude/skills/` 只能保存精确指向根 Skill 的相对符号链接。
- Skills 不加入 Workspace，也不成为生产源码依赖；其内容只能经明确的发布组装形成外部交付包。
- Skills 不保存发布构建产物；任何发布组装都不得改变根 `skills/` 作为唯一可编辑 Skill 真源的地位。
- Skill 可以读取和修改任务授权范围内的项目文件，并可调用 `tooling/` 中的开发工具。

## 根文件与 Workspace

当前模板使用 Bun 进行仓库安装、Workspace 协调、开发检查和内部构建；模板自身发布的可执行工具面向 Node.js，用户 App 则自主选择运行时并由用户安装额外环境和依赖。完整边界见 [工具链与运行时配置](toolchain-and-runtime.md)。

- `exdh.json`：声明 Context 文档语言与开发语言。
- `package.json`：私有 Bun 协调包，保存 Workspace 发现和聚合脚本。
- `bun.lock`：Bun Workspace 唯一依赖锁文件；不取代其他生态 App 的原生锁文件。
- `tsconfig.json`：公共 TypeScript 选项，不直接选择组件源码。
- `AGENTS.md`：AI 的读取顺序、业务所有权和验证底线，并导航到本 Skill。
- `README.md`：项目入口与最短上手路径，不复制完整结构规范。
- `.gitignore`：排除依赖、缓存、构建产物、`backup/` 和 `.temp/`。

根 Workspace 发现以下实际组件：

```text
contexts/*
apps/*
packages/*
tooling/*
platform/infrastructure/*/*
platform/observability/*
platform/security/*
platform/configuration/*
platform/testing/*
```

只有包含兼容 `package.json` 的实际组件成为 Bun Workspace 包，并共用根 `bun.lock`。使用其他生态的 App 不必加入 Workspace，可以在自身目录维护原生清单、锁文件和检查；根聚合脚本不替代这些 App 的原生验证。
