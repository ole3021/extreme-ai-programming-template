# 依赖规则

本文规定生产代码、开发工具与 Skill 之间允许的依赖方向。目标是让业务语义向内稳定、技术实现向外可替换，并使 Context、Platform、Package 与 App 的边界可以被检查。

## 基本定义

- “A 依赖 B”包括 A 导入 B、A 的公共 API 暴露 B 的内部类型、A 在包清单中声明 B，或 A 只能通过访问 B 的内部状态才能工作。
- “公开出口”指组件明确声明给外部使用的 API、协议或运行边界；Bun Workspace 源码包通常通过 `package.json` 的 `exports` 与 `src/index.ts` 等入口提供，App 则遵循自身运行时和生态清单。
- “深层导入”指绕过公开出口，直接导入另一个包的 `src/**` 或其他未导出路径。
- “基础 Package”指位于 `packages/`、不包含业务语义且明确允许底层复用的包。
- “有限、显式的 Package”指组件确有职责需要、在自身 `package.json` 中声明，并通过目标 Package 公开出口使用的依赖。不得用 Package 绕过本文的层级约束。
- 下列生产依赖规则同样约束公共 API 中暴露的类型；测试的额外权限只适用于测试源码。
- “源码依赖”指生产或测试源码通过导入、类型暴露或 Workspace 内部路径使用另一组件；“构建文件输入”指构建程序读取文件并复制、转换或生成发布内容，不建立运行时代码依赖；“外部安装关系”指发布后由包管理器按已确认包名安装，不等于仓库内 App 到 App 的源码依赖。

当前模板的 Bun Workspace、模板工具交付与 App 运行时自治见 [工具链与运行时配置](toolchain-and-runtime.md)。本文只定义依赖关系，不用具体 App、运行时或包名解释通用规则。

## 总体方向

箭头表示左侧可以依赖右侧：

```text
App ─────────────► Context public API
 │                ► Platform public API
 └───────────────► Package public API

Context Adapter ─► Port / public Use Case
 │                ► Platform public API
 └───────────────► explicitly approved Package public API

Use Case ─────────► Domain Model
 ├────────────────► Inbound Port
 └────────────────► Outbound Port

Port ─────────────► Domain-owned contract types

Platform ─────────► foundational Package public API
 └────────────────► external libraries

Package ──────────► lower-level Package public API
 └────────────────► external libraries

Skill ────────────► repository files and Tooling commands (development time only)
```

未明确列出的反向依赖一律禁止。特别是 Domain Model、Use Case 和 Port 不得通过间接导出、依赖注入容器或生成代码绕过边界。

## Context 内部依赖

### Domain Model

`contexts/<context-name>/src/domain-models/`：

- 可以依赖同一 Context 内其他 Domain Model 或无副作用的领域类型，但必须保持无循环。
- 不得依赖 Use Case、Port、Adapter、Platform、Package、Tooling、Skill、App、协议 SDK、数据库客户端或框架。
- 不得把持久化记录、HTTP 请求、Kafka 消息等技术结构作为领域模型。
- 时间、标识生成等非确定能力若影响业务行为，必须由 Use Case 通过 Outbound Port 获得，不能由 Domain Model 直接访问环境。

### Inbound Port

`contexts/<context-name>/src/ports/inbound/`：

- 定义外部可以请求的业务能力，以及该能力的输入、结果和业务失败。
- 可以依赖同一 Context 的领域类型或在 Port 中定义的边界 DTO。
- 不得依赖具体 Use Case 实现、Outbound Port、Adapter、Platform、Package、Tooling、Skill 或 App。
- Use Case 可以实现 Inbound Port；Inbound Port 不得反向导入实现它的 Use Case。

### Outbound Port

`contexts/<context-name>/src/ports/outbound/`：

- 定义 Context 为完成业务行为所需、但由边界外提供的能力。
- 可以依赖同一 Context 的领域类型或在 Port 中定义的边界 DTO。
- 不得暴露数据库驱动、HTTP 客户端、Kafka SDK、缓存客户端或其他具体技术类型。
- 不得依赖 Use Case、Inbound Port、Adapter、Platform、Package、Tooling、Skill 或 App。

### Use Case

`contexts/<context-name>/src/use-cases/`：

- 只可以依赖同一 Context 的 Domain Model、Inbound Port 和 Outbound Port。
- 负责业务流程、事务意义上的步骤顺序、业务失败和 Event 产生时机。
- 不得依赖具体 Adapter、Platform、Package、Tooling、Skill、App 或协议与存储 SDK。
- 不得直接创建数据库连接、发送 HTTP 请求、发布消息或读取进程环境；这些能力必须经 Outbound Port 注入。
- 一个 Use Case 默认不得导入另一个具体 Use Case。需要组合时，应依赖显式 Inbound Port，或把可复用的业务行为放回 Domain Model；任何会改变业务边界的组合都必须先记录并确认。

### Inbound Adapter

`contexts/<context-name>/src/adapters/inbound/<protocol>/`：

- 可以依赖对应 Inbound Port、Context 公开出口暴露的 Use Case、必要的 Platform 公开技术 API，以及有限且显式批准的 Package 公开 API。
- 负责认证结果转换、参数解析、协议 DTO 映射、调用业务能力，以及把结果映射为协议响应。
- 不得依赖 Outbound Adapter，不得直接访问持久化，也不得实现业务判断。
- 当已定义 Inbound Port 时，应通过该 Port 注入业务能力。只有在没有独立 Inbound Port 且 Context 公开出口明确暴露时，才可直接依赖公开 Use Case。

### Outbound Adapter

`contexts/<context-name>/src/adapters/outbound/<category>/`：

- 可以依赖其实现的 Outbound Port、同一 Context 必要的领域边界类型、Platform 公开技术 API，以及有限且显式批准的 Package 公开 API。
- 可以依赖完成适配所必需的数据库、消息或外部服务 SDK；复用的连接、配置、观测和安全能力应优先来自 Platform。
- 不得依赖 Inbound Adapter、App 或 Use Case 的内部实现。
- 只把业务请求转换为技术调用，并把技术结果转换为 Port 结果；不得决定业务规则或改变业务失败语义。

### Context 公共出口

`contexts/<context-name>/src/index.ts`：

- 只做显式导出，不承载初始化、I/O 或业务逻辑。
- 可以导出被其他包真实使用的 Inbound Port、Outbound Port、Use Case 构造入口、边界类型、Event 契约和 Adapter 构造入口。
- 不得无差别导出所有内部模块。
- Context 内部代码不得通过自身公共出口回导入，以避免循环和边界混淆。

## Context 内允许矩阵

表格的行是导入方，列是被导入方。`允许`仍须满足同层无循环和最小依赖；`受限`须满足表后条件。

| 导入方 | Domain Model | Inbound Port | Outbound Port | Use Case | Inbound Adapter | Outbound Adapter | Platform | Package |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Domain Model | 允许 | 禁止 | 禁止 | 禁止 | 禁止 | 禁止 | 禁止 | 禁止 |
| Inbound Port | 允许 | 允许 | 禁止 | 禁止 | 禁止 | 禁止 | 禁止 | 禁止 |
| Outbound Port | 允许 | 禁止 | 允许 | 禁止 | 禁止 | 禁止 | 禁止 | 禁止 |
| Use Case | 允许 | 允许 | 允许 | 受限 | 禁止 | 禁止 | 禁止 | 禁止 |
| Inbound Adapter | 允许 | 允许 | 禁止 | 受限 | 受限 | 禁止 | 允许 | 受限 |
| Outbound Adapter | 允许 | 禁止 | 允许 | 禁止 | 禁止 | 受限 | 允许 | 受限 |

“受限”表示：

- Use Case 之间只通过显式 Inbound Port 组合，不直接导入具体实现。
- Inbound Adapter 只有在 Context 公开出口明确暴露且不存在独立 Inbound Port 时，才可调用公开 Use Case。
- Adapter 同层依赖只允许复用无业务语义的本地映射或协议构件，且必须无循环；Adapter 不得调用另一个 Adapter 完成业务流程。
- Adapter 使用 Package 必须是完成协议或技术适配所需的最小依赖，显式写入包清单，并通过 Package 公开出口导入。Package 不得携带 Context 业务模型或业务决策。

## Context 之间的依赖

- 任意跨 Context 关系必须先登记在 `contexts/context-map.md`。
- Domain Model、Use Case 和 Port 不得深层导入另一个 Context 的实现。
- 同步协作时，请求方应拥有 Outbound Port；技术连接由 Adapter 或 App 组装到提供方的公开 Inbound Port。
- 异步协作时，发布方拥有 Event 语义；订阅方通过自己的 Inbound Adapter 消费公开 Event 契约，并转换为本地语言。
- 若一个 Context 包必须在编译期依赖另一个 Context 包，只能导入对方公开出口，并必须在 Context Map 中写明方向、契约和原因。
- 不得通过共享数据库表、共享可变领域对象或复制内部类型建立隐式关系。
- 外部术语应在消费方边界转换；不得让一个 Context 的内部模型成为全仓通用模型。

## App 依赖

`apps/<app-name>/`：

- 可以依赖一个或多个 Context 的公开出口、Platform 公开出口及 Package 公开出口。
- 可以按自身目标运行时声明框架、SDK、运行库和其他技术依赖；这些依赖只属于该 App，不得反向成为 Context、Platform 或 Package 的隐式依赖。
- 可以实例化并连接 Context 的 Port、Use Case、Adapter 与 Platform 客户端。
- 当 App 与被组装组件不在同一运行时、无法源码导入时，应通过已公开的协议、进程边界或交付契约连接，不得复制业务规则或访问对方内部文件。
- 不得深层导入 Context、Platform 或 Package 的内部文件。
- 不得依赖另一个 App，也不得被 Context、Platform 或 Package 依赖。
- 启动、容器、路由、消费者、任务、MCP Tool 和 CLI Command 注册可以控制进程生命周期，但不得承载业务判断。
- 跨 Context 的运行时组装可以位于 App；跨 Context 的业务语义和关系仍必须由 Context 规格与 `contexts/context-map.md` 定义。
- Distribution App 可以在构建阶段把明确授权的仓库文件作为输入，但不得把该输入伪装成运行时代码导入，也不得反向修改其真源。
- App 之间不得通过构建输入共享内部实现；共享源码能力应按职责归入 Context、Platform 或 Package 的公共出口。

## Platform 依赖

`platform/`：

- 可以依赖外部技术库和基础 Package 的公开出口。
- Platform 模块之间的依赖必须显式声明、只使用公开出口并保持无循环。
- 不得依赖任何 Context、Context Adapter、App、Tooling 或 Skill。
- 不得导入 Context 的业务类型；需要传递数据时使用调用方提供的泛型、回调或业务中立技术类型。
- 不得成为隐藏的 Service Locator；连接、客户端和配置由 App 显式创建并注入。

## Package 依赖

`packages/<package-name>/`：

- 只包含业务中立、可独立命名和测试的基础能力，不包含任何具体业务模型、业务术语、业务规则或 Context 契约。
- 可以依赖外部库及更低层 Package 的公开出口；Package 之间必须显式声明依赖、保持无循环并避免深层导入。
- 不得依赖 App、Context、Platform、Tooling 或 Skill。
- 不得以 `common`、`utils`、`helpers` 等模糊命名成为无边界代码桶。
- 不能因为两段代码表面相似就抽取 Package；创建或扩展 Package 必须有明确、业务中立且真实的复用需求。

## Tooling 依赖

`tooling/<tool-name>/`：

- 只在开发、检查、迁移或维护阶段运行，不参与生产运行时。
- 可以依赖 Package 的公开出口及开发期外部库，也可以把仓库文件作为输入进行只读检查或经明确授权的修改。
- App、Context、Platform 和 Package 的生产源码都不得依赖 Tooling，也不得把 Tooling 暴露为公共运行时 API。
- Tooling 不能成为业务规则的唯一真源；它只能执行或验证规格与 Skill 中已经明确的规则。

## Skill 依赖与权限

`skills/<skill-id>/`：

- Skill 是供 Agent 使用的知识与工作流真源，不是 Workspace 包，也不参与生产源码编译或运行时代码依赖。
- Skill 可以读取并在任务授权范围内操作仓库中的 Context、App、Platform、Package、Tooling、文档和配置，也可以调用 Tooling。
- App、Context、Platform、Package 和 Tooling 的生产源码不得导入 Skill。Skill 内容可以由 Distribution App 作为构建文件输入形成发布包，但生成内容与包清单不得反向成为 Skill 真源。
- Skill 的写入权限不改变业务语义所有权：涉及业务规则、边界、失败语义或验收结果的变更，仍须先由人确认。

## 包级允许矩阵

| 导入方 | Context 公开出口 | Platform 公开出口 | Package 公开出口 | App | Tooling | Skill |
| --- | --- | --- | --- | --- | --- | --- |
| Context Domain / Port / Use Case | 禁止 | 禁止 | 禁止 | 禁止 | 禁止 | 禁止 |
| Context Adapter | 按 Context Map 受限 | 允许 | 受限 | 禁止 | 禁止 | 禁止 |
| Platform | 禁止 | 允许且无循环 | 允许基础 Package | 禁止 | 禁止 | 禁止 |
| Package | 禁止 | 禁止 | 允许且无循环 | 禁止 | 禁止 | 禁止 |
| App | 允许 | 允许 | 允许 | 禁止 | 禁止 | 禁止 |
| Tooling | 可读取，不作为生产导入 | 可读取，不作为生产导入 | 允许 | 可读取，不作为生产导入 | 允许且无循环 | 禁止 |
| Skill | 可读取和操作 | 可读取和操作 | 可读取和操作 | 可读取和操作 | 可调用 | 不作为运行时依赖 |

“可读取”表示开发工具、Skill 或被明确授权的 Distribution App 构建可以把源码、配置和文档作为文件输入；这不等于它们可以成为生产包的源码依赖。外部安装关系也不改变矩阵中 App 到 App 源码依赖仍为禁止。

## 运行时注入

- Outbound Port 的具体实现必须从外部注入 Use Case，不得由 Use Case 内部选择具体 Adapter。
- Inbound Adapter 所调用的 Inbound Port 或 Use Case 必须由 App 组装，不得依赖全局可变容器。
- 配置、凭据、连接和客户端由 App 启动流程创建，再通过明确构造参数或工厂传入。
- 进程环境只能在 App 或 Platform 配置边界读取，不得在 Domain Model、Use Case 或 Port 中读取。

## 测试依赖

- `tests/unit/` 可以导入同一 Context 的 Domain Model 和纯业务模块。
- `tests/contract/` 可以导入 Port、公开 API 和契约测试工具；不得把具体 Adapter 的细节写入通用 Port 契约。
- `tests/integration/` 可以导入被测 Adapter、对应 Port 和必要的测试 Platform 能力。
- `tests/acceptance/` 应通过公开 Inbound Port 或公开 Use Case 验证 Scenario，不依赖内部调用次数作为业务结果。
- App 测试可以导入自身启动与组装模块，以及依赖包的公开出口。
- 测试专用导入不得被生产源码引用，也不得成为对外公开出口。

## 依赖变更检查

新增或调整依赖前必须确认：

1. 依赖由真实职责需要，而非为了复用偶然相似的代码。
2. 导入路径来自目标包公开出口。
3. `package.json` 明确声明 Workspace 依赖。
4. 依赖方向符合本文矩阵并且不会形成循环。
5. 跨 Context 关系已经登记在 `contexts/context-map.md`。
6. Platform 与 Package API 没有泄漏业务语义，Adapter 没有新增业务决策。
7. Tooling 和 Skill 没有进入生产运行时依赖图。
8. Context Adapter 使用的每个 Package 都是有限、显式并可解释的技术依赖。
9. 构建文件输入、源码依赖和外部安装关系已经分别标注，发布组装没有制造第二真源或 App 间内部实现共享。
10. 进入交付产物的生产依赖图符合该组件声明的工具链和目标运行时约束。
