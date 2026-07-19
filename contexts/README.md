# Context 目录契约

目录、依赖、命名和结构演进的规范真源是 [`exdh-core`](../skills/exdh-core/SKILL.md)。本文只保留 Context 文档模板与本地开发流程；如有冲突，以 Skill References 为准。

`contexts/` 按业务边界组织领域模型、用例、Port、Adapter、规格和测试。每个 Context 必须代表一项真实、可命名且可独立演进的业务责任，不按数据库、框架、团队或页面拆分。

本目录不提供虚构业务示例。下面的结构是长期扩展地图：只创建当前需求实际使用的目录和文件；项目增长后，应把新增内容重构到对应位置，而不是建立第二套组织方式。

## 标准结构

```text
contexts/
└── <context-name>/
    ├── README.md
    ├── context.md
    ├── glossary.md
    ├── specs/
    │   ├── domain-models/
    │   │   └── <domain-concept>.domain-model.md
    │   ├── use-cases/
    │   │   ├── <verb-noun>.use-case.md
    │   │   └── <verb-noun>.verification-map.md
    │   ├── ports/
    │   │   ├── inbound/
    │   │   │   └── <capability>.inbound-port.md
    │   │   └── outbound/
    │   │       └── <capability>.outbound-port.md
    │   ├── events/
    │   │   └── <business-event>.event.md
    │   └── decisions/
    │       └── <sequence>-<decision-topic>.md
    ├── src/
    │   ├── domain-models/
    │   │   └── <domain-concept>/
    │   │       └── <model-part>.ts
    │   ├── use-cases/
    │   │   └── <verb-noun>.use-case.ts
    │   ├── ports/
    │   │   ├── inbound/
    │   │   │   └── <capability>.inbound-port.ts
    │   │   └── outbound/
    │   │       └── <capability>.outbound-port.ts
    │   ├── adapters/
    │   │   ├── inbound/
    │   │   │   └── <technology>/
    │   │   │       └── <capability>.<technology>.in-adapter.ts
    │   │   └── outbound/
    │   │       └── <technology-category>/
    │   │           └── <capability>.<technology>.out-adapter.ts
    │   └── index.ts
    ├── tests/
    │   ├── unit/
    │   ├── contract/
    │   ├── integration/
    │   └── acceptance/
    ├── package.json
    └── tsconfig.json
```

`events/`、`decisions/`、某种 Adapter 技术目录以及各测试层级都按需创建。例如没有消息消费就不创建消息入站 Adapter；没有真实集成验证就不创建空的 `integration/`。但已经存在的内容必须放入上图规定的位置。

## Context 根文件

### `README.md`

Context 的阅读入口和导航页，至少应：

- 用一段话概括业务责任；
- 链接 `context.md`、`glossary.md` 和全部有效规格；
- 说明包的公共入口、检查方式和当前实现范围；
- 标出尚未实现但已经确认的规格，不用空目录表达计划。

新增、移动或删除规格时必须同步更新导航。没有从 `README.md` 到达的规格不应被视为已生效契约。

### `context.md`

定义 Context 的业务边界，包括负责事项、不负责事项、上游和下游关系、与其他 Context 的协作方式，以及这些关系在按需创建的 `contexts/context-map.md` 中的位置。它不描述框架、数据库或部署拓扑。

Context 边界由人确认。AI 可以指出冲突或建议调整，但不得因实现方便而自行扩大、拆分或合并 Context。

### `glossary.md`

保存本 Context 的统一业务语言：术语、精确定义、允许的别名和应避免的歧义表达。代码、规格和测试使用这里确认的词汇。技术类型、供应商名称和通用编程术语不放入业务词汇表。

## `specs/`：可确认的业务与边界规格

`specs/` 是人可阅读的权威语义来源。规格说明业务事实和边界契约，不记录某个框架的实现过程。同一事实只在一个规格中定义，其他文件通过链接引用。

### `specs/domain-models/`

每份 `<domain-concept>.domain-model.md` 定义一个领域概念或紧密相关的一组模型，内容包括术语引用、身份、值、状态、状态变化和跨用例不变量。

这里不编排具体用例，不描述 HTTP、数据库表或消息格式，也不把仅在单个用例中成立的判断提升为全局不变量。

### `specs/use-cases/`

每份 `<verb-noun>.use-case.md` 定义一个可执行的业务能力，至少包含：

- 稳定且在 Context 内唯一的 Use Case ID；
- 意图与参与者；
- 输入、成功结果和业务失败；
- 稳定且在 Context 内唯一的 Rule、Scenario 和 Acceptance Criterion ID；
- 实际使用的 Domain Model、Port、Event 与 App 入口引用；
- 使用固定关键字的验收场景。

同目录的 `<verb-noun>.verification-map.md` 与 Use Case 使用相同业务词干，只保存每个已进入实现的 Scenario ID 到主要 Acceptance Test 的两列映射。它不是业务规格或实现索引，不复述 Rule、Acceptance Criterion、实现位置、运行结果或历史。

具体字段与写法见 `exdh-feat` 的 [Use Case 规格](../skills/exdh-feat/references/use-case-specification.md) 和 [Verification Map 追溯规则](../skills/exdh-feat/references/traceability-rules.md)。

```text
Use Case: UC-<USE-CASE>
Rule: RL-<USE-CASE>-001

Scenario: SC-<USE-CASE>-001
Given ...
And ...
When ...
Then [AC-<USE-CASE>-001] ...
And [AC-<USE-CASE>-002] ...
```

`Scenario`、`Given`、`And`、`When`、`Then` 保持英文，正文使用项目配置的语言。每个 Scenario 必须有包含同一 Scenario ID 的验收测试。

### `specs/ports/inbound/`

每份 `<capability>.inbound-port.md` 描述 Context 对调用方提供的能力：调用意图、输入、输出和业务失败。它不绑定 HTTP 路由、Kafka Topic、CLI 参数或 UI 组件。

对应的 `src/ports/inbound/<capability>.inbound-port.ts` 提供 TypeScript 边界。入站 Adapter 把具体协议转换为这个边界的调用。

### `specs/ports/outbound/`

每份 `<capability>.outbound-port.md` 描述 Context 为完成用例而需要的外部能力：输入、输出、业务失败以及使用该能力的用例。它不指定 Postgres、Kafka、HTTP SDK 或供应商。

对应的 `src/ports/outbound/<capability>.outbound-port.ts` 只声明接口；出站 Adapter 负责用具体技术实现该接口。

### `specs/events/`

每份 `<business-event>.event.md` 描述已经发生的业务事实，包括触发条件、业务含义、必要字段、生产者、消费者、版本兼容和重复投递语义。传输协议、Topic 配置和序列化实现属于 Adapter 或 Platform，不在事件规格中成为第二套业务定义。

没有跨边界消费或持久化价值的内部通知，无需为了完整目录而建立事件规格。

### `specs/decisions/`

记录会长期影响 Context 模型或行为的已确认决策。文件名使用三位递增序号，例如 `001-<decision-topic>.md`，正文说明背景、选择、替代方案、影响和状态。

决策记录解释“为什么”，Domain Model 和 Use Case 规格仍然负责当前有效的“是什么”。废弃的决策保留历史并标注状态，不通过改写旧记录隐藏演进过程。

## `src/`：Context 实现

### `src/domain-models/`

实现实体、聚合、值对象、状态和不变量。每个主要领域概念使用独立的 kebab-case 子目录；文件按具体模型命名，例如 `<aggregate>.ts`、`<identifier>.ts`、`<status>.ts`。

Domain Model 必须保持技术无关，不依赖 Use Case、Port、Adapter、Platform、Package、Tooling、Skill 或 App，不执行数据库、网络、文件系统和运行时配置访问。

### `src/use-cases/`

实现业务编排：接收入站请求，调用 Domain Model，按规格执行 Rule，并通过出站 Port 请求边界外能力。文件名与规格一一对应，使用 `<verb-noun>.use-case.ts`。

Use Case 不直接调用数据库客户端、消息 SDK、HTTP 客户端或 Platform 实现，也不承担路由、日志格式和进程生命周期。

### `src/ports/`

保存与 Port 规格对应的 TypeScript 类型和接口：

- `inbound/` 是 Context 对外提供的应用能力；
- `outbound/` 是 Use Case 所依赖的外部能力。

Port 使用业务语言表达，不能泄漏供应商 SDK、数据库连接、HTTP Request/Response 或消息客户端类型。

### `src/adapters/`

Adapter 归 Context 所有，因为它负责在具体技术协议与该 Context 的业务语义之间转换：

- `inbound/<technology>/` 解析 HTTP、Kafka、CLI 等输入，调用入站 Port，并把业务结果映射回协议结果；
- `outbound/persistence/` 实现存储类出站 Port；
- `outbound/messaging/` 实现消息发布类出站 Port；
- `outbound/external/` 实现外部系统或供应商类出站 Port；
- 出现其他真实技术类别时可以增加清晰命名的目录，不建立笼统的 `misc/` 或 `utils/`。

Adapter 可以依赖 `platform/` 暴露的无业务语义技术能力，以及依赖规则允许的有限、显式 `packages/` 公共出口；业务对象到表结构、Topic、外部 DTO、Prompt 或供应商请求的映射必须留在 Context Adapter。Adapter 不得成为隐藏业务规则的所有者；影响业务结果的判断应先回到 Use Case 或 Domain Model 规格确认。

### `src/index.ts`

Context 唯一公共代码入口。只导出其他 Context 或 App 实际需要的入站能力、边界类型和组装所需工厂。外部组件不得深层导入 `src/` 内部文件，供应商类型也不得从这里泄漏。

## `tests/`：四类验证

| 目录 | 职责 |
| --- | --- |
| `unit/` | 隔离验证 Domain Model 和 Use Case 的规则、状态与业务失败。 |
| `contract/` | 验证入站/出站 Adapter 与对应 Port 或外部协议契约一致。 |
| `integration/` | 验证 Context Adapter 与真实或容器化 Platform 技术的协作。 |
| `acceptance/` | 从 Context 入站边界验证 Use Case 规格中的 Scenario 和可观察结果。 |

测试文件使用 `<subject>.test.ts`。每个验收测试名称必须包含规格中的完整 Scenario ID；不得通过改号、删除场景或弱化断言来迁就实现。

## 命名规则

- 目录和文件使用有业务含义的英文 kebab-case；不要使用拼音、空格或含义不明的缩写。
- Context 名称使用稳定的业务能力名，不使用 `service`、`system`、`module` 等技术后缀。
- Domain Model 规格：`<domain-concept>.domain-model.md`。
- Use Case 规格、验证映射与实现：`<verb-noun>.use-case.md`、`<verb-noun>.verification-map.md`、`<verb-noun>.use-case.ts`。
- Port 规格与实现：`<capability>.inbound-port.*` 或 `<capability>.outbound-port.*`。
- 业务事件使用已经发生的事实命名，文件为 `<past-tense-event>.event.md`。
- 入站 Adapter：`<capability>.<technology>.in-adapter.ts`。
- 出站 Adapter：`<capability>.<technology>.out-adapter.ts`。
- 决策：三位序号加主题，`<NNN>-<decision-topic>.md`；序号不重复使用。
- TypeScript 类型使用 PascalCase，函数和变量使用 camelCase；文件仍保持 kebab-case。
- 禁止以 `utils`、`helpers`、`common`、`manager` 等模糊名称掩盖职责。

## 依赖方向

```text
App runtime
      │ 仅通过 Context 的 src/index.ts
      ▼
Inbound Adapter ──▶ Inbound Port / Use Case ──▶ Domain Model
                              │
                              ▼
                        Outbound Port ◀── Outbound Adapter ──▶ Platform / limited Package
```

必须遵守：

- Domain Model 不依赖 Use Case、Port、Adapter、Platform、Package、Tooling、Skill 或 App。
- Use Case 只依赖 Domain Model 与 Port，不依赖 Adapter、Platform 或 Package。
- Adapter 依赖 Port，并可依赖 Platform 与有限、显式的 Package；Port 不反向依赖 Adapter。
- Platform 与 Package 不依赖任何 Context；App、Tooling 和 Skill 不被 Context 生产代码依赖。
- App 只能通过 `src/index.ts` 使用 Context，不得深层导入。
- 一个 Context 如需另一个 Context 的能力，只能使用对方公开边界或已确认事件，并在双方 `context.md` 与按需创建的 `contexts/context-map.md` 中记录关系。
- Context 之间不得共享内部 Domain Model，也不得通过数据库表形成隐式依赖。

## 创建和变更流程

1. 先确认 `context.md` 的边界和 `glossary.md` 的词汇。
2. 编写或更新相关 Domain Model、Use Case、Port、Event 与 Decision 规格。
3. 确认 Rule、Scenario、输入、结果、业务失败和依赖方向没有歧义。
4. 按规格实现 Domain Model、Use Case、Port 与需要的 Adapter。
5. 在对应测试层验证规则、契约、集成和验收 Scenario。
6. 更新 Context `README.md` 导航，并运行该包和根级检查。

不要为未来可能出现的协议、数据库、事件或外部服务预建 Adapter 和抽象；出现真实需求时，再按本契约自然扩展。
