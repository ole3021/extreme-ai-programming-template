# Context Map 规则与模板

本文定义 Context Map 的登记协议、字段、模板、更新流程与审查要求。它是可复用的项目组织规范，不保存任何项目的真实 Context、关系或当前状态。

## 真正数据的位置与创建时机

- 真实项目的 Context Map 按需创建在根目录 `contexts/context-map.md`。
- 只有项目出现多个真实 Context，或出现跨 Context 关系时，才创建 `contexts/context-map.md`；单一 Context 且不存在跨 Context 关系时不创建空文件占位。
- 创建后，`contexts/context-map.md` 是该项目真实 Context 及其关系的权威登记。
- 本 Reference 只规定协议和模板，不得被当作真实登记，也不得填入项目实例状态。
- 目录结构示例中的 Context 名称不构成登记，不得据此创建业务规格或实现。

## 地图规则

- 每个 `contexts/<context-name>/` 必须在真实 Context Map 中登记一次，名称与目录名、包名保持一致。
- 没有登记的目录不得被视为已确认的业务 Context。
- 没有登记的关系默认不允许实现跨 Context 依赖、事件订阅、共享存储或隐式调用。
- 每条关系必须明确上游语义所有者、下游使用者、方向、协作方式、公开契约和失败边界。
- Context 只能通过公开 Inbound Port、Outbound Port、Event 或 App 编排协作。
- Context 不得共享可变领域对象，也不得以共同读写数据库表代替显式关系。
- 新增、删除、拆分、合并或重命名 Context，以及改变关系方向或契约，必须先由人确认，再更新真实 Context Map。

## Context 清单

真实 Context Map 使用以下表格登记 Context：

| Context | 包 | 责任摘要 | 明确不负责 | 统一语言 | 状态 | 负责人 | 边界文档 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `<context-name>` | `<package-name>` | `<拥有的业务能力>` | `<边界之外>` | `<glossary.md 链接>` | `proposed / active / deprecated` | `<owner>` | `<context.md 链接>` |

填写要求：

- “责任摘要”只描述该 Context 拥有的业务语义，不罗列技术实现。
- “明确不负责”写出最容易混淆但属于其他边界的职责。
- 状态为 `proposed` 时不得据此实现未确认业务；只有 `active` 表示当前有效边界。
- “负责人”可以是明确角色或团队，不以临时开发者替代业务所有权。

## 关系清单

真实 Context Map 使用以下表格登记关系：

| 关系 ID | 上游 Context | 下游 Context | 关系模式 | 交互方式 | 公开契约 | 语义所有者 | 失败与一致性边界 | 组装位置 | 状态 | 决策记录 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `REL-NNN` | `<upstream>` | `<downstream>` | `<relationship-pattern>` | `sync / async / app-orchestration` | `<Port 或 Event 链接>` | `<owner>` | `<failure-and-consistency>` | `<app 或 adapter>` | `proposed / active / deprecated` | `<decision-link>` |

### 字段说明

- `关系 ID`：使用 `REL-NNN`，三位序号一经使用不得复用。
- `上游 Context`：拥有被交换业务语义的一方，不等同于网络请求发起方。
- `下游 Context`：消费或适配上游语义的一方。
- `关系模式`：使用已确认的 Context Mapping 模式，例如 `customer-supplier`、`partnership`、`conformist`、`anti-corruption-layer` 或 `published-language`；不得只写“依赖”。
- `交互方式`：明确同步调用、异步事件或 App 编排。一个关系包含多种方式时应拆成多行。
- `公开契约`：直接链接具体 Inbound Port、Outbound Port 或 Event 规格，不链接内部实现。
- `语义所有者`：说明谁决定字段含义、生命周期、兼容性和业务失败。
- `失败与一致性边界`：说明超时、拒绝、重复、乱序、部分失败或最终一致性由哪一方处理；未适用项应明确写出。
- `组装位置`：指出连接双方的 Context Adapter 或 App，不填写抽象的“系统”。
- `状态`：只有 `active` 关系允许进入生产实现。
- `决策记录`：链接解释该关系取舍的 Context Decision；简单且无争议的关系可以标记为 `not-required`。

## 单个 Context 登记模板

为每个真实 Context 增加以下二级标题。模板中的占位符必须全部替换，不得作为有效内容保留。

```markdown
## <context-name>

- 状态：proposed | active | deprecated
- 包：<package-name>
- 负责人：<role-or-team>
- 边界文档：<relative-link-to-context.md>
- 词汇表：<relative-link-to-glossary.md>

### 负责

- <owned-business-capability>

### 不负责

- <explicitly-out-of-scope-capability>

### 公开入口

- Inbound Ports：<links-or-none>
- Outbound Ports：<links-or-none>
- Events：<links-or-none>

### 关系

- <REL-NNN-or-none>
```

## 关系登记模板

新增关系时，除更新关系清单外，还应补充可审查的细节：

```markdown
### REL-NNN — <relationship-title>

- 状态：proposed | active | deprecated
- 上游 Context：<context-name>
- 下游 Context：<context-name>
- 关系模式：<relationship-pattern>
- 交互方式：sync | async | app-orchestration
- 请求或触发方向：<source> -> <target>
- 语义所有者：<context-name>
- 公开契约：<port-or-event-links>
- 边界转换：<adapter-or-anti-corruption-layer>
- 失败处理：<owner-and-observable-result>
- 一致性：<transactional-or-eventual-boundary>
- 幂等与重试：<policy-or-not-applicable>
- 组装位置：<app-or-adapter-path>
- 决策记录：<link-or-not-required>
```

## 更新流程

1. 人确认业务边界、统一语言和语义所有者。
2. 在 Context 的 `context.md` 与 `glossary.md` 中形成边界定义。
3. 当创建条件满足时创建 `contexts/context-map.md`，并将 Context 以 `proposed` 状态登记。
4. 确认相关 Port、Event、失败与一致性规则，并登记关系。
5. 关系与边界获得确认后改为 `active`，再实现源码、Adapter 和 App 组装。
6. 运行依赖、类型和测试检查，确认没有深层导入或未登记关系。

## 变更审查清单

- 是否已经满足创建 `contexts/context-map.md` 的条件，避免为空结构预建文件。
- Context 名称、目录名、包名与词汇表是否一致。
- 每项业务语义是否只有一个明确所有者。
- 上游与下游是否按语义所有权判定，而不是按网络方向猜测。
- 每条关系是否链接到具体公开 Port 或 Event。
- 同步失败、异步重复与最终一致性是否有明确责任方。
- 是否存在共享数据库、共享可变领域对象或深层导入形成的隐式关系。
- App 是否只负责组装，Adapter 是否只负责边界转换。
- 删除或弃用关系后，相关包依赖、代码、配置和测试是否同步清理。
