# 工具链与运行时配置

本文把通用结构与依赖规则映射到当前模板的开发工具链、模板自身交付物和用户 App。它不定义业务语义、组件所有权或具体 App、Package；具体 App 的运行时、依赖和交付关系由该 App 自己的 README 与清单定义。

## 三层边界

| 范围 | 约定 |
| --- | --- |
| 模板仓库安装、Bun Workspace、开发脚本、测试、类型检查和内部构建 | 使用 Bun |
| 模板自身对外发布的可执行工具和 JavaScript 工具包 | 以 Node.js 为目标运行时，不要求消费者安装 Bun |
| `apps/<app-name>/` | 由 App 自主选择 Web、Mobile、Node.js、Bun、Python 或其他运行时、框架、依赖和源码形态 |
| 纯数据或资源交付包 | 没有运行时；只验证声明的内容、格式和兼容性 |

Bun 是模板仓库的开发工具和默认 Workspace 管理器，不是所有 App 的强制运行时。Node.js 要求只约束模板自身维护并对外发布的可执行工具或 JavaScript 工具包，不得扩大到用户 App。

## 模板开发与 Bun Workspace

- 根 `package.json` 使用 `packageManager` 固定 Bun 版本，并通过 Bun Workspace 发现具有兼容 `package.json` 的实际组件。
- 参与 Bun Workspace 的组件共用根 `bun.lock`，通过自己的 `package.json` 声明适用的 `check`、`typecheck` 和 `test`。
- TypeScript 公共选项位于根 `tsconfig.json`；包含 TypeScript 源码或检查的 Bun Workspace 组件使用薄 `tsconfig.json` 限定自身输入。
- `skills/`、Agent 发现链接、生成物、缓存、`backup/` 与 `.temp/` 不加入 Bun Workspace。
- 仓库内部构建脚本、测试和 `tooling/` 可以使用 Bun API，但不得因此要求任意 App 采用 Bun。

## App 运行时自治

- App 可以使用任意适合其交付目标的运行时、框架、语言、依赖管理方式和源码结构，包括浏览器 Web、Mobile、Node.js、Bun、Python 或原生运行时。
- 用户负责安装 App 额外需要的运行时、SDK、包管理器和依赖；模板只提供目录、所有权、依赖方向和交付边界，不承诺自动安装这些环境。
- 每个 App 在自己的 README 与生态清单中声明运行时及版本、安装方式、依赖、构建、启动、测试、交付入口和外部前置条件。
- 具有兼容 `package.json` 的 App 可以加入根 Bun Workspace；使用其他生态的 App 可以只维护自己的清单、配置和锁文件，不得被迫创建无意义的 `package.json`、`tsconfig.json` 或 Bun 脚本。
- 非 Bun Workspace App 使用自己的原生检查。根 Bun 聚合脚本只覆盖实际加入 Workspace 的组件，交付报告必须另外列出并运行适用的 App 原生检查。
- 模板生成 App 时必须遵守用户确认的目标运行时，不得把 Web、Mobile 或其他运行时静默改写为 Node.js 或 Bun。
- App 的技术选择不得反向进入 Context 的业务规格、Domain Model、Use Case 或 Port，也不得成为其他 App 深层依赖其内部实现的理由。

## 模板自身的 Node.js 交付物

本节只适用于由模板维护者发布、属于模板工具链自身的可执行工具和 JavaScript 工具包，不适用于用户 App。

- 可执行工具必须在没有 Bun 的环境中由 `node` 启动；命令行入口使用 Node.js shebang，不得要求消费者执行 `bun`。
- 进入该类交付物的生产源码及其传递依赖不得使用 `Bun.*`、`bun:` 导入、Bun 专有全局对象或仅由 Bun 提供的模块解析行为。
- JavaScript 工具包在 `package.json` 中声明与实际产物一致的模块类型、`exports`、`files` 和 `engines.node`；可执行包还声明 `bin`。
- 构建输出默认放入被忽略的 `dist/`；若真实交付格式需要其他目录，必须在组件 README 和包清单中明确声明。生成目录、压缩包和缓存不得成为可编辑真源。
- 生产依赖只通过包清单和公开出口进入交付图；不得依赖 Workspace 深层路径、另一个 App 的源码或仓库内部 Tooling。

## 具体组件归属

通用 Reference 只规定“声明目标运行时、交付表面和验证方式”。具体组件在自己的 README 与清单中记录：

- 真实名称、目标运行时、版本范围和安装前置条件；
- 代码出口、可执行入口或资源路径；
- 构建输入、生成目录和实际发布文件；
- 运行依赖、外部安装关系和消费者；
- 构建、打包、启动、冒烟检查及兼容性检查命令。

不得在通用 Reference 中提前写入尚未创建的 App 路径、包名、依赖或发布关系。

## 验证

1. 使用 Bun 执行仓库及实际 Workspace 组件的适用检查。
2. 对每个 App 使用其 README 和生态清单声明的原生工具执行构建、测试与冒烟检查；缺少用户负责安装的运行时或依赖时，明确报告未运行项。
3. 对模板自身的 Node.js 可执行工具或代码包，从实际发布产物执行 Node.js 启动、导入或加载检查，执行环境不得依赖 Bun。
4. 对纯数据或资源包核对 manifest、schema、路径和完整性；如包含脚本，再使用该脚本声明的目标运行时验证。

只有适用于该组件形态的检查才必须存在，但所有已声明并具备环境的检查都必须通过。
