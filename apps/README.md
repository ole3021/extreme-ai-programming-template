# App 目录契约

目录、依赖、命名和结构演进的规范真源是 [`exdh-core`](../skills/exdh-core/SKILL.md)。本文提供 App 的本地职责说明；如有冲突，以 Skill References 为准。

`apps/` 保存可启动、可部署的运行时入口。App 选择一个或多个 Context，提供进程级配置和生命周期，并把 Context Adapter 与 Platform 技术能力组装为 API、Worker、Scheduler、Web App、Mobile App、MCP 或 CLI 等交付物。

App 不拥有业务模型、业务规则、Port 或 Adapter。业务语义与协议映射归 `contexts/`，无业务语义的技术能力归 `platform/`。

## 标准结构

```text
apps/
└── <app-name>/
    ├── src/
    │   ├── main.ts
    │   ├── bootstrap.ts
    │   ├── container.ts
    │   ├── config.ts
    │   ├── routes.ts       # 仅 API/HTTP 运行时按需创建
    │   ├── consumers.ts    # 仅消息 Worker 按需创建
    │   ├── jobs.ts         # 仅 Scheduler 按需创建
    │   ├── tools.ts        # 仅 MCP 运行时按需创建
    │   └── commands.ts     # 仅 CLI 运行时按需创建
    ├── tests/              # 启动、组装和注册验证，按需创建
    ├── package.json
    └── tsconfig.json
```

这是职责地图，不是空目录清单。小型 CLI 可能只需要 `main.ts`、`bootstrap.ts`、`container.ts`、`config.ts` 和 `commands.ts`；API 才创建 `routes.ts`，消息 Worker 才创建 `consumers.ts`，调度进程才创建 `jobs.ts`，MCP Server 才创建 `tools.ts`。一个 App 同时承担多种运行模式时，应优先拆成多个清晰命名的 App，而不是不断扩张同一入口。

## 文件职责

### `src/main.ts`

唯一进程入口。它只负责调用启动流程、安装终止信号处理、报告无法启动的错误和设置退出状态。不得在这里创建业务对象、读取业务数据或编写业务分支。

### `src/bootstrap.ts`

管理运行时生命周期：按顺序初始化依赖、启动监听或消费、注册优雅关闭，并在部分启动失败时释放已经获得的资源。它协调生命周期，但不决定用例结果。

### `src/container.ts`

组合根。它创建 Platform 客户端，选择 Context 提供的具体 Adapter，把出站 Port 实现注入 Use Case，并向运行时提供已经组装好的入口。

`container.ts` 可以做实例化和依赖连接，不能包含领域判断、协议映射、SQL、消息转换或可复用技术实现。这些职责分别属于 Context 和 Platform。

### `src/config.ts`

读取并验证本进程所需的环境变量、配置文件和 Secret 引用，输出明确的只读运行配置。这里只能定义技术配置和部署差异；影响业务结果的策略必须回到 Context 规格，而不能伪装成环境开关。

### `src/routes.ts`

仅用于需要路由注册的 App。它把 URL、方法和中间件绑定到 Context 导出的 HTTP 入站 Adapter，并处理运行时级健康检查。请求解析、业务错误映射和响应转换由 Context Adapter 负责，不在这里重复实现。

### `src/consumers.ts`

仅用于消息消费型 App。它注册 Topic、Consumer Group、并发度和关闭流程，并把收到的消息交给 Context 导出的消息入站 Adapter。消息到业务命令的映射属于 Context Adapter。

### `src/jobs.ts`

仅用于调度型 App。它注册 Cron、时区、锁和触发生命周期，并调用 Context 公开的入站能力。是否允许执行以及执行后的业务结果由 Context 决定。

### `src/tools.ts`

仅用于 MCP App。它注册 Tool 名称、输入 Schema 和协议元数据，并把调用委托给 Context 导出的入站 Adapter。Tool 的业务规则和结果语义仍由 Context 规格拥有。

### `src/commands.ts`

仅用于 CLI App。它注册命令、选项和帮助文本，并把解析后的调用委托给 Context CLI 入站 Adapter。命令注册不得复制 Adapter 的参数映射或 Use Case 的业务判断。

### `tests/`

按需验证启动失败、配置、Container、生命周期以及路由、Consumer、Job、Tool 或 Command 注册。这里不复制 Context 的业务验收与 Adapter 契约测试。

### `package.json` 与 `tsconfig.json`

每个真实 App 是独立 Workspace 包，拥有自己的包名、运行脚本、检查脚本和继承根配置的薄 TypeScript 配置。依赖必须显式声明，不通过根包或另一个 App 间接获取。

## 命名规则

- App 目录使用英文 kebab-case，并使用“业务范围 + 运行形态”命名，例如 `<context>-api`、`<context>-worker`、`<context>-scheduler`、`<context>-cli` 或 `<context>-mcp`。
- 不使用 `app1`、`backend`、`service`、`new-api` 等无法说明责任或生命周期的名称。
- 标准运行时文件固定使用 `main.ts`、`bootstrap.ts`、`container.ts`、`config.ts`、`routes.ts`、`consumers.ts`、`jobs.ts`、`tools.ts` 和 `commands.ts`，不要添加同义文件。
- 运行时注册函数使用清晰的 camelCase 动词，例如 `registerRoutes`、`startConsumers`、`scheduleJobs`；类型使用 PascalCase。
- 若一个文件因运行模式增多而失去单一职责，应拆分 App，不把业务代码放入 `helpers.ts` 或 `utils.ts`。

## 依赖方向

```text
App
├──▶ Context 公共入口（组装并启动业务能力）
├──▶ Platform 公共入口（创建无业务语义的技术资源）
├──▶ Package 公共入口（使用业务中立的生产基础能力）
└──▶ 运行框架（管理进程、监听器和生命周期）

Context Adapter ──▶ Platform
Platform          -X-> Context
Context           -X-> App
App A        -X-> App B
```

必须遵守：

- App 可以依赖多个 Context、需要的 Platform 能力和业务中立 Package，但只能使用各自公共入口。
- App 不得依赖另一个 App；共享进程代码若确有多个使用者，应先判断它属于 Platform 的具体技术能力还是需要重新划分 App。
- Context、Platform 与 Package 不得反向依赖 App；App 生产代码不得依赖 Tooling 或 Skill。
- App 不定义或实现 Context Port，不创建 `adapters/`、`domain-models/`、`use-cases/` 等业务目录。
- `routes.ts`、`consumers.ts` 和 `jobs.ts` 只能注册与委托，不得复制 Context Adapter 的解析和映射。
- `container.ts` 是唯一组装位置；其他运行时文件不直接实例化出站 Adapter。
- 外部组件不得借 App 绕过 Context 的 `src/index.ts` 访问内部实现。

## 运行时验证

App 的验证只覆盖自身职责：

- 配置缺失或非法时快速失败，且不带起部分运行时；
- Container 能提供完整依赖，没有绕过 Context Port；
- Bootstrap 能启动、处理部分失败并安全关闭；
- 路由、Consumer 或 Job 注册到正确的 Context 入站 Adapter；
- App 包的类型检查、测试和启动冒烟检查可由根脚本执行。

业务 Rule、Scenario、Adapter 契约和外部技术集成分别在 Context 的 `unit/`、`acceptance/`、`contract/` 和 `integration/` 中验证，App 不复制这些测试。

## 按需扩展

创建新 App 前，先确认它是否拥有独立的启动、部署、伸缩或故障边界。仅仅增加一条路由、一个用例或一种存储方式，不构成新 App。

随着项目增长，可以新增运行形态相同约定的 App，但不能改变依赖方向或把 Adapter 移回 App。若现有 App 混合了不一致的生命周期，应把它拆分并分别组装已有 Context 能力。
