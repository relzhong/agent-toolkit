# Agent Toolkit

可跨项目复用的 AI Agent 工作流与工程规则。从想法整理、方案设计到实现审查和交付归档，让不同项目使用一致的方法，同时保留各自的技术栈、业务约束和文档约定。

通过 [Rulesync](https://github.com/dyoshikawa/rulesync) 分发，当前配置覆盖 Codex CLI、Claude Code、Pi 和 OpenCode。

## 包含什么

**30 个 skills**：12 个工具箱自有工作流/协议技能 + 18 个内嵌的上游精简技能（来自 `mattpocock/skills@v1.3.2`，已统一对齐 `CONTEXT.md`，下游只需引用本仓库单个来源，详见 [docs/upstream-sync.md](docs/upstream-sync.md)）。

| 用途 | Skills |
| --- | --- |
| 将想法、讨论或审查发现整理成计划 | `sketch-to-planning`、`conversation-to-planning`、`review-to-planning` |
| 访谈、领域建模、原型与调研 | `grill-with-docs`、`grill-me`、`grilling`、`domain-modeling`、`codebase-design`、`prototype`、`research` |
| 保存决策与调查依据 | `evidence-pack` |
| 编写规格并拆分交付任务 | `to-prd`、`to-issues`（底层内嵌 `to-spec`、`to-tickets`） |
| 实现、调试、审查与修复 | `tdd`、`diagnosing-bugs`、`review-loop`、`parallel-review`、`code-review`、`improve-codebase-architecture` |
| 使用 Paseo 编排工作 | `review-loop-paseo` |
| 交付、复盘与归档 | `pr`、`retro`、`handoff`、`writing-for-agents`、`document-architecture-decision`、`mark-planning-implemented` |
| 初始化与共享验收协议 | `setup-matt-pocock-skills`、`delivery-protocol` |

**6 条根级规则**：作为项目指令的一部分加载。

| 规则 | 作用 |
| --- | --- |
| `implementation-scope` | 区分普通实现推导与未授权架构/约束扩张，防止既有防御模式蔓延 |
| `coding-discipline` | 保持信任边界单次校验、单一状态权威（不建影子控制面）、兼容性保护与行为测试 |
| `tool-output` | 控制工具输出量，保留退出码和必要验证证据 |
| `task-artifacts` | 区分持久化文字记录与临时截图、日志等产物 |
| `engineering-workflow` | 定义各阶段应使用的技能及完成条件 |
| `rulesync-authoring` | 明确源文件、远程安装副本和生成文件的维护方式 |

## 快速开始

以下配置已使用 Rulesync 40.2.0 验证。安装本工具箱需要 Rulesync 和 Git；私有仓库访问使用现有 Git 凭据。

在项目的 `rulesync.jsonc` 中加入以下单个来源即可（已内嵌上游精简技能，消费项目无需再单独声明 `mattpocock/skills`）。已有配置时，合并 `sources`，保留需要的 targets 和其他功能，移除旧的 `mattpocock/skills` 条目避免重复来源。示例按 target 分配规则和技能；使用对象形式的 `targets` 时，删除顶层 `features`，将项目已用的其他功能保留在相应 target 中。

```jsonc
{
  "$schema": "https://github.com/dyoshikawa/rulesync/releases/latest/download/config-schema.json",
  "targets": {
    "codexcli": ["skills"],
    "claudecode": ["rules", "skills"],
    "pi": ["skills"],
    "opencode": ["rules", "skills"],
    "agentsmd": ["rules"]
  },
  "sources": [
    {
      "source": "https://github.com/relzhong/agent-toolkit.git",
      "transport": "git",
      "ref": "main",
      "path": ".rulesync/skills",
      "skills": ["*"],
      "rulesPath": ".rulesync/rules",
      "rules": [
        "implementation-scope",
        "coding-discipline",
        "tool-output",
        "task-artifacts",
        "engineering-workflow",
        "rulesync-authoring"
      ]
    }
  ]
}
```

```bash
rulesync install
rulesync generate
rulesync generate --check
```

`install` 下载到项目的 `.rulesync/{rules,skills}/.curated/`；`generate` 输出各工具使用的指令和技能。将 `rulesync.lock` 纳入版本管理，使团队和 CI 使用相同的来源提交。

上游 [Matt Pocock skills](https://github.com/mattpocock/skills) 的精选技能已内嵌在 `.rulesync/skills/` 中并统一使用 `CONTEXT.md` 约定；基线版本、裁剪清单和同步方式见 [docs/upstream-sync.md](docs/upstream-sync.md)。

## 如何使用

根据任务所处阶段选择技能，无需为每个小改动走完整流程。

```text
想法或已有讨论
  → sketch-to-planning / conversation-to-planning
  → grill-with-docs
  → evidence-pack
  → to-prd
  → to-issues
  → 手动执行任务 / review-loop
  → 最终验收
  → document-architecture-decision
  → mark-planning-implemented
```

- 已有架构审查发现时，从 `review-to-planning` 开始。
- 需要独立审查视角时，使用 `parallel-review`。
- 明确选择 Paseo 编排时，使用 `review-loop-paseo`。目标环境还需安装 `paseo` skill，连接可用工具，并配置对应 profiles；这些环境配置由使用者维护。
- `delivery-protocol` 提供共享参考，不会自行启动发布、实施或委派。

技能调用方式以所用 Agent 工具为准，例如让 Agent “使用 review-loop 实现并审查这项任务”。

### 执行与审查的三层边界

| 层 | 负责什么 |
| --- | --- |
| `delivery-protocol` | 需求、轻量 Git 证据（commit/HEAD SHA 与差异摘要）、完成与整体验收条件；不绑定 agent 角色、人数或通知机制 |
| `review-loop` | 当前执行者实现、自测、以 `Review Mode: Execution` 调用干净上下文 reviewer、按封闭清单与删除优先执行主修复及防膨胀 `Secondary Fix`；不要求另建 Lead |
| `review-loop-paseo` | 在共享闭环上增加薄 Lead（轻量状态板、封闭清单派发、与 `Secondary Fix` 互斥的单次简化重定向及按需 HITL `A/B/C/D` 决策回执）、saved profiles、派发、通知与恢复 |

普通会话或受委派执行者都能运行通用闭环：

```text
当前执行者：实现 → 自测 → 独立 reviewer → 修复与验证 → 交付
Paseo Lead：派发就绪 issue → Implementation 运行上述闭环 → 接收结果 → 推进依赖
```

普通 issue 默认一个 reviewer；直接请求 `parallel-review` 默认两个，第三个用于额外的实质独立风险，显式人数/视角优先。自动 `review-loop` 到最终整体验收时默认调用并行审查，检查整个功能的要求覆盖和集成状态；不固定再叠加 Architecture Review。人工执行仍要满足同样的验收条件，但是否调用并行审查由用户决定。`to-issues` 生成的 final-review issue 不绑定审查方式。

`parallel-review` 负责对称审查（需求满足、真实信任边界内风险，以及是否引入未授权架构承诺、影子控制面或兼容性锁死）与综合证据，不另起执行循环；审查前主动发现适用的项目/模块编码规范文档，并按组件角色、资源所有权与已批准产品契约校准阻断项与修复建议的**实质性与比例性**（优先有限重试、重建可丢弃资源或清晰报错，不强推超出产品契约的持久化追踪或恢复保证；显式 AC、已交付/用户数据安全与实质回归仍为阻断项）。输出由调用方显式指定 **`Review Mode`**（绝不交由 reviewer 猜测，且在派发提示中内联契约）：`review-loop` 与自动整体验收必须使用 **`Review Mode: Execution`**（仅输出标注 `in-scope` / `requires-authorization` 的 `Required fixes` 和明确要求的 `Unverified required checks`，不生成也不输出非契约性润色、邻近重构与超边界加固）；用户直接调用 `/parallel-review` 默认使用 **`Review Mode: Standalone`**（可额外输出供人工判断的 `Optional observations`）。无论在哪种流程中向 writer 派发修复（包括 `Standalone` 后的 `autofix` 或 `Lead` 转发），均采用**封闭清单载荷**——只传已采纳的 `in-scope` `Required fixes`，物理剥离可选建议、已拒项及待授权项。面对大范围 diff、版本发布审查或大型整体验收时，支持可选的**两阶段只读流水线**（Stage 1 粗筛同时输出正确性/安全高危项与过度锁死/复杂度热点及覆盖说明 → Stage 2 深度红队终审，保留按需回查原始源码的权利；普通单 issue 不启用）。显式 `autofix` 或已授权的修复由现有 writer 处理；reviewer 始终只读。反馈按证据与范围判断，不按票数，也不要求每位 reviewer 都找出问题。

Paseo 的 Lead 默认使用**单串行 Implementation writer**，按 issue 边界新建干净会话；仅在同 worktree/同模块小粒度切面且前序回执干净通过时可由 Lead 复用原 writer（最多连续 2 个），并发双 writer 需显式授权且 worktree 与接口无重叠。Implementation 可在当前 issue 内调用 reviewer 和按需技术顾问，不派发其他 issue 或递归创建 agent 树；送审、窄复审与闭环验证前将轻量**行为测试自查**融入既有验证（确认被测逻辑真实执行、失败测试触达目标分支、夹具不静默降级且选择器不空跑）。普通 issue 审查后只对已采纳的 `in-scope` `Required fixes` 动手（`requires-authorization` 项暂停上报，新增/扩展机制优先删除或简化），自动修复采用“一次 `Primary Fix` + 必要的 `Narrow Re-review` + 一个互斥次级槽位”：若窄复审确认主修复方向成立、复杂度稳定或收敛（允许收敛性补修未完全解决的原发现、局部次生缺陷修复及必选检查闭环），Implementation 可自主执行至多一次受边界约束的 `Secondary Fix`，并向同 reviewer 原样内联三问式 `Closure Verification`（只验本轮列出修复、必选行为/检查证据及增量无越界/直接回归，不重扫全量或翻历史问题）；但若多个缺陷集中于新增/扩展机制且继续修补会扩大该机制，必须立即停止于 `partial` 并上报简化。Lead 的单次面向简化/删除重定向与 `Secondary Fix` 共享且互斥于唯一的次级槽位，仅用于 `Primary Fix` 后因机制膨胀卡住的上报；若次级槽位已消耗、闭环失败或涉及 `requires-authorization`/范围决策，则暂停该 issue 并按需复用 Implementation/Reviewer 已有证据生成**决策优先、分层自包含的 HITL `A/B/C/D` 决策回执**（第一层直出待决取舍、触发场景与影响范围、方案边界对比及操作选项，末尾紧凑附带语义标签、槽位、`file:line` 与验证参考；Lead 不重读源码或重跑测试），且重启或续会话保留槽位状态（`primary` / `secondary-used`）不重置预算。Architect 处理具体技术难题或作为两阶段终审视角，需求、范围和权限决定仍需用户授权。Lead 维护轻量状态板（依赖、归属、阶段/修复槽位状态、Git 指针、待决事项与证据链接），检查完成证据与依赖条件，不逐命令放行或重复技术审查。`review-ready` 是 issue 内部状态；向 Lead 返回的是完整闭环后的结果或真实阻塞。

### Paseo 插件集合（`paseo-plugins/`）

- **Profile 多 Host 同步（[paseo-plugins/agent-profiles/](paseo-plugins/agent-profiles/)）**：默认模板单一事实源位于 [paseo-plugins/agent-profiles/shared/agent-profiles.json](paseo-plugins/agent-profiles/shared/agent-profiles.json)，包含 `Lead`、`Implementation`、`Investigation`、`Basic Review`、`Triage Review`（可选两阶段粗筛）、`Architecture Review`、`Implementation backup`、`Daily`。打开设置页自动拉取 GitHub `main` 最新模板（离线自动回退内置副本），支持安全模式（保留各 host 模型/订阅）与全量对齐一键同步多台在线 host。
- **多仓子目录 Git 视图（[paseo-plugins/subrepo-git/](paseo-plugins/subrepo-git/)）**：面向根目录非 Git 仓库的 monorepo，提供只读 Explorer 面板展示子目录 Git 仓库的分支、ahead/behind、变更计数与可展开文件列表。严格按项目白名单开启（未启用项目零扫描），仅手动刷新（无后台轮询），并使用 `git --no-optional-locks` 避免与并发 Agent 争抢锁。

只要求本次实际需要的 profiles。旧 profile 备注若仍禁止委派或要求每轮修复回 Lead，派发提示需明确与用户选定的新工作流协调，不同时传递矛盾规则；不隐式修改保存的 profiles，也不绕过工具权限。Implementation 缺少子代理工具权限时，可由既有 Lead 显式代派并转发，技术处理仍由 Implementation 负责；无法获得独立审查则报告能力阻塞，不暗中改模型或自审。新 session ID、fork/resume 不等于干净上下文；派发异常先对账，通知缺失不触发重复写入。

范围清楚的工作直接执行，跨模块任务尽早验证最薄的真实链路。当前问题仍有效推进时允许原生 compaction，不设置固定 token 清空红线；任务边界只传当前状态和证据指针。自动续跑和通知依赖实际 harness 能力，不承诺仅靠技能即可实现永久后台调度或省费。

增强 tickets 按需加载交付协议；普通任务不制造 PRD、AC 编号或证据包。共享验收定义只在协议维护，角色和工具机制留在执行层，避免每个子代理加载整套工作流。

## 与项目约定配合

项目自己的 `overview.md` 可以继续使用 `root: true`，保存业务约束、技术栈和项目入口。工具箱的六条规则也都使用 `root: true`，正文会与项目规则共同合并到根级指令文件；不需要把共享正文手工复制进 overview。

项目级绑定保留在项目内：

| 文件 | 用途 |
| --- | --- |
| `docs/agents/issue-tracker.md` | 指定 tracker，以及规格、任务和证据的存放与发布方式 |
| `docs/agents/domain.md` | 指定领域文档布局 |
| `docs/agents/triage-labels.md` | 使用 triage 时的标签映射 |

已有约定直接沿用。新项目可使用上游 `setup-matt-pocock-skills` 建立配置；在 Rulesync 项目中，将它提出的根级指令修改写入 `.rulesync/rules/overview.md`，然后重新生成。

文档路径示例默认使用 `CONTEXT.md`、`docs/planning/`、`docs/adr/` 和 `docs/concepts/`。项目已有其他布局时，沿用既定路径。

只需要基础约束时，可在来源的 `rules` 列表中省略 `engineering-workflow`。按需选择 skills 时，须保留其依赖；增强交付流程需要 `delivery-protocol` 和 `task-artifacts` 规则。

## 更新与验证

```bash
# 使用锁定版本安装，适用于团队协作和 CI
rulesync install --frozen
rulesync generate --check

# 更新来源后重新生成；会重新解析配置中的所有来源
rulesync install --update
rulesync generate
rulesync generate --check
```

更新后检查 lockfile 和生成差异，再提交。项目可以版本化 curated 输入，也可以在使用前执行冻结安装；无论选择哪种方式，生成和运行技能前都需要完整的安装资源。

本地同名规则或 skill 会覆盖 curated 版本。从已有本地技能迁移时，先保存并比较本地修改，移出已迁走的同名源，再安装并检查清单。Rulesync 16.4.0 在覆盖存在时安装来源，可能只锁定未覆盖项；移除覆盖后如仍缺少技能，需要重新解析来源，不能仅凭“已是最新”的提示判断安装完整。

旧版 lock 缺少选择记录时，Rulesync 33 的普通 `install` 会在锁定提交重新获取来源并补充 `skillSelection`；检查并提交这些元数据即可。输入已完整安装时，`install --frozen` 可以复用旧 lock。上游声明的 `disable-model-invocation: true` 会生成 Codex 调用控制文件，这些技能保留显式调用方式。

## 多工具规则入口

示例让 `agentsmd` 保持在 targets 的最后，负责最终公共 `AGENTS.md` 和 `.agents/memories/` 规则索引。Codex CLI 和 Pi 读取公共入口，不再各自生成随后被覆盖的完整规则正文；它们的技能继续分别生成。Claude Code 保留自己的规则输出。OpenCode 仍生成原生 memories 和配置，其同名根文件由最后的 `agentsmd` 输出替换。执行完整的 `rulesync generate` 来刷新公共入口；单独生成其他 target 的 rules 可能改变最终根文件。

根文件保留共享规则和项目关键约束，详细规则通过索引读取。在项目自己的 overview 中明确要求：修改或审查文件前，读取所有匹配路径的规则正文；任务范围扩大时重新检查；没有路径过滤的规则使用明确的任务触发条件；生成副本缺失时回到 `.rulesync/rules/` 源文件，必要规则不可用时说明缺失并暂停受影响的工作。索引不是规则正文，也不代表每个工具都会自动按 glob 加载。

生成后确认共享正文、项目约束、索引目标和各工具技能均完整，并检查根文件大小。生成检查验证文件一致性，运行时是否遵循加载要求还需按实际工具验证。`root: true` 控制生成位置，不会赋予高于用户要求的指令权限。

## 仓库维护

```text
.rulesync/
├── rules/                  # 共享根级规则
└── skills/                 # 30 个技能（12 个自有 + 18 个内嵌上游精简版）
    └── delivery-protocol/
        └── references/     # 交付协议、产物格式与最终验收
paseo-plugins/
├── agent-profiles/         # 多 host Agent Profiles 同步插件（含 shared/agent-profiles.json 模板源）
└── subrepo-git/            # 非 Git 根目录 monorepo 的只读子仓 Git Explorer 面板插件
docs/
└── upstream-sync.md        # 上游基线、裁剪清单与 CONTEXT.md 同步记录
```

共享变更在本仓库的 `.rulesync/` 源文件中维护，执行 `rulesync generate` 后检查输出。根目录的 `AGENTS.md`、`CLAUDE.md` 是生成文件；其他工具目录不纳入本仓库的版本管理。

发布前在临时消费项目中检查安装、根规则合并、技能资源、相对链接和本地覆盖行为。任务日志与临时产物放在系统临时目录。

上游精选技能的同步基线与定向差异记录在 [docs/upstream-sync.md](docs/upstream-sync.md)。
