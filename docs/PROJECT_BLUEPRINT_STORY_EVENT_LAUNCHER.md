> **已退役（2026-08-19）**：本文的产品蓝图、阶段和完成定义不再作为当前规划依据，仅作历史参考。现有代码、数据模型和架构全部保留。

# CE 剧情事件触发器项目计划蓝图

## 1. 项目定位

“剧情事件触发器”是面向 DoL 0.5.10.12 的逐事件适配工具：用户选择一个已登记事件，CE 读取当前游戏状态，计算并应用满足该事件所需的最小状态修改，然后通过原版自然入口、widget 或事件函数进入剧情开头。

它不是任意 passage 浏览器，也不承诺首版让每条剧情完整结算。首版验收目标是：目标剧情开头正常渲染、可操作，失败可退出或恢复，所有 CE 注入的状态可审计。

## 2. 角色与责任

| 角色 | 责任 | 主要交付物 |
| --- | --- | --- |
| 项目负责人 | 范围决策、依赖协调、里程碑与最终验收 | 本蓝图、决策记录、发布批准 |
| 产品/业务分析 | 定义“剧情”分母、用户流程、风险分级和完成度 | 事件目录规范、验收标准、排除清单 |
| 技术架构 | 设计运行时、规划器、生命周期和逐事件适配器 | API、数据模型、模块实现、迁移策略 |
| QA/发布 | 建立夹具、契约测试和发布门禁 | 测试报告、兼容矩阵、发布检查单 |

## 3. 固定决策

- 首个支持宿主精确限定为 DoL `0.5.10.12`；未验证版本默认禁用强制触发。
- “所有剧情”以玩家可识别的剧情系列为分母；每个系列可包含多个可触发节点。passage、widget 和动态目标只作为来源证据，绝不按源码实体数量计为剧情。
- 事件目录不按当前条件隐藏；未满足条件显示所需修改和适配状态。
- 普通 R0/R1 事件点击后直接执行；R2/R3 涉及关系、任务阶段、一次性标记、战斗、怀孕、拘禁、结局或外部存储时必须显示一次确认。
- 成功触发后的剧情变化默认保留；只对取消、准备失败和启动失败执行回滚。
- Debug Back/回家是补充逃生方式，不能替代“剧情开头成功渲染”的验收。

## 4. 事件适配契约

每条事件必须声明：

```text
eventId / 中英文显示名 / 分类与标签
gameVersion / sourceRefs 与内容指纹
naturalSource / storyStart / trigger strategy
requirements / remedies / allowedPaths
risk / reversible / externalWrites
validate / failure / testedFixtures / lastVerified
```

适配状态统一为：

```text
candidate -> cataloged -> condition-planned -> direct-safe
          -> source-adapted -> verified
```

只有 `verified` 才能在正式用户界面作为可点击事件发布。`candidate`、`cataloged` 和 `condition-planned` 可以在开发模式显示，但必须禁用触发。

## 5. 技术边界

模块职责固定拆分：

```text
StoryCatalog       事件定义、版本、来源、适配状态
StoryConditions    typed 条件解析器与 remedy 定义
StoryPlanner       纯函数：条件 -> 最小修改计划
StoryStateAdapter  V/T/Time/NPC/服装/宿主 API 读写
StoryTriggers      direct/source-link/widget/custom 触发器
StoryLifecycle     一次性 passageinit/passagestart Hook
StoryRuntime       事务、验证、逃生、日志、版本门禁
StoryUI            Tab、搜索、详情、差异、确认
```

现有 `CE_TabManager`、`CE_renderSettings` 和全图传送的 Story/Engine/战斗/Overlay adapter 可以复用；剧情触发器不得并入 `CE_fullMapTeleport`。全图传送只提供清理和逃生基础能力。

`Engine.play` 前不得直接修改当前历史节点。启动计划先保存到内存中的 pending 状态，进入新历史节点后，在目标 passage 的 `:passageinit` 阶段写入剧情变量和临时变量，再在 `:passagestart`/`:passagedisplay` 验证或触发来源链接。

## 6. 最小修改规划

`plan()` 必须纯读，`apply(plan)` 只能写适配器声明的 allowlist。计划按词典序最小化：

1. 不改已经满足的条件，数值只调到最近边界。
2. 优先原版公开 API、时间/天气/临时上下文。
3. 其次普通属性、关系、服装、物品和地点。
4. 最后才修改主线阶段、一次性标记、NPC 存在状态或外部数据。

规划器只做有界的 typed remedy 搜索，不自动反编译任意 SugarCube 条件。扫描器只能产出候选入口、调用关系和来源指纹，条件与动作必须人工逐事件确认。计划应用后必须重新评估所有条件；失败返回未满足条件和原因，不循环试错。

## 7. 施工阶段

### P0：宿主与目录基线

- 固定 DoL 0.5.10.12、ModLoader、maplebirch 和依赖版本及 SHA。
- 获取匹配版本 Twee 源码；编译 HTML 仅作静态/契约测试输入。
- 编写候选扫描器，收集 passage、链接、widget、Engine.play 和内容指纹。
- 建立“已适配 + 明确排除 + 待分析 = 候选总数”的事件台账。
- 恢复最小测试/打包骨架；严格 CI 前处理 `boot.json` 两个缺失 addon 文件的已知问题。

### P1：运行时与事务骨架

- 实现 StoryRuntime、StateAdapter、生命周期 Hook、pending 计划和条件式回滚。
- 实现版本/入口/API/指纹门禁。
- 实现独立 CE 逃生条：返回跳转前、回卧室、关闭/清理一次性 Hook。
- 先完成 3–5 个 direct/source-entry 代表事件。

### P2：条件规划器

- 实现时间、日期、天气、地点、普通属性、NPC 关系、服装和物品 typed resolver/remedy。
- 实现计划 diff、风险判定和失败诊断。
- 覆盖 15–25 个代表事件，必须包含时间、关系、服装、随机池、任务阶段、临时变量和战斗各至少一例。

### P3：复杂触发器

- 实现 source-link、widget、随机池锁定、战斗/拘禁/怀孕/结局等 custom trigger。
- 为不可回滚的 localStorage、IndexedDB、成就或全局状态写入标记 R3，并纳入人工验收。

### P4：用户界面

- 新增独立“剧情事件” Tab，复用 CE 排序、隐藏、收藏、最近和搜索机制。
- 事件详情显示自然来源、剧情开头、当前缺少条件、修改 diff、风险、版本和测试状态。
- R3 事件强制确认；未 verified 事件不可点击。

### P5：批量适配与真实回归

- 按 NPC、地点、主线、学校/工作、随机遭遇、任务和结局批量登记。
- 逐条完成适配契约、来源证据和存档夹具。
- 静态资源、单元/契约回归和发布候选完整检查。

### P6：版本化与发布

- 事件数据按 `data/story/<gameVersion>/` 分层。
- passage/widget/函数指纹不匹配时只禁用受影响事件。
- 版本号、CHANGELOG、Git tag、可重复 ZIP 和干净安装测试一致。

## 8. 测试与完成定义

测试分三层：静态资源/manifest、规划器单元测试、逐事件契约测试；浏览器/宿主 E2E 已取消。

基础存档夹具至少包括新档、早期 hub、中期档、晚期档、最低属性、边界值、战斗中、Overlay 中、商店/衣柜、怀孕特殊状态和任务冲突状态。每条事件至少验证新档、中期档、缺条件档和已完成/冲突档。

单条事件完成必须满足：条件计划确定、只写 allowlist、入口存在、目标开头契约无错误、取消/失败/逃生通过、一次性 Hook 清理、风险和验证版本已记录。

全量完成必须满足：候选清单无待分析项；所有排除有理由；当前版本目录全部达到 `verified`；发布 ZIP 完成独立安装冒烟测试。

## 9. 主要风险与门禁

- 条件隐藏在动态 JS/widget/随机池中：必须转为 custom adapter，禁止静默猜测。
- `_临时变量` 和 passage 生命周期错误：所有 prepare 延迟到目标历史节点 `:passageinit`。
- `State.history` 只有有限深度：逃生不能只依赖 Back，必须保留 CE 回家和条件式恢复。
- NPC 数组、时间派生值和宿主 API 跨版本变化：版本指纹不符即禁用。
- 主线标记、结局、成就和外部存储不可可靠回滚：统一 R3，必须确认和人工回归。
- 当前 CE 没有测试/打包基础，且 manifest 有两个缺失 addon 引用：P0 未完成前不得宣称正式可发布。

## 10. 首个执行顺序

1. 项目负责人确认第 3 节固定决策和事件分母。
2. QA 建立宿主 SHA 与第一批存档夹具。
3. 架构组完成 P0 扫描器和事件契约样例。
4. 技术组完成 P1 runtime 骨架及 3 个代表事件。
5. QA 为代表事件建立单元、契约和静态回归门禁。
6. 产品组按适配状态审查目录和用户文案。
7. 通过 P2 评审后再扩大事件适配范围，不提前堆 UI 数量。
