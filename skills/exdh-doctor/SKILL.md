---
name: exdh-doctor
description: Diagnose the current health of an ExDH project and provide evidence, severity, and remediation guidance. Use when auditing project structure, specifications, dependencies, tests, validation, or maintainability. Work read-only by default; modify diagnosed problem code only after explicit user confirmation and within confirmed business semantics and ExDH Core constraints.
---

# ExDH Doctor

## 核心职责

诊断项目当前存在的健康问题，并给出可核查的证据、严重程度和修复建议。开始前读取 `exdh-core` 及其与诊断范围相关的 References。

## 边界

- 默认只读检查，不修改项目文件。
- 只有在用户明确确认后，才直接修复已经诊断且有证据支持的问题代码。
- 修复若会改变业务术语、Rule、Scenario、Port、Event、失败语义或验收结果，仍须先获得对应的人类业务确认。

## 主要输出

- Health Report
- Evidence
- Severity
- Remediation Plan

## 当前状态

本阶段只定义职责、边界和输出框架。具体诊断项、严重程度模型、修复流程、References、Scripts 与 Assets 留待后续确认。
