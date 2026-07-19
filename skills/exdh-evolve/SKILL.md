---
name: exdh-evolve
description: Improve the overall ExDH project structure while preserving confirmed behavior. Use when refactoring architecture, boundaries, dependencies, packages, files, or code without changing Rules, Scenarios, Ports, Events, failure semantics, or acceptance outcomes. Modify code only within ExDH Core constraints.
---

# ExDH Evolve

## 核心职责

在不破坏已确认行为的前提下改善项目整体结构。开始前读取 `exdh-core` 及其与任务相关的 References。

## 边界

- 允许修改结构、依赖和实现代码，但必须保持已确认的业务行为不变。
- 不得改变业务术语、Rule、Scenario、Port、Event、失败语义或验收结果。
- 发现必须改变业务行为才能继续时，停止演进工作并等待人确认；后续业务能力变更交由 `exdh-feat`。

## 主要输出

- Refactoring Proposal
- Migration Plan
- Refactored Code

## 当前状态

本阶段只定义职责、边界和输出框架。具体工作流、References、Scripts 与 Assets 留待后续确认。
