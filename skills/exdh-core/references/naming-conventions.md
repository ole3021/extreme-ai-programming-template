# 命名约定

本文统一项目目录、文档、源码、测试、Workspace 包、Skill 和业务标识符的命名。名称必须能够直接表达所有权与职责，不应要求读者打开文件后才能判断内容归属。

本文只规定稳定的命名关系；当前模板的 Bun Workspace、模板工具交付与 App 运行时自治见 [工具链与运行时配置](toolchain-and-runtime.md)。

## 通用规则

- 除固定生态文件和隐藏目录外，目录名与文件名使用小写 ASCII `kebab-case`，例如 `<context-name>`、`<use-case>.use-case.ts`。
- 固定文件保留精确拼写：`README.md`、`AGENTS.md`、`SKILL.md`、`package.json`、`tsconfig.json`、`main.ts` 和 `index.ts`。
- 业务名词使用所属 Context 的 `glossary.md` 中已确认的统一语言；同一概念不得在文档、代码与测试中使用不同同义词。
- 名称使用完整、可搜索的词，避免不通用缩写。行业内已确认的缩写可以使用，但必须在词汇表中定义。
- 名称描述稳定职责，不描述团队、环境、迭代编号或临时实现位置。
- 除 Adapter、Platform 与 Tooling 的技术槽位外，业务文件名不得以数据库、HTTP、消息协议或供应商命名。
- 文件移动或重命名不得顺带更改 Use Case、Rule、Scenario、Acceptance Criterion ID 或 Event 语义。
- 同一目录中不得存在仅大小写不同的名称。

## 顶层目录与根文件

顶层职责目录使用以下精确名称：

| 路径 | 命名职责 |
| --- | --- |
| `contexts/` | 以业务边界命名的 Context 包与 Context Map |
| `apps/` | 以运行边界或交付产品命名的最终交付包 |
| `platform/` | 以技术能力命名的基础设施与横切模块 |
| `packages/` | 以明确、无业务语义的复用能力命名的生产包 |
| `tooling/` | 以开发期检查、维护或生成能力命名的工具包 |
| `skills/` | 以 Skill ID 命名的可编辑 Skill 真源 |
| `docs/` | 以主题命名的项目级、人类可读说明 |

以下根路径使用精确拼写：

| 路径 | 命名职责 |
| --- | --- |
| `contexts/context-map.md` | 当前真实 Context 及其关系图 |
| `exdh.json` | 项目语义配置 |
| `package.json` | 根 Workspace 清单 |
| `bun.lock` | Bun Workspace 唯一依赖锁文件 |
| `tsconfig.json` | TypeScript 根配置 |
| `AGENTS.md` | 仓库级 AI 协作规则 |
| `README.md` | 项目入口 |
| `.gitignore` | Git 忽略规则 |

## Context 命名

### Context 目录

- 使用稳定的业务能力或业务边界名：`contexts/<context-name>/`。
- `<context-name>` 是业务语言中的名词或名词短语，不使用团队名、技术名、数据库名或部署方式。
- Context 名称在仓库内唯一。
- Context 重命名时，Context Map、包名和所有公开引用中的名称必须保持一致。

### Context 根文件

| 文件 | 命名职责 |
| --- | --- |
| `README.md` | Context 导航入口 |
| `context.md` | Context 责任、边界之外、语义所有权和外部关系 |
| `glossary.md` | 统一业务术语及禁止混用的同义词 |
| `package.json` | 包身份、公开出口和检查脚本 |
| `tsconfig.json` | 本 Context 的 TypeScript 配置 |

## 规格文档命名

| 规格类型 | 路径格式 | 名称含义 |
| --- | --- | --- |
| Domain Model | `specs/domain-models/<domain-concept>.domain-model.md` | 已确认的领域概念、状态与不变量 |
| Use Case | `specs/use-cases/<verb>-<object>.use-case.md` | 使用动词开头表达业务意图 |
| Verification Map | `specs/use-cases/<verb>-<object>.verification-map.md` | 对应 Use Case 的机械追溯映射 |
| Inbound Port | `specs/ports/inbound/<capability>.inbound-port.md` | 外部可请求的业务能力 |
| Outbound Port | `specs/ports/outbound/<capability>.outbound-port.md` | Context 所需的外部能力或资源 |
| Event | `specs/events/<past-tense-event>.event.md` | 已发生的业务事实 |
| Decision | `specs/decisions/NNN-<decision-title>.md` | 三位递增序号和简短决策主题 |

补充规则：

- `<verb>-<object>` 表达具体业务动作，不使用 `handle-*`、`process-*` 等缺少业务含义的泛化动词。
- Verification Map 必须与配对的 Use Case 位于同一目录，并使用完全相同的 `<verb>-<object>`；不得独立命名或写成 `<verb>-<object>.use-case.verification-map.md`。
- Port 名称表达能力，不包含供应商或实现技术；具体技术只出现在 Adapter 名称中。
- Event 名称表达不可变的已发生事实，不使用命令式或未来式名称。
- Decision 序号只表示所属 Context 内的记录顺序；删除记录后不得复用旧序号。

## Use Case、Rule、Scenario 与 Acceptance Criterion ID

- Use Case ID 使用 `UC-<STABLE-SCOPE>`。
- Rule ID 使用 `RL-<STABLE-SCOPE>-NNN`。
- Scenario ID 使用 `SC-<STABLE-SCOPE>-NNN`。
- Acceptance Criterion ID 使用 `AC-<STABLE-SCOPE>-NNN`。
- `<STABLE-SCOPE>` 使用 Context 内稳定且唯一的业务范围，通常取对应 Use Case 或 Domain Model 名称并转换为大写连字符形式；不得使用目录位置、团队名或技术名。
- `NNN` 是从 `001` 开始的三位序号；完整 ID 必须在 Context 内唯一。所有 ID 创建后不得因排序、移动、重命名、删除或重构而改变或复用。
- Acceptance Test 标题必须原样包含对应 Scenario ID；主要 Acceptance Test 应在相应断言附近保留 AC ID。
- `Scenario`、`Given`、`And`、`When`、`Then` 关键字保持英文；描述正文使用 `exdh.json` 指定的语言。

格式示意仅说明命名占位符，不代表真实业务：

```text
Use Case: UC-<STABLE-SCOPE>

Rule: RL-<STABLE-SCOPE>-001

Scenario: SC-<STABLE-SCOPE>-001
Given ...
And ...
When ...
Then [AC-<STABLE-SCOPE>-001] ...
```

## TypeScript 源码命名

### Domain Model

```text
src/domain-models/<domain-concept>/
├── <domain-concept>.ts
├── <domain-concept>-id.ts
└── <domain-concept>-status.ts
```

- 领域对象主文件与目录同名。
- Value Object 使用其业务名称，例如 `<concept>-id.ts`、`<concept>-number.ts`。
- 状态类型使用 `<concept>-status.ts`，不得使用不表明所属概念的 `status.ts`。
- 领域服务确有明确名称时使用 `<business-capability>.domain-service.ts`，不得创建泛化的 `domain-service.ts`。

### Use Case

- 文件格式为 `src/use-cases/<verb>-<object>.use-case.ts`。
- `<verb>-<object>` 必须与对应的 `.use-case.md`、`.verification-map.md` 和 Acceptance Test 一致。
- 一个文件名表达一个公开业务意图，不使用 `common-use-case.ts`。

### Port

- Inbound Port：`src/ports/inbound/<capability>.inbound-port.ts`。
- Outbound Port：`src/ports/outbound/<capability>.outbound-port.ts`。
- 文件 stem 必须与对应 Port 规格一致。
- 接口或类型名使用 `<Capability>InboundPort`、`<Capability>OutboundPort`，不添加 `I` 前缀。
- 输入和结果类型使用 `<Action>Input`、`<Action>Result`；业务失败使用能够表达业务含义的具体名称，不使用裸 `ErrorResult`。

### Adapter

Adapter 文件名同时表达能力、技术和方向：

- Inbound Adapter：`<capability>.<protocol>.in-adapter.ts`。
- Outbound Adapter：`<capability>.<technology-or-protocol>.out-adapter.ts`。

目录与文件名共同表达分类：

```text
src/adapters/inbound/<protocol>/<capability>.<protocol>.in-adapter.ts
src/adapters/outbound/persistence/<capability>.<database>.out-adapter.ts
src/adapters/outbound/messaging/<capability>.<broker>.out-adapter.ts
src/adapters/outbound/external/<capability>.<protocol>.out-adapter.ts
```

- `<protocol>`、`<database>` 和 `<broker>` 使用通用技术名，不使用环境名或实例名。
- Adapter 导出类使用 `<Capability><Technology>InAdapter` 或 `<Capability><Technology>OutAdapter`。
- Adapter 不使用 `service`、`manager` 或 `handler` 隐藏方向和职责。

### 公共出口

- Context、Platform、Package 与 Tooling 的 TypeScript 源码包公共入口固定为 `src/index.ts`；App 使用自身运行时声明的入口。
- `index.ts` 只显式导出对外使用的符号，不使用无法审查边界的全量递归导出。
- 除包公共入口外，不为每个目录机械创建 `index.ts`。

## 测试文件命名

测试文件统一使用 `<subject>.test.ts`，由所在目录表达验证类型：

| 测试目录 | 文件格式 | 主要职责 |
| --- | --- | --- |
| `tests/unit/` | `<subject>.test.ts` | Domain Model 和纯业务逻辑 |
| `tests/contract/` | `<port-or-api>.test.ts` | Port 或公共 API 契约 |
| `tests/integration/` | `<adapter-or-boundary>.test.ts` | Adapter 与真实技术边界 |
| `tests/acceptance/` | `<use-case>.test.ts` | Use Case 的验收 Scenario |

- `<subject>` 必须能映射到对应规格或源码，不使用 `test1.ts`、`misc.test.ts`。
- Acceptance Test 的 `describe` 或 `test` 标题必须包含完整 Scenario ID。
- 一个测试文件可以覆盖同一规格的多个 Scenario，不得把无关 Use Case 混入同一文件。

## Platform 命名

- Platform 目录按技术能力命名，不按业务用途命名。
- 固定分类使用 `infrastructure/`、`observability/`、`security/`、`configuration/` 和 `testing/`。
- 下级目录使用具体能力或技术，例如 `database/postgres/`、`messaging/kafka/`、`cache/redis/`、`logging/`。
- 公共类型和文件表达技术职责，例如 `<technology>-client.ts`、`transaction.ts`、`logger.ts`；不得使用 `platform-service.ts` 或 `common.ts`。
- `dev`、`staging`、`prod` 等环境名称属于配置值，不作为实现目录分叉。

## App 命名

- Runtime App 可以使用 `<scope>-<runtime-kind>`，其中运行形态例如 `api`、`worker`、`scheduler`、`mcp`、`cli`、`web-app` 或 `mobile-app`。
- Distribution App 使用能够表达交付产品的 `<product-name>`，不要求数据型 App 使用 runtime kind。
- 包名、App 目录名和交付职责必须一致且可搜索；使用包命名空间时，目录名应与包名最后一段保持可辨识的一致关系。
- 一个 App 服务多个 Context 且没有单一业务范围时，使用明确的产品或渠道名称；不得使用 `app1`、`server`、`backend` 等模糊名称。

TypeScript Runtime App 可以使用以下约定文件；其他运行时使用其生态的原生名称和结构，只按实际需要创建：

| 文件 | 命名职责 |
| --- | --- |
| `src/main.ts` | 最小进程入口 |
| `src/bootstrap.ts` | 启动顺序与生命周期 |
| `src/container.ts` | 依赖组合根 |
| `src/config.ts` | 运行配置入口 |
| `src/routes.ts` | API 路由注册 |
| `src/consumers.ts` | 消息消费者注册 |
| `src/jobs.ts` | 定时任务注册 |
| `src/tools.ts` | MCP Tool 注册 |
| `src/commands.ts` | CLI Command 注册 |

Distribution App 的构建入口、manifest、schema 和资源路径使用能表达发布职责的名称。生成目录遵循该 App 声明的工具链并必须忽略；数据型 App 不创建无意义的运行时文件。

## Package 命名

- 复用包目录使用 `packages/<package-name>/`，其中 `<package-name>` 是具体、稳定、可独立理解的技术能力名。
- 包名不得包含某个 Context 独占的业务术语，也不得使用 `common`、`shared`、`base`、`utils` 等泛化名称。
- 入口文件使用 `src/index.ts`；其他源码文件按所提供的具体能力命名。
- 使用包命名空间时，包名格式遵循所选工具链；目录名与包名最后一段保持一致。

## Tooling 命名

- 工具目录使用 `tooling/<tool-name>/`，其中 `<tool-name>` 表达工具检查或维护的对象与动作，例如 `dependency-checker`、`scenario-id-checker`。
- 不使用 `tools/`、`scripts/`、`dev-utils/` 等平行顶层目录代替 `tooling/`。
- 可执行入口按形态命名为 `src/cli.ts`、`src/index.ts` 或具体动作名，例如 `src/check-dependencies.ts`。
- 工具测试使用 `<subject>.test.ts`；Fixture 使用能表达被模拟结构的名称，不使用 `sample1`、`data` 或 `tmp`。

## Skill 与发现链接命名

Skill 真源使用以下结构：

```text
skills/<skill-id>/
├── SKILL.md
├── agents/
│   └── openai.yaml
├── references/
│   └── <reference-topic>.md
├── scripts/
│   └── <action>.<extension>
└── assets/
    └── <descriptive-name>.<extension>
```

- `<skill-id>` 使用稳定、清晰的小写 `kebab-case`，表达能力或工作流，例如 `exdh-core`。
- Skill 入口必须精确命名为 `SKILL.md`；其 frontmatter `name` 与 `<skill-id>` 保持一致。
- `references/`、`scripts/`、`assets/` 和 `agents/` 使用以上精确复数名称。
- Reference 文件按主题命名为 `<reference-topic>.md`，不使用 `reference-1.md` 或 `notes.md`。
- Script 文件使用动作名称，例如 `validate-links.ts`、`check-structure.sh`。
- Asset 文件使用可识别用途的名称，不使用 `template-final`、`new` 或带日期的临时名称。

Agent 发现视图使用以下精确相对符号链接：

```text
.agents/skills/<skill-id> -> ../../skills/<skill-id>
.claude/skills/<skill-id> -> ../../skills/<skill-id>
```

- 两个链接名必须与目标 `<skill-id>` 完全一致。
- `.agents/skills/` 与 `.claude/skills/` 中不使用别名、版本后缀或仅大小写不同的链接名。
- 发现目录中不得以普通目录或文件复制 Skill 内容。

## Docs 命名

- `docs/` 中的文档按主题使用 `<topic>.md`，例如 `project-structure.md`。
- 目录级导航入口使用 `README.md`，不使用 `index.md` 与 `README.md` 表达同一职责。
- 文档名不使用 `final`、`new`、`latest`、日期或作者名区分版本；同一主题保持稳定路径。

## 临时文件命名

- 仓库内临时工作目录使用根路径 `.temp/`，不创建平行的 `tmp/`、`temp/`、`scratch/` 或 `working/`。
- 临时任务目录使用 `.temp/<task-or-tool-name>/`，其中名称仍采用小写 `kebab-case` 并表达用途。
- 临时文件使用描述性名称；除非外部工具强制要求，不使用 `file1`、`test`、`new` 或随机名称作为长期可见标识。
- `.temp/` 中的名称不得被正式文档、包清单或源码当作稳定公共路径引用。

## TypeScript 标识符

- 类型、接口、类和枚举使用 `PascalCase`。
- 函数、方法、变量和对象属性使用 `camelCase`。
- 真正常量使用 `SCREAMING_SNAKE_CASE`；普通 `const` 变量仍使用 `camelCase`。
- 布尔值使用 `is`、`has`、`can`、`should` 等可判断前缀。
- 工厂函数使用 `create<Thing>`，解析函数使用 `parse<Thing>`，映射函数使用 `to<Target>` 或 `from<Source>`。
- 不使用匈牙利命名，不为接口添加 `I`，不为抽象类添加 `Abstract`，除非该词本身具有业务含义。
- 业务失败类型使用业务词汇；技术异常在边界处转换，不以供应商异常名进入 Use Case API。

## Workspace 包名

- 包名必须全仓唯一，并与目录职责保持一致。
- 使用包命名空间时，格式遵循所选工具链；未使用命名空间时使用唯一的 `kebab-case` 名称。
- Context、App、Platform、Package 与 Tooling 包不得共享同一个包名；必要时由包名显式保留运行形态或能力后缀。
- `package.json` 的 `name`、`exports` 和源码公开入口必须同步使用当前名称，不保留已失效别名。

## 禁止的泛化名称

除引用第三方固定 API 外，新建代码不得使用以下名称作为无边界容器：

- `common`
- `misc`
- `utils`
- `helpers`
- `shared`
- `base`
- `manager`
- `service`

确有类似职责时，必须使用能够回答“谁拥有、提供什么能力”的具体业务名或技术名。

## 命名审查清单

新增或重命名路径前确认：

1. 名称来自业务词汇表或明确技术能力。
2. 从路径和后缀可以判断层级、方向与职责。
3. Use Case 规格、Verification Map、实现与 Acceptance Test 使用相同的 `<verb>-<object>`。
4. Port 名称没有泄漏具体 Adapter 技术。
5. Event 使用已发生事实的语义。
6. UC、RL、SC 与 AC ID 稳定、唯一且没有复用。
7. Workspace 包名与目录名一致且全仓唯一。
8. Skill 真源与两个发现链接使用相同 Skill ID。
9. 临时内容位于 `.temp/`，正式路径没有使用临时版本名称。
10. 名称不是泛化代码桶，也不依赖团队、环境或日期等易变信息。
