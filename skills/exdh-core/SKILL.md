---
name: exdh-core
description: Define and govern ExDH project rules, protocols, terminology, dependency and structure boundaries, and completion standards. Use when determining what a project must follow, reviewing compliance, resolving ownership or placement, or constraining work performed by exdh-feat, exdh-evolve, or exdh-doctor. Do not use to implement business capabilities, refactor code, or repair project code.
---

# ExDH Core

## 项目治理：定义必须遵循什么

把本 Skill 及其 References 作为项目规则、协议、术语、目录结构、依赖方向、命名、结构演进约束和完成标准的唯一真源。根 README、AGENTS 和 `docs/` 只能导航到这里，不得复制一份可独立演进的规则。

## 读取规则

1. 先读取根 `exdh.json`、`AGENTS.md` 和与任务直接相关的现有文件。
2. 创建、移动或判断文件归属（包括 Use Case 与其验证映射）时，读取 [项目目录结构](references/project-structure.md)。
3. 新增包、导入、公共出口或组装关系时，读取 [依赖规则](references/dependency-rules.md)。
4. 创建或重命名目录、文件、包、类型、Rule 或 Scenario 时，读取 [命名约定](references/naming-conventions.md)。
5. 修改 Bun Workspace、App 运行时、构建、包清单或发布内容时，读取 [工具链与运行时配置](references/toolchain-and-runtime.md)。
6. 激活新槽位、拆分组件或随规模重构时，读取 [项目演进](references/project-evolution.md)。
7. 新增、拆分或连接 Context 时，读取 [Context Map 规则](references/context-map-rules.md)，并在真实项目存在 `contexts/context-map.md` 时同时读取它。

只加载与当前任务有关的 Reference，但结构性变更至少读取项目目录结构和项目演进规则。

## 治理流程

1. 识别当前问题属于业务语义、结构与依赖、健康诊断还是项目治理。
2. 读取适用的 References，区分“规范允许的未来槽位”和“当前已有的真实需求”。
3. 在涉及业务边界、术语、Rule、Scenario、Port、Event、Context 关系或验收结果时，指出具体影响并等待人确认。
4. 给出适用规则、协议、统一术语、允许与禁止项，以及可验证的完成标准。
5. 需要新增或修改业务能力时交由 `exdh-feat`；需要保持行为不变地改善结构时交由 `exdh-evolve`；需要诊断健康问题时交由 `exdh-doctor`。
6. 审查其他 Skill 的方案与结果是否符合本 Skill 的约束，但不替代它们执行代码变更。

## 真源与项目状态

- 把 `skills/exdh-core/` 作为本规则集的唯一可编辑真源。
- 把 `.agents/skills/exdh-core` 和 `.claude/skills/exdh-core` 仅作为指向真源的发现链接。
- 把真实 Context 关系按需记录在 `contexts/context-map.md`；Reference 只定义其协议与模板。
- 不把 `.temp/`、缓存、生成物、备份或 Agent 发现目录作为规范或项目状态的真源。
- 不从 `backup/` 恢复旧 Doctor、Core Protocol 或 Feature/Evolve 的具体内容；当前只使用已确认的四个 Skill 边界。
- Skill 激活自动化、生成器和 Skill 发布组装可以在其具体交付边界、输入、输出与验证方式获得确认后实施；不得借此推测或改变尚未确认的业务语义、Context、Use Case、Port 或发布边界。

## 决策边界

- 可以解释、审查和维护本 Skill 拥有的治理规则，并给出布局、公共出口、包配置和迁移约束。
- 不直接修改业务 Spec、测试或实现代码，不执行 Feature、结构重构或问题修复。
- 不得自行改变业务语义、Context 所有权、依赖例外或验收结果。
- 规则冲突、目标位置不唯一或迁移会改变边界时，先给出具体选项和影响，再等待确认。
- 不通过 `common`、`shared`、`utils`、`helpers`、深层导入或动态装载掩盖所有权问题。
