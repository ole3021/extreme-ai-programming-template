# AI Agent 规则

> 所有 AI 编码工具（Claude Code / opencode / Cursor 等）的**唯一标准规则源**。

---

## 1. 开始前必读

按序读：`.human/*`（约束）→ `.ai/index.md`（系统入口）→ `.ai/current.md`（现状）→ 本文件（规则）。

技能目录：`.skills/`（每个技能一个目录，入口为 `SKILL.md`，目录名即命令名）。

> 心智模型：**人写"为什么"与"边界"，AI 写"是什么"与"怎么做"，代码证明"它能跑"。**

---

## 2. 结构与职责

顶层：`src/`+`tests/` = 事实层 · `.human/` = 约束（人）· `.ai/` = 认知+变更（AI）· `scripts/` = 工具 · `contracts/` = 外部契约（可选）。

**架构规则（依赖方向、各层职责与禁止、端口与领域约定）的唯一真源是 [`.human/architecture.md`](../.human/architecture.md)**——开工前必读。本节不重复规则，只给应用规则的操作指引：

口诀：规则→`domains` · 编排→`features` · 技术→`adapters`（入/出） · 通用→`shared` · 接线→`app`。
反模式：feature 写规则→下沉 domain；domain 写 `db.query`→上移 feature 经 port；adapter 塞业务→退回 domain。

---

## 3. 变更留痕：RFC 与 ADR

**RFC**（`.ai/rfcs/`，编号命名、永存不删）记录一次变更的"为什么与怎么权衡"。它的价值：

- 代码 / `.ai/` 只反映"现在"，RFC 补上"为什么变成这样"与被放弃的方案；
- 它是门控流程里那份"待人确认的提案"（含问题、提案、影响、决策状态）；
- 防止 `.ai/` 现状被覆盖后历史推理丢失，让现状层得以保持极简；
- 可追溯、可回滚，XP 友好。

| | **RFC**（`.ai/rfcs/`） | **ADR**（`.human/decisions/`） |
|--|------------------------|-------------------------------|
| 内容 | 变更的过程与提案（可 pending / 被否） | 已敲定的架构级结论 |
| 主笔 | AI 起草 | 人拍板 |
| 生命周期 | 提出 → 讨论 → 决定，永存 | 单向、不可变 |
| 粒度 | feature / 领域级演化 | 全局架构决策 |

**RFC 留过程，ADR 留结论**；RFC 若产生架构级定论可"晋升"为 ADR。
四类信息不重复：**过程在 RFC · 结论在 ADR · 现状在 `.ai/` · 事实在 `src/`**。

---

## 4. 工作流门控规则

新增 / 修改功能时按门推进，**上一门未过不得进下一门**：

### 门 1 · 开工前
读 `.human/*` 与 `.ai/index.md`、`.ai/current.md`；用业务语言复述需求，提澄清问题，直到边界清晰。**不猜需求。**

### 门 2 · 设计（写代码前）
定位涉及的 domain / feature（新增 / 调整 / 废弃），按 §2 核对依赖与边界；写 RFC（`.ai/rfcs/`：问题 · 提案 · 取舍 · 影响 · 状态=pending）。**等人确认；未确认不写代码。**

### 门 3 · 实现（TDD）
红 → 绿 → 重构：先写失败测试再实现。按 §2 口诀归位：规则→`domains` · 编排→`features` · 技术→`adapters`。

### 门 4 · 合并前
跑 [`.skills/xp-validation/SKILL.md`](../.skills/xp-validation/SKILL.md)（依赖与边界）与 [`.skills/ddd-validation/SKILL.md`](../.skills/ddd-validation/SKILL.md)（领域事件测试覆盖、聚合一致性、统一语言），全绿方可合并；更新 `.ai/current.md`（现状）并将 RFC 状态=accepted。

`.ai/current.md` 更新触发：影响系统现状、活跃 RFC、已知约束/技术债的变更，必须同步更新；失效条目应删除。

`contracts/` 边界：仅放外部系统 API / schema 契约；不放领域模型、feature ports 或内部 DTO。

### Forbidden（硬约束）
未确认 RFC 即写代码 · 跳过测试 · 领域事件缺测试（发 / 收） · 违反 §2 依赖方向与边界 · 在 `.ai/` 或 `README` 重复 `.human/` 已有的规则 · 在 skills 外重复定义校验规则。
