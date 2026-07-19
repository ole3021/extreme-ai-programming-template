# Use Case 规格

## 目的与边界

把 `specs/use-cases/<verb>-<object>.use-case.md` 作为一个业务能力的语义真源。正文使用 `exdh.json` 配置的语言；`Scenario`、`Given`、`And`、`When`、`Then` 保持英文。

- 只写人已确认的业务事实；存在 `TBD` 或会改变结果的歧义时，先获得人确认。
- 一个文件只定义一个主要 Use Case；一个 Scenario 可以引用多个 Rules。
- 每个可观察 `Then` 或结果型 `And` 只承载一个 Acceptance Criterion ID。
- 只链接实际使用的 `glossary.md`、Domain Model、Port、Event 和 App 入口，不复制其定义。
- 不写测试路径、实现路径、Vertical Slice Plan、写入范围、状态、检查结果、负责人、版本、日期或变更历史。

UC、RL、SC 和 AC 的格式、唯一性与稳定性统一遵循 `exdh-core` 的 [命名约定](../../exdh-core/references/naming-conventions.md)。

## 模板

````markdown
# <Use Case 名称>

ID: `UC-<STABLE-SCOPE>`

## Intent

- Actor: <参与者>
- Goal: <一句话业务目标>
- Non-goals: <仅在存在明确排除项时保留>

## Contract

- Input:
  - <输入>: <业务含义>
- Success: <可观察的成功结果>
- Business failures:
  - <失败条件>: <可观察的失败结果；确认不存在时写“无”>

## Boundaries

- Terms: <实际使用的 glossary 链接>
- Domain Models: <实际使用的规格链接>
- Inbound Port: <实际使用的规格链接>
- Outbound Ports: <实际使用的规格链接>
- Events: <实际使用的规格链接>
- Primary App entry: <实际使用的 App 与入口名称>

## Rules

- `RL-<STABLE-SCOPE>-001`: <一条完整业务规则>

## Scenarios

Related Rules: `RL-<STABLE-SCOPE>-001`

```text
Scenario: SC-<STABLE-SCOPE>-001 <场景名称>
Given <前置事实>
And <补充事实>
When <业务动作>
Then [AC-<STABLE-SCOPE>-001] <可观察结果>
And [AC-<STABLE-SCOPE>-002] <补充可观察结果>
```
````

没有明确 Non-goals 时删除该行；没有实际边界引用时删除整个 `Boundaries`，否则只保留真实使用的条目。按需重复 Rule 和 Scenario 块，不增加独立的 Acceptance Criteria 正文表。

## 完成检查

1. Use Case ID、Actor、Goal、Input、Success 和 Business failures 已明确，没有 `TBD` 或模板占位符。
2. UC、RL、SC 和 AC ID 在 Context 内稳定、唯一且未复用。
3. 每个 Scenario 明确引用相关 Rules，每个可观察结果都有一个已确认 AC ID。
4. Non-goals 与 Boundaries 只在有真实内容时出现，所有边界引用都已存在。
5. 规格只包含已确认语义，不包含测试、实现、计划、状态、检查结果或历史。
6. Context `README.md` 已导航到该规格。
