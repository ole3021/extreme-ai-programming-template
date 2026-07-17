# Platform 目录契约

目录、依赖、命名和结构演进的规范真源是 [`exdh-core`](../skills/exdh-core/SKILL.md)。本文提供 Platform 的本地职责说明；如有冲突，以 Skill References 为准。

`platform/` 保存可被多个 Context 或 App 使用的、没有业务语义的技术能力。它封装基础设施客户端、运行机制、可观测性、安全机制、配置读取和通用测试设施，但不定义领域模型、业务规则、Use Case、业务事件或 Context Port。

Platform 与 Context Adapter 的分工是：Platform 提供“如何连接和运行某项技术”，Context Adapter 负责“如何把该技术转换为本 Context 的业务语义”。

## 标准结构

```text
platform/
├── infrastructure/
│   ├── database/
│   │   ├── postgres/
│   │   └── transaction/
│   ├── messaging/
│   │   └── kafka/
│   ├── cache/
│   │   └── redis/
│   └── llm/
│       ├── openai/
│       └── anthropic/
├── observability/
│   ├── logging/
│   ├── metrics/
│   └── tracing/
├── security/
│   ├── authentication/
│   ├── authorization/
│   └── encryption/
├── configuration/
│   └── <configuration-capability>/
└── testing/
    └── <testing-capability>/
```

以上目录全部按实际需求创建。没有使用 Redis 就不创建 `cache/redis/`，只有一个 Context 自己需要且带有业务映射的代码应留在该 Context Adapter，不能为了填满地图提前抽到 Platform。

`infrastructure/`、`observability/`、`security/`、`configuration/` 和 `testing/` 等分类目录只负责组织，不自动成为包。某个叶子能力需要被独立复用和验证时，才在该分类下建立具体能力目录，增加 `package.json`、继承根配置的 `tsconfig.json`、`src/index.ts` 与检查脚本，并由根 Workspace 发现。

## 目录职责

### `infrastructure/database/`

提供数据库连接池、驱动封装、事务执行器和通用健康检查。`postgres/` 等供应商目录保存供应商特有实现，`transaction/` 保存与业务无关的事务边界机制。

业务表结构、查询语义、聚合映射和仓储 Port 实现属于 Context 的 `adapters/outbound/persistence/`，不属于 Platform。

### `infrastructure/messaging/`

提供消息客户端生命周期、生产与消费原语、重连、批处理和通用投递机制。Topic 的业务含义、业务事件映射、幂等业务决策和 Port 实现属于 Context Adapter。

### `infrastructure/cache/`

提供缓存连接、序列化原语、过期能力和技术级健康检查。业务 Cache Key、缓存内容语义、可接受陈旧度以及回源决策属于使用它的 Context。

### `infrastructure/llm/`

提供模型供应商客户端、鉴权、连接、限流和基础调用能力。业务 Prompt、工具定义、输出解释、业务降级和验收结果属于 Context Adapter 或 Use Case，不能沉入 Platform。

### `observability/`

- `logging/`：结构化日志、输出器、关联标识和日志生命周期；
- `metrics/`：指标注册、导出和采集机制；
- `tracing/`：Span、上下文传播和导出机制。

Platform 提供机制和稳定技术字段；业务指标名称、业务告警阈值以及哪些业务事件需要观察，由对应 Context 或架构决策确认。

### `security/`

- `authentication/`：凭证解析、Token 验证和身份提供方集成；
- `authorization/`：无业务语义的权限执行机制和策略引擎连接；
- `encryption/`：加密、签名、Hash、Key 管理和 Secret 访问原语。

“谁在什么业务条件下有权执行某个 Use Case”是 Context 业务规则；Platform 只实现已传入策略的技术执行，不决定业务授权。

### `configuration/`

提供环境变量、配置文件、Secret Provider、校验和分层覆盖等通用读取能力。具体 App 的配置结构位于其 `config.ts`；业务策略不能通过 Platform 配置绕过 Context 规格。

### `testing/`

提供可被多个 Context 或 App 复用的无业务语义测试设施，例如测试容器生命周期、时钟控制、网络桩和基础断言扩展。领域 Fixture、Scenario 数据和 Port 契约样例属于对应 Context。

## Platform 与 Context Adapter 的边界

| 需求 | Platform | Context Adapter |
| --- | --- | --- |
| 建立数据库连接与事务 | 是 | 否 |
| 把聚合保存为表和字段 | 否 | 是 |
| 创建 Kafka Producer/Consumer | 是 | 否 |
| 把业务事件映射到 Topic 与 Payload | 否 | 是 |
| 调用 LLM 供应商 API | 是 | 否 |
| 定义业务 Prompt 并解释业务结果 | 否 | 是 |
| 验证 Token 签名 | 是 | 否 |
| 判断参与者能否执行某个 Use Case | 否 | 是，由 Context Rule 决定 |
| 建立 Trace 与日志输出 | 是 | 否 |
| 决定业务指标和告警含义 | 否 | 是，由 Context 或架构决策定义 |

如果一段代码必须理解领域术语、状态、Rule、Scenario、业务失败或特定 Port，它就不属于 Platform。

## 命名与模块规则

- 目录和文件使用英文 kebab-case。
- 技术分类使用稳定能力名，例如 `database`、`messaging`、`observability`；具体实现使用供应商或协议名，例如 `postgres`、`kafka`、`redis`。
- 可导入的模块必须拥有清晰公共入口；内部实现不得被 Context 或 App 深层导入。
- 类型使用 PascalCase，函数和变量使用 camelCase；工厂函数使用明确动词，例如 `createPostgresPool`。
- 配置类型和文件以具体能力命名，例如 `<technology>-config.ts`，不得建立全局可变配置对象。
- 不创建 `utils/`、`helpers/`、`common/` 或 `core/` 等无法说明能力的桶。
- 不以业务概念命名 Platform 模块。出现业务名称通常说明代码应位于对应 Context Adapter。
- 只有真实复用或明确的平台级治理需求出现时才抽取模块；单个 Context 的一次性封装不自动成为 Platform。

## 依赖方向

```text
App ───────────────▶ Context 公共入口
    │                           │
    │                           ▼
    └──────────────▶ Platform ◀── Context Adapter

Platform -X-> Context
Platform -X-> App
Platform -X-> Tooling / Skill
```

必须遵守：

- Platform 可以依赖外部 SDK、基础 Package 和更底层的 Platform 模块，但不得依赖 Context、App、Tooling 或 Skill。
- Domain Model、Use Case 和 Port 不得依赖 Platform；只有 Context Adapter 可以使用 Platform 技术能力。
- App 可以创建 Platform 资源，并把它们注入 Context 导出的 Adapter 工厂。
- Context 或 App 只能通过 Platform 模块公共入口使用能力，不得导入其内部文件。
- Platform 模块之间的依赖必须单向且显式，避免供应商模块互相引用和循环依赖。
- Platform 类型不得穿过 Context Port 或 Context 公共 API，供应商替换不应迫使业务契约变化。

## 按规模演进

小型项目可以只创建已经使用的一两个技术模块，甚至暂时不创建 `platform/` 的其他分类。中型和大型项目仍遵循同一地图，在出现新的数据库、消息、可观测性或安全能力时放入对应位置。

项目增长不构成新建平行基础设施目录的理由。发现 Context Adapter 内有多个使用者需要的无业务技术机制时，应在保持公共接口清晰、依赖单向且已有测试覆盖的前提下抽取到 Platform；业务映射继续留在原 Context。
