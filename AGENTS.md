# AI 协作规则

本文件适用于整个仓库。更深层目录可以补充本地实现说明，但不能放宽这里的语义所有权、依赖方向、命名或验收要求。

## 人与 AI 的责任

- 人拥有业务语言、Context 边界、Domain Model、业务决策、Rule、Scenario、Port、Event 和架构取舍的最终决定权。
- AI 可以在已确认约束内完成局部类型设计、实现、测试、Adapter、运行组装和保持行为不变的重构。
- AI 不得为了迁就代码或测试，静默新增、删除或改变业务术语、规则、失败语义、验收结果或 Context 边界。
- 规格存在缺失、冲突或会改变结果的歧义时，AI 必须指出具体缺口并等待人确认，不能用实现猜测业务答案。

## 修改前的读取顺序

1. 读取根 `exdh.json`、`README.md` 和本文件。
2. 读取 `skills/exdh-core/SKILL.md`，并按其路由读取本次任务涉及的 References。
3. 读取目标 Context 的 `README.md`、`context.md` 和 `glossary.md`。
4. 沿 Context 导航读取相关 `specs/domain-models/`、`specs/use-cases/`、`specs/ports/`、`specs/events/` 与 `specs/decisions/`。
5. 再读取受影响的 `src/`、公开入口、Platform、Package、Tooling、App、包清单与测试。

开始实现前，必须能够明确指出本次变更对应的业务边界、Rule、Scenario、Port，以及被允许修改的组件。

## 规格与实现位置

- `context.md` 定义 Context 的责任、边界之外及对外关系。
- `glossary.md` 定义该 Context 的统一业务语言。
- `specs/domain-models/*.domain-model.md` 定义领域对象、状态与跨用例不变量。
- `specs/use-cases/*.use-case.md` 定义业务功能、Rules、输入、结果、失败和验收 Scenarios。
- `specs/ports/inbound/*.inbound-port.md` 定义外部驱动 Context 的能力。
- `specs/ports/outbound/*.outbound-port.md` 定义 Context 所需的外部能力。
- `specs/events/*.event.md` 定义业务事件语义。
- `specs/decisions/NNN-*.md` 记录已确认且需要保留原因的 Context 决策。
- `src/` 实现上述当前规格；同一业务事实只在一处成为权威定义。

AI 可以维护实现映射和机械链接，但未经确认不能改变规格中的业务语义。

## 依赖方向

完整规则以 `skills/exdh-core/references/dependency-rules.md` 为唯一真源。修改导入、包清单、公开出口或组装前必须读取它，不得在本文件维护第二份依赖矩阵。

最低门槛是：Domain Model、Use Case 和 Port 不依赖 Platform、Package、Tooling、Skill 或 App；Adapter 只能按规则使用 Platform 与有限、显式的 Package；Platform 与 Package 不得反向依赖业务或 App；生产源码不得依赖 Tooling 或 Skill。App 的源码依赖、Distribution App 的构建文件输入和发布后的外部安装关系必须按真源规则区分。

跨 Context 协作必须先按 `skills/exdh-core/references/context-map-rules.md` 确认；满足创建条件时，将真实关系记录在 `contexts/context-map.md`。

## Adapter 与 App

- HTTP、Kafka、CLI 等 Inbound Adapter 位于所属 Context 的 `src/adapters/inbound/`。
- Persistence、Messaging、External 等 Outbound Adapter 位于所属 Context 的 `src/adapters/outbound/`。
- Adapter 只转换协议、调用 Port 或实现 Port，不拥有业务规则。
- `apps/` 保存具有独立交付生命周期的最终单元：Runtime App 负责启动与组装，Distribution App 负责发布组装；具体形态与文件按结构真源按需选择。
- 通用数据库客户端、Kafka 客户端、Redis、LLM、日志、指标、追踪、安全和测试设施属于 `platform/`，不得混入业务语义。
- 业务中立的生产基础能力按需进入具体命名的 `packages/`；开发期检查与维护能力按需进入 `tooling/`。

## Scenario 驱动测试

- 每个验收 Scenario 必须有至少一个测试名称包含完全相同的 Scenario ID。
- `tests/unit/` 验证 Domain Model 和纯函数；`tests/contract/` 验证 Port 或公开 API 契约；`tests/integration/` 验证 Adapter 与真实技术边界；`tests/acceptance/` 验证 Use Case Scenario。
- Acceptance Test 必须验证 `Given`、`And`、`When`、`Then` 中可观察的业务结果，不得只断言内部调用。
- 重构必须保持所有已确认 Scenario；新增行为必须先获得对应规格。
- 运行受影响组件的原生检查，并在条件允许时运行根 `bun run check`、`bun run typecheck` 与 `bun run test`。不要使用裸 `bun test` 扫描仓库。

## 结构增长纪律

- 小型、中型、大型项目遵循 `skills/exdh-core/references/project-structure.md` 和 `skills/exdh-core/references/project-evolution.md` 中的同一结构；规模只决定激活多少目录，不改变职责与依赖方向。
- 不适用的目录可以不创建，也不使用空文件占位。
- 当真实需求出现时，在规范位置增量增加或重构，不创建 `common`、`misc`、`helpers`、`utils` 等平行代码桶。
- 新 Context、Package 和 Tooling 组件是一级 Bun Workspace 包。Platform 目录仅在需要独立复用和验证时增加 `package.json` 成为 Workspace 包；App 只有在采用兼容 `package.json` 时才加入根 Workspace。
- 每个 Workspace 包必须声明适合其形态的交付表面与原生检查；只有存在 TypeScript 源码或检查时才需要薄 `tsconfig.json` 与明确 `include`。
- 文件与目录命名遵循 `skills/exdh-core/references/naming-conventions.md`。

## 工具链与交付运行时

- 本模板的安装、Workspace 协调、开发检查、内部 Tooling 和构建使用 Bun，并共享根 `bun.lock`。
- 模板自身发布的可执行工具和 JavaScript 工具包以 Node.js 为目标运行时；这一约束不得扩大到用户 App。
- App 可以使用 Web、Mobile、Node.js、Bun、Python 或其他运行时和依赖；用户负责安装额外环境，AI 按该 App 声明的原生工具实施和验证。
- 包清单、构建输出、App 运行时自治与验证要求以 `skills/exdh-core/references/toolchain-and-runtime.md` 为唯一真源。

## Skills 与工作区保护

- `skills/` 是 Skill 内容唯一可编辑真源；`.agents/skills/` 和 `.claude/skills/` 只能保存指向根 Skill 的相对符号链接。
- `skills/exdh-core/` 是目录、依赖、命名和结构演进规则的唯一真源；README、AGENTS 与 `docs/` 只能提供导航或不可独立解释的摘要。
- 保留不属于当前任务的用户改动，不擅自清理、恢复、暂存或覆盖文件。
- 不复制生成物、缓存、依赖目录或临时文件到正式结构。
- `.temp/` 只用于被忽略的临时工作，不保存规范、业务事实或项目状态。

## Backup 保护

- `backup/` 是只读、本地且被忽略的迁移参考，不属于项目结构、Workspace、测试、检查或发布物。
- 未经用户明确发起迁移任务，不复制、修改、删除、格式化或依赖其中的文件。
- 旧 Contract、Library、Tool、Doctor、CLI、Demo 或 Skill 必须逐项重新确认后才能迁移。

## 能力确认

Skill 激活自动化、生成器和发布组装可以在具体输入、输出、消费者及发布边界确认后实施；任何新增业务语义、Context、Use Case、Port 或验收结果仍须先由人确认。
