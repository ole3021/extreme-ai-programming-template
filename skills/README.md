# Skills

`skills/` 是本项目所有 Skill 内容的唯一可编辑真源。Skill 的说明、参考资料、脚本和资源都必须在这里创建和维护。

## 约定结构

```text
skills/<skill-id>/
├── SKILL.md
├── agents/           # 推荐：Agent UI 元数据，例如 openai.yaml
├── references/       # 可选：按需读取的参考资料
├── scripts/          # 可选：可复用的执行脚本
└── assets/           # 可选：模板或静态资源
```

- `<skill-id>` 应使用稳定、清晰的小写标识。
- 每个 Skill 必须以 `SKILL.md` 为入口。
- `agents/` 只保存特定 Agent 产品的界面或发现元数据，不保存规范正文。
- 只创建当前已确认需要的目录和内容；空的可选目录不是必需品。
- 第一阶段不从 `backup/` 恢复旧 Skill，也不预建激活自动化或生成器。

## 发现视图

不同 Agent 通过以下目录发现同一份 Skill：

```text
.agents/skills/<skill-id> -> ../../skills/<skill-id>
.claude/skills/<skill-id> -> ../../skills/<skill-id>
```

这些路径必须是相对符号链接。`.agents/skills/` 与 `.claude/skills/` 只是发现视图，不能存放普通文件、可编辑副本或派生版本。

新增、修改、重命名或删除 Skill 时：

1. 只在根 `skills/<skill-id>/` 操作真实内容。
2. 为实际存在的 Skill 同步创建或调整两个相对发现链接。
3. 检查两个链接最终解析到同一个根 Skill 目录。
4. 若发现复制内容，保留根 `skills/` 中经确认的版本，并在获得用户授权后移除重复副本。

任何 Agent 对通过发现链接读取到的 Skill 所做的内容修改，本质上都必须落到根 `skills/` 真源；不得在发现目录建立第二份所有权。

`skills/exdh-core/` 是项目目录、文件职责、依赖、命名和结构演进规则的唯一真源。根 README、AGENTS 和 `docs/` 只能导航到该 Skill，不维护可独立演进的副本。
