# 架构约束（Architecture）

> 本项目架构规则的**唯一真源**。`README.md` 仅作导览、`.ai/agent.md` 仅给 AI 操作指引，二者均不重复此处规则。
> 规则可执行：架构依赖与边界纯度由 [`.skills/xp-validation/SKILL.md`](../.skills/xp-validation/SKILL.md) 校验；DDD 战术规范（领域事件测试覆盖、聚合一致性、统一语言）由 [`.skills/ddd-validation/SKILL.md`](../.skills/ddd-validation/SKILL.md) 校验；均经 `scripts/` 接 CI / pre-commit。

## 风格

**DDD + XP + 六边形（Ports & Adapters）**。核心铁律——**依赖只能从外向内**（Clean Architecture 依赖规则）：
`adapters/inbound → features → domains`，`adapters/outbound → features(outbound port)`，`app` 注入实现，`domains` 无任何出边。

## 依赖方向

```mermaid
flowchart LR
    inbound["adapters/inbound · http/cli/ui"] -->|调用 inbound port| features
    features --> domains["domains · 纯内核 · 无依赖"]
    outbound["adapters/outbound · db/payment/cache"] -->|实现 outbound port| features
    features -. 经 outbound port 调用 .-> outbound
    app["app · 组装根"] -. 注入实现 .-> features
```

## 各层职责与禁止

| 层 | 职责 | 依赖 | 禁止 |
|----|------|------|------|
| `domains/` | 业务规则 / 不变量 / 状态机 / 领域服务（纯内核） | 无 | 任何 I/O、import feature/adapter |
| `features/` | 用例编排：查 → 校验 → 调外部 → 存 → 发事件 | `domains` + ports | 直连 DB/SDK、写业务规则 |
| `adapters/inbound` | 驱动侧：http/cli/graphql/ui，调 feature inbound port | feature inbound port | 含业务逻辑 |
| `adapters/outbound` | 被驱动侧：db/payment/cache，实现 feature outbound port | feature outbound port | 含业务逻辑、被反向依赖 |
| `shared/` | 业务无关通用件（errors/log/utils/types） | 无业务 | 沉淀业务概念 |
| `app/` | 组装根：DI、装配、入口（仅装配） | 全部 | 写业务逻辑 / 用例流程 |

哲学：**业务是稳定内核，技术是可替换外壳**——feature 定义 inbound/outbound ports，adapter 实现，app 注入（依赖倒置）。

## 演进式设计（YAGNI · 简单设计）

只为**当前已知需求**写代码，不为臆测的未来预留抽象与扩展点（YAGNI）。设计按 Kent Beck 简单设计四原则排序：
**① 通过测试 → ② 意图清晰 → ③ 无重复 → ④ 元素最少**。
结构随真实需求生长（单文件 → 文件夹 → 限界上下文），由架构校验（fitness function）守住边界——**演进式架构，而非一次到位**。

## 端口与领域约定

- **端口归属**：所有 port（inbound 用例接口、outbound 依赖接口）定义在 `features/`，由 adapter 实现；domain 不定义 port。
- **领域服务**：跨实体、不属于单一实体的业务逻辑放 `domains/`，勿漏到 feature。
- **聚合即一致性边界**：一次事务只修改一个聚合；跨聚合用 **ID 引用**，靠领域事件达成最终一致。
- **聚合与上下文成长**：domain 起步用单文件；变复杂时升级为文件夹（聚合根 + VO + 事件 + 领域服务）；多上下文再按 bounded context 分组。
- **领域事件**：domain 产出事件，feature 经 EventBus（outbound port）派发，处理器作为 feature；adapter 实现具体总线（内存 / MQ）。事件须有发有收。
- **边界转换 / 防腐**：adapter 负责内外模型转换（外部 DTO ↔ 领域模型）——**领域类型不外汄、外部类型不内侵**；对接外部 / 遗留系统时，outbound adapter 充当防腐层（ACL）。
- **横切关注点不进 domain**：日志 / 指标 / 追踪不写入 domain——domain 用领域事件 / 返回结果表达“发生了什么”，由 features 或用例装饰器记录；`shared` 只提供 `Logger` 等**纯接口**，实现由 adapter 提供、app 注入。

## 限界上下文（Bounded Contexts）

<!-- 列出本项目的限界上下文及其边界；起步可留空，随 domain 出现增补。
预留：出现第 2 个上下文时增补"关系"列做上下文映射（上游 U / 下游 D / 防腐 ACL / 共享内核 SK）；
单上下文阶段无需填写，避免过度设计。
示例：
| 上下文 | 职责 | 关键聚合 | 关系 |
|--------|------|----------|------|
| ordering | 下单与履约 | Order, OrderLine | 上游，被 billing 依赖（U）|
| billing  | 计费与支付 | Invoice, Payment | 下游，经 ACL 消费 ordering（D, ACL）|
-->

## 例外与偏离

<!-- 如确需偏离上述规则，在此登记：偏离点 · 原因 · 范围 · 关联 ADR 编号。
无偏离则保持空。每条偏离都应有 decisions/ 下对应的 ADR。 -->
