---
name: exdh-feat
description: Safely add or change observable ExDH business behavior, or repair implementation to match an existing confirmed Use Case, through specification-aware acceptance testing and scoped implementation. Use for new or changed Use Cases, Rules, Scenarios, Acceptance Criteria, Ports, Events, business outcomes, failures, and behavior repairs. Do not use for behavior-preserving refactoring handled by exdh-evolve, read-only health diagnosis handled by exdh-doctor, or governance-only changes handled by exdh-core.
---

# ExDH Feat

## 使命

把一次功能请求交付为一个主要 Context 中已确认、可测试、可追溯的 Use Case 变更，并把 Use Case 规格作为业务语义真源、Acceptance Test 作为可执行投影。

## 读取规则

1. 开始前读取 `exdh-core` 及其与本次功能相关的 References。
2. 创建、修改或审查 Use Case 时，读取 [Use Case 规格](references/use-case-specification.md)。
3. Use Case 进入实现或测试路径变化时，读取 [Verification Map 追溯规则](references/traceability-rules.md)。

## 持久内容与过程内容

- 长期保存已确认的 Use Case 规格、稳定的 UC/RL/SC/AC ID、实现、每个 Scenario 的主要 Acceptance Test，以及精简 Verification Map。
- 只在真实风险需要时增加 Unit、Contract、Integration、App Tests，以及新的 Port、Event、Adapter、App、Package 或 Context 关系。
- 把未确认规格建议、Vertical Slice Plan、写入范围、RED/GREEN 状态、检查结果和交付报告留在当前任务、PR 或 CI 中，不写入业务规格或 Verification Map。
- 让同一业务事实只在一个权威规格中定义；通过链接引用术语、Domain Model、Port 和 Event，不复制其定义。

## 四阶段流程

### 1. 识别

- 读取主要 Context、现有 Use Case、Domain Model、Ports、Events、Adapters、App 入口和既有行为。
- 判断请求是新增可观察业务语义、改变既有语义，还是修复代码以符合已确认规格。
- 默认围绕一个主要 Use Case 交付；涉及多个 Use Case 时，给出有序垂直切片，不建立更高层的持久业务规格。

### 2. 确认

- 只把人已确认的目标、术语、Rule、Scenario、Acceptance Criterion、结果、业务失败和边界写入权威规格。
- 对新语义、语义变化或会改变结果的歧义给出最小规格建议并等待确认；用户已经明确确认完整语义时，不重复请求确认。
- 修复实现以符合清晰的既有规格时，直接以该规格为准，不重新确认已有业务语义。

### 3. 实现

- 一次性声明当前垂直切片和写入范围；二者只作为过程信息，不写入长期规格。
- 先创建或更新当前 Scenario 的主要 Acceptance Test，确认它因目标行为尚未满足而失败，再完成使其通过的最小实现。
- 按风险增加适用的辅助测试和技术边界实现；普通测试文件、实现文件和声明范围内的机械修改不需要再次等待确认。
- 遵循仓库级工作区与 Git 保护规则，只修改声明范围并保留无关用户改动。

### 4. 验证

- 运行受影响组件及根级适用的 test、typecheck 和 check。
- 核对规格 ID、Scenario 的主要 Acceptance Test、Verification Map、公共出口、依赖方向和实际可观察结果。
- 只有所有适用的测试与检查通过，且实现没有引入未确认语义或越界职责时，才报告完成。

## 中断条件

只在以下两类情况出现时中断当前实现并等待人确认：

1. 发现未确认、冲突或发生变化的业务语义，包括术语、Rule、Scenario、Acceptance Criterion、结果或业务失败。
2. 需要扩大架构或生产依赖边界，包括新增或改变 Context、跨 Context 关系、Port、Event、App、Package、Platform、生产依赖或依赖方向。

使用既有已确认 Port 增加 Adapter，或在声明范围内增加实现、测试、Fixture、公共出口、配置、包清单和非生产开发依赖，不单独触发中断；如果它引入新的外部系统、协议、生产依赖或所有权边界，则按第二类处理。

## 测试策略

- 为每个已确认且进入实现的 Scenario 保留一个主要 Acceptance Test Case，通过公开 Inbound Port 或 Use Case 验证可观察结果，并在测试标题中原样包含 Scenario ID。
- 让主要 Acceptance Test 覆盖该 Scenario 的全部 Acceptance Criteria，并在对应断言附近保留 AC ID；不以内部调用次数代替业务结果。
- 只为非平凡 Rule、不变量、状态转换和业务失败增加 Unit Test。
- 只在真实契约、技术集成或运行组装风险存在时增加 Contract、Integration 或 App Test；其他测试技术同样按风险使用。
- 不要求每类测试都存在，只要求所有适用的测试通过。

## 主要输出

- Confirmed Use Case Spec
- Simplified Verification Map
- Applicable Tests and Scoped Implementation
- Validation Result
