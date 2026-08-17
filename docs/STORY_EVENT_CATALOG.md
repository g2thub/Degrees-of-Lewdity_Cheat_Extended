# 剧情事件目录规范

本文件定义“剧情事件触发器”的事件分母、排除规则、目录字段、适配状态、风险等级和首批适配范围。它是 P0 事件台账的产品契约，不是剧情条件的实现清单。

## 1. 版本与证据边界

当前目录基线为 DoL `0.5.10.12`（与仓库蓝图一致）。事件只有在宿主版本、passage/widget/函数来源和必要的内容指纹均可复核时，才能进入 `cataloged` 及之后状态。

现有 [CE_hostLocationCatalog.js](../scripts/CE_hostLocationCatalog.js) 的 `debugDestinations` 只是宿主 `setup.debugMenu.eventList` 提取出的调试目的地候选；它不是剧情事件总表，也不能单凭出现于该列表就判定为剧情。扫描结果同样只能产生候选，不能自动证明条件、自然入口或可触发性。

## 2. 剧情系列与节点

目录有两个玩家语义层级，不能把源码 passage 或每一个可点选页面直接
称为一条剧情：

```text
剧情系列（玩家可识别的剧情线、NPC 线、地点课程线或任务线）
  -> 可触发节点（该系列中可由 CE 定位的剧情开头）
    -> 源码实体（passage、widget、动态目标；只作证据）
```

`seriesId` 是剧情系列的稳定标识；`eventId` 是其下一个可触发节点的稳定
标识。系列覆盖率以 `verified series / included series` 计算；节点覆盖率以
`verified event / included event` 计算。源码实体数量不得作为任一覆盖率分母。

例如，Dance Studio 的课程线可以是一个剧情系列，其中 Dancing Lesson、Heel
Lesson 与 Yoga Classes 是不同节点；它们共享地点并不代表条件、入口副作用或
触发适配可以互相替代。

## 3. 事件分母

### 3.1 纳入分母

当前宿主版本中，满足以下全部条件的项目计入剧情事件分母：

1. 玩家能看到叙事内容、选择、场景结果或可识别的事件状态变化。
2. 存在可定位的自然来源（地点入口、时间事件、NPC/任务入口、原版 widget/函数调用等）和可定义的剧情开头。
3. 可以用稳定 `eventId` 与其他事件区分；同一事件的分支不重复计数。
4. 事件不是仅由 CE 注入的内容，而是宿主版本或宿主已加载 Mod 的玩家可见内容。

纳入的内容类型包括：主线和世界事件、具名 NPC 场景、地点遭遇、学校/工作/课程事件、任务/组织场景、随机事件池成员、节日或限时事件、战斗/拘禁叙事开场，以及结局/坏结局场景。是否纳入某个具体项目必须有宿主源码引用，不能仅凭名称猜测。

### 3.2 明确排除

排除项不进入分母，但必须在排除台账保留来源和理由：

| 排除类别 | 例子/判定 | 处理 |
| --- | --- | --- |
| 纯 UI 或公共 widget | 只渲染菜单、状态框、通用链接，不产生独立叙事 | 记录为 `excluded:ui` |
| Debug/测试工具 | 测试断言、属性显示、样例、开发调试入口；即使出现在 Debug 菜单 | 记录为 `excluded:debug` |
| 纯地点/导航 passage | 仅提供地点菜单或出口，未发现独立事件调用 | 记录为 `excluded:navigation`；若地点入口本身触发事件则另建事件 |
| 共享片段/中间 passage | 仅被多个事件 include/call，不能独立作为剧情开头 | 记录为 `excluded:shared-fragment`，关联所属事件 |
| CE 自有测试或工具内容 | `game/CE_*` 的测试、修复、设置和工具 passage | 记录为 `excluded:ce-internal` |
| 重复渲染/无叙事回调 | 只有数值刷新、循环或清理，无玩家可见事件 | 记录为 `excluded:mechanical` |
| 未启用或宿主不存在内容 | 只有注释/死代码/不存在的 passage | 记录为 `excluded:unavailable` |

“重复性”本身不是排除理由：具有独立玩家可见叙事的随机遭遇仍应纳入，并在 `repeatability` 标注 `repeatable`。同一剧情的不同自然入口只有在入口语义或初始化上下文不同、需要不同适配器时才拆成多个事件。

### 3.3 分母审计规则

每个候选最终必须且只能进入以下之一：

```text
included:cataloged-or-later
excluded:<reason>
pending:needs-human-review
```

P0 结束时，`pending` 必须有负责人和下一步；正式发布前不得存在未解释的 `pending`。覆盖率分母为 `included` 数量，排除项不计入覆盖率但必须可追溯。

## 4. 目录记录字段契约

目录可以使用 JSON、JS 对象或表格维护，但字段语义必须一致。以下字段为必填/选填约定。

### 4.1 身份与显示

| 字段 | 必填 | 约束 |
| --- | --- | --- |
| `eventId` | 是 | 稳定、ASCII、全局唯一；不得使用显示名或 passage 名作为唯一主键 |
| `seriesId` | 是 | 稳定、ASCII、全局唯一；同一玩家可识别剧情线的节点共享该值 |
| `seriesTitle` | 是 | 面向玩家的剧情系列显示名；不以 passage 或 widget 名代替 |
| `title` | 是 | 面向玩家的默认显示名；未确认时使用“待审核：原始标题” |
| `titleEn` | 否 | 宿主原文标题；不得为了翻译猜测剧情含义 |
| `category` | 是 | 一个主分类，见 3.2 |
| `tags` | 是 | 零个或多个受控标签；未知标签不得自创并静默入库 |
| `summary` | 否 | 仅写已由源码或实际页面确认的短描述；未知时留空 |
| `contentNotice` | 否 | 性、暴力、拘禁、结局等内容提示；来源不明时标 `needs-review` |

### 4.2 分类与标签

主分类枚举：

```text
main-world, named-npc, location-encounter, school-work,
quest-faction, supernatural-transformation, captivity-law,
seasonal-limited, combat-narrative, ending
```

受控标签建议：

```text
npc, location, time, date, weather, season, random-pool, outfit,
item, relationship, quest-stage, combat, captivity, pregnancy,
body-state, one-time, repeatable, external-write, high-risk, debug-derived
```

标签描述“已观察到的依赖或内容”，不等于已经知道满足条件的动作。

### 4.3 来源与触发

| 字段 | 必填 | 含义 |
| --- | --- | --- |
| `gameVersion` | 是 | 精确宿主版本，当前只能为 `0.5.10.12` |
| `sourceRefs` | 是 | 至少一个文件/passage/函数引用；包含行号或可搜索锚点 |
| `sourceFingerprint` | 否 | passage/widget/函数内容指纹；来源变更时使事件失效 |
| `naturalSource` | 是 | 玩家正常到达的来源 passage、时间注册、widget 或函数；可为结构化对象 |
| `storyStart` | 是 | 定义为“剧情开头”的宿主 passage/页面，不得仅写一个模糊地点 |
| `triggerStrategy` | 是 | `direct`、`source-entry`、`widget`、`custom-bootstrap` 之一 |
| `entryEvidence` | 是 | 说明为何认为该来源会到达 `storyStart`；必须引用源码或测试证据 |
| `dependencies` | 是 | 必需 widget、函数、NPC/对象、宿主 API 或外部内容；未知依赖列为阻塞 |

### 4.4 条件、修改和生命周期

| 字段 | 必填 | 含义 |
| --- | --- | --- |
| `requirements` | 是（可为空数组） | 已确认的 typed 条件谓词；每项含 `id`、读取路径、判定证据和失败文案 |
| `remedies` | 是（可为空数组） | 对应条件的允许满足动作；每项声明代价、目标值和来源 |
| `allowedPaths` | 是 | CE 允许写入的字段/API 路径白名单；空白表示当前不允许自动修改 |
| `temporaryState` | 是 | 需在新历史节点 passage 生命周期注入的 `_` 变量或 pending 上下文 |
| `cleanup` | 是 | 一次性 Hook、随机锁、Overlay/战斗清理的安装和清除规则 |
| `validate` | 是 | 启动前、应用后、进入 `storyStart` 后的验证点 |
| `reversible` | 是 | `yes`、`partial`、`no`；外部存储默认 `no` |
| `externalWrites` | 是 | localStorage、IndexedDB、成就或全局对象写入；未知必须标 `unknown` |

P0 可以使用空的 `requirements/remedies` 记录尚未建模的事件，但这类记录不得进入可点击状态。不能把“直接 Engine.play 成功”写成条件适配完成。

### 4.5 维护与测试

```text
adaptationStatus     candidate | cataloged | condition-planned |
                      direct-safe | source-adapted | verified
risk                 R0 | R1 | R2 | R3
testedFixtures       存档夹具 ID 列表
lastVerified         日期
verifiedBy           负责人
failureNotes         已知失败/阻塞
relatedEvents        前置、后续或互斥 eventId
```

## 4. 适配状态定义

| 状态 | 进入条件 | 用户可见行为 |
| --- | --- | --- |
| `candidate` | 扫描器发现可能入口，但事件边界未确认 | 仅开发台账，禁用 |
| `cataloged` | 人工确认事件身份、分类、来源和 `storyStart` | 可浏览，禁用 |
| `condition-planned` | 条件、允许路径和失败诊断已建模；尚未证明入口可用 | 可查看计划，禁用 |
| `direct-safe` | 不需复杂 bootstrap 的 direct/source-entry 适配已通过静态和基本启动检查 | 开发版可触发，发布前仍需 E2E |
| `source-adapted` | 已模拟原版入口/widget/生命周期，具备失败回滚 | 开发版可触发，显示风险 |
| `verified` | 精确版本、契约、存档夹具和真实宿主 E2E 全部通过 | 正式 UI 可点击 |

状态只能前进或在源码变化后回退为 `candidate`/`condition-planned`，不得用手工备注掩盖失效入口。

## 5. 风险分级

风险描述的是“CE 为触发事件需要改变的状态及不可逆程度”，不是剧情内容喜好。

| 等级 | 定义 | 交互门禁 |
| --- | --- | --- |
| `R0` | 只读检查或仅使用临时上下文/导航；不写持久剧情状态 | 可直接触发 |
| `R1` | 时间、天气、地点、普通属性、关系、服装、物品等可预期存档字段，且不回退主线/一次性标记 | 默认直接触发；显示变更摘要 |
| `R2` | 任务阶段、一次性事件标记、战斗/拘禁/怀孕/NPC存在状态，或会影响多个后续系统 | 强制一次确认；必须有专项夹具和失败回滚 |
| `R3` | 主线回退/结局、成就、localStorage/IndexedDB/全局外部写入，或无法可靠恢复的状态 | 强制确认并明确“可能不可恢复”；未达到 `verified` 不发布 |

同一事件取最高适用等级。Debug 菜单来源本身不降低风险；`debug-derived` 只说明候选来源，不代表可安全触发。

## 6. 首批范围：20 个代表性席位

首批不是凭名称预先指定 20 个 passage，而是在候选扫描和人工审核后，从下列席位各选出符合证据要求的事件。一个事件只能占一个席位；若候选不存在，对应席位标为 `unavailable`，不得用未经确认的事件替代。

| 分组 | 席位 | 选择标准 |
| --- | ---: | --- |
| A 基础入口 | 2 | 仅需时间/日期/地点等低风险条件；能验证 direct 或自然来源触发 |
| B 环境条件 | 2 | 需要天气、季节、时段或类似宿主环境派生状态；需证明条件读取路径 |
| C 属性与关系 | 2 | 需要普通属性或 NPC 关系阈值；目标值可按边界调整，不涉及主线回退 |
| D 服装与物品 | 2 | 需要服装类型、装备或物品；至少一个使用宿主现有 API/数据结构 |
| E 随机事件池 | 2 | 来自随机选择器或时间事件注册；需能证明锁定/选择入口，不得只跳结果 passage |
| F 学校/工作 | 2 | 学校、课程或工作流程中有独立叙事开头；需记录来源上下文和时间推进影响 |
| G NPC/任务入口 | 2 | 具名 NPC 或任务/组织场景；需包含 naturalSource 与 storyStart 两级证据 |
| H 临时上下文 | 2 | 依赖 `_` 变量、widget 参数或 passage 生命周期；需验证新历史节点注入和清理 |
| I 战斗/拘禁 | 2 | 战斗、拘禁或救援叙事开场；需覆盖战斗/Overlay 清理和逃生路径 |
| J 高风险状态 | 2 | 怀孕、身体/NPC 状态、主线阶段、结局或外部写入中的代表项；仅纳入源码证据充分者，统一至少 R2，优先 R3 |

首批选择的共同门槛：`0.5.10.12` 来源可定位、事件边界明确、至少一个可复现入口、条件读取路径可记录、允许写入范围可列出。首批不追求每组都找到低风险事件，也不因凑数量而把 Debug 测试或共享片段纳入。

## 7. 从候选扫描到人工审核台账

### 7.1 扫描输出

扫描器只做结构化收集，输出 `candidate` 行，不做“可触发”结论：

```text
candidateId, titleOrPassage, tags/sourceKind, sourceFile/sourceAnchor,
linkedPassages, referencedWidgets, engineCalls, contentFingerprint,
hostVersion, scanWarnings
```

来源至少包括：非 widget passage、`[[link]]`/`<<link>>` 目标、`Engine.play`、时间事件注册、debug 列表和 CE/宿主替换片段。不同扫描来源指向同一 passage 时先合并候选，但保留全部来源。

### 7.2 人工审核步骤

1. **去重和排除初筛**：确认是否 UI、测试、导航、共享片段或不可用内容；排除项填写 `excluded:<reason>` 和源码证据。
2. **事件边界确认**：为纳入项分配稳定 `eventId`，确定玩家可识别的叙事单元、主分类、标签和内容提示。
3. **入口追踪**：从 naturalSource 沿链接、widget、函数和时间注册追踪到 `storyStart`，记录每个跳转点和必要参数。
4. **条件清单**：逐项记录条件读取路径、源码位置、当前状态读取器和未知动态依赖；无法证明的条件保持阻塞，不猜测。
5. **修改策略审查**：为每个条件填写 remedy、代价、`allowedPaths`、可逆性和风险；没有明确 remedy 的条件不进入 `condition-planned` 之后。
6. **测试排期**：分配存档夹具、负责人、版本指纹和验证日期；通过后更新状态，不以手工点击一次代替 E2E。

### 7.3 台账最小列

```text
candidateId | eventId | disposition | title | category | tags |
naturalSource | storyStart | sourceRefs | gameVersion |
requirementsStatus | remediesStatus | adaptationStatus | risk |
allowedPaths | fixtures | owner | blockingIssue | lastReviewed
```

### 7.4 审核出口

P0 的出口不是“找到若干可跳转 passage”，而是：

- 每个扫描候选都有 `included`、`excluded` 或带负责人的 `pending` 处置；
- 纳入分母的事件均完成身份、来源和 `storyStart` 审核；
- 首批 20 个席位已分配，缺失席位有明确 `unavailable` 记录；
- 条件/修改尚未确认的事件保持禁用；
- 目录能计算覆盖率：`verified / included`，并能按分类、风险和状态分组。

## 8. 未决事项

以下事项在项目负责人确认前不得由审核员自行扩大范围：

1. 是否把尚未启用但源码中存在的剧情纳入分母。
2. 是否允许自动改变全局内容设置、身体配置、怀孕状态或 NPC 存在/失踪状态。
3. 主线回退和结局是否作为正式事件，还是仅在开发版保留。
4. “剧情开头”是自然入口后的首个叙事页，还是包含地点菜单的入口页；目录必须同时记录 `naturalSource` 和 `storyStart`，由项目负责人确定默认触发点。
5. 宿主后续版本的目录是否复制后重新审核，还是只允许精确版本目录。
