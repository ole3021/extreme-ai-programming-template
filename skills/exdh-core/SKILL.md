---
name: exdh-core
description: Govern ExDH project directory and file organization, naming, dependency boundaries, Context Map placement, and structure evolution. Use when an agent creates, moves, renames, reviews, or restructures contexts, apps, platform capabilities, packages, tooling, skills, Workspace packages, or repository files, including growth from a small project to a larger one. Do not use for a business behavior change unless it also requires a structural decision.
---

# ExDH Core

## 目录与文件结构：组织和演进

把本 Skill 及其 References 作为目录结构、依赖方向、命名和结构演进规则的唯一真源。根 README、AGENTS 和 `docs/` 只能导航到这里，不得复制一份可独立演进的规则。

## 读取规则

1. 先读取根 `exdh.json`、`AGENTS.md` 和与任务直接相关的现有文件。
2. 创建、移动或判断文件归属时，读取 [项目目录结构](references/project-structure.md)。
3. 新增包、导入、公共出口或组装关系时，读取 [依赖规则](references/dependency-rules.md)。
4. 创建或重命名目录、文件、包、类型、Rule 或 Scenario 时，读取 [命名约定](references/naming-conventions.md)。
5. 激活新槽位、拆分组件或随规模重构时，读取 [项目演进](references/project-evolution.md)。
6. 新增、拆分或连接 Context 时，读取 [Context Map 规则](references/context-map-rules.md)，并在真实项目存在 `contexts/context-map.md` 时同时读取它。

只加载与当前任务有关的 Reference，但结构性变更至少读取项目目录结构和项目演进规则。

## 执行流程

1. 识别当前职责属于 Context 业务、App 运行入口、Platform 技术能力、Package 基础库、Tooling 开发工具、Skill 工作流或仓库说明。
2. 区分“规范允许的未来槽位”和“当前已有的真实需求”；不要为了目录对称创建空目录、占位包或虚构业务。
3. 在涉及业务边界、术语、Rule、Scenario、Port、Event、Context 关系或验收结果时，先指出影响并等待人确认。
4. 选择满足当前需求的最小结构变更，保持包公开出口和允许的依赖方向。
5. 同步更新受影响的包清单、Workspace、公开出口、导航、Context Map 和测试位置。
6. 检查旧路径、重复真源、深层导入、循环依赖、断链和临时文件；运行受影响组件及根聚合检查。
7. 报告创建、移动或删除的职责边界，以及未能执行的验证。

## 真源与项目状态

- 把 `skills/exdh-core/` 作为本规则集的唯一可编辑真源。
- 把 `.agents/skills/exdh-core` 和 `.claude/skills/exdh-core` 仅作为指向真源的发现链接。
- 把真实 Context 关系按需记录在 `contexts/context-map.md`；Reference 只定义其协议与模板。
- 不把 `.temp/`、缓存、生成物、备份或 Agent 发现目录作为规范或项目状态的真源。
- 不恢复旧 Doctor、Core Protocol、Feature/Evolve 路由、激活自动化、生成器或 Delivery Evidence 规则，除非人以后单独确认对应设计。

## 决策边界

- 可以在已确认规则内设计局部文件布局、公共出口、包配置和迁移步骤。
- 不得自行改变业务语义、Context 所有权、依赖例外或验收结果。
- 规则冲突、目标位置不唯一或迁移会改变边界时，先给出具体选项和影响，再等待确认。
- 不通过 `common`、`shared`、`utils`、`helpers`、深层导入或动态装载掩盖所有权问题。
