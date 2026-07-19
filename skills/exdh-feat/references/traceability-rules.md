# Verification Map 追溯规则

## 目的与生命周期

当 Use Case 进入实现时，在同目录创建唯一配对的 `specs/use-cases/<verb>-<object>.verification-map.md`。它只把每个 Scenario ID 映射到一个主要 Acceptance Test，不是业务规格、实现索引或交付历史。

- Map 与 Use Case 使用相同的 `<verb>-<object>`，不得孤立存在。
- 每个已确认且进入实现的 Scenario 恰好维护一行和一个主要 Acceptance Test。
- Scenario 与 Rule、Acceptance Criterion 的关系只在 Use Case 规格中定义，不复制到 Map。
- Unit、Contract、Integration、App Tests 和其他补充证据不进入 Map。

## 主要测试格式

```text
<仓库相对 Acceptance Test 路径> :: <Scenario ID>
```

测试文件必须原样包含该 Scenario ID，测试标题也必须包含它。不得使用行号、日期、提交号或易变的完整描述定位测试。

## 模板

```markdown
# Verification Map: UC-<STABLE-SCOPE>

Spec: [`<verb>-<object>.use-case.md`](./<verb>-<object>.use-case.md)

| Scenario ID | Primary acceptance test |
| --- | --- |
| `SC-<STABLE-SCOPE>-001` | `contexts/<context>/tests/acceptance/<verb>-<object>.test.ts :: SC-<STABLE-SCOPE>-001` |
```

模板占位符只说明结构，不得保留在真实 Map 中。

## 禁止内容

不得在 Map 中写入 Rule 或 Acceptance Criterion 关系、实现路径、补充测试、RED/GREEN、检查结果、运行命令、时间、提交、负责人、版本、计划、写入范围或历史。

## 完成检查

1. Use Case 与 Map 同目录、同业务词干，且只有一份配对 Map。
2. Use Case 中每个已进入实现的 Scenario 在 Map 中恰好出现一次，且没有未知 Scenario。
3. 主要 Acceptance Test 路径存在，测试标题包含完全相同的 Scenario ID。
4. 主要 Acceptance Test 覆盖该 Scenario 的全部 Acceptance Criteria，并在对应断言附近保留 AC ID。
5. Map 只有确认后的 Scenario 到主要 Acceptance Test 的当前映射，不包含状态、实现或历史。
