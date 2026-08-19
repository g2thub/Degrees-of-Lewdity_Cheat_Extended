# Story Launcher 开发进度计划书

**地位：** 现行唯一进度与计划文件
**生效日期：** 2026-08-19
**宿主：** DoL `0.5.10.12`
**模组：** Cheat Extended 1.22.1
**当前阶段：** MVP-3 发布完成，长期 G3/G4 节点施工持续进行
**Wave 0：** 2026-08-18 关闭

本文取代此前所有进度报告、剩余工作快照和“下一步摘要”。长期过程规范仍以 [STORY_FULL_DELIVERY_WORKFLOW.md](STORY_FULL_DELIVERY_WORKFLOW.md) 为准；首版交付按 [STORY_LAUNCHER_MVP_WORKFLOW.md](STORY_LAUNCHER_MVP_WORKFLOW.md) 执行。本文只回答三件事：现在到哪了、数字以谁为准、接下来按什么顺序做。

---

## 1. 口径重置

旧文档同时使用了三套进度语言（蓝图 P0–P6、规划层 M4/M5、交付门禁 G0–G6），并把 **235**、**453**、**6** 三个数字都叫作“分母”。以后只保留下面这一套。

### 1.1 唯一产品分母

| 指标 | 现行数字 | 数据来源 |
| --- | ---: | --- |
| 系列 | 99 / 99 已 partitioned | `data/story-series-catalog-0.5.10.12.json` |
| 纳入节点 | **453** | `data/story-node-worklist-0.5.10.12.json` |
| 规划排除 | 1（Debug-only Alley Dog） | M5 计划 |
| 源实体（证据工作量，不是剧情数） | 20,579 | `source-entity-queue.json` |

**235 不再作为产品分母。** 它只是 G0-07–10 四个批次的历史测量冻结（39 个系列）。G0-01–06 另有 218 个纳入节点，合计 453。

### 1.2 节点状态（唯一完成度）

```text
candidate -> condition-planned -> source-adapted -> verified
```

只有 `verified` 能在正式 UI 里启用启动按钮。`source-adapted` 可以进测试模式，不能当发布完成。

| 状态 | 数量 | 含义 |
| --- | ---: | --- |
| candidate | 316 | 已分界、规划字段已挂上，条件/remedy/回滚仍有 blocker |
| condition-planned | 0 | 当前 Wave 2 条件计划已进入适配器合同 |
| source-adapted | 132 | 适配器或批量合同已落地，仍可能有技术 blocker |
| verified | **5** | 完整 MVP 合同证据通过且无技术 blocker，可对用户启用 |

以上数字以当前工作树的 `data/story-node-worklist-0.5.10.12.json` 重算结果为准：
`candidate=316 / source-adapted=132 / verified=5`。正式运行时 registry 当前包含 5 个
可启用节点和 1 个仍为 `source-adapted` 的代表节点；其余 worklist 节点仍是产品库存，
不等于已经进入正式 UI。

### 1.3 退役的进度体系

| 旧名称 | 处理 |
| --- | --- |
| 蓝图施工阶段 P0–P6 | 只作设计史。不再用来报“做到 P几了” |
| 规划层 M4 / M5 | 规划工作已做完。不再作为未完成里程碑 |
| 各日期进度报告 / 剩余工作快照 / 下一步摘要 | 全部废弃，见第 8 节 |

现行门禁仍是 G0–G6，但状态按下表重写，不再沿用“G0 完成 = 235 节点、G2 conditional-pass、G3 = 0/235”这类过期句子。

---

## 2. 现行门禁

| 门禁 | 状态 | 说明 |
| --- | --- | --- |
| **G0 分母收敛** | 部分完成 | 99 系列已分界，453 节点已入库。源实体尚未全部挂到节点/排除/blocker；这项改为后台清理，不再挡住 G3 |
| **G1 平台硬化** | **关闭** | 六条失败路径、单一 catalog、运行时硬化与零 pending hook 均有可重复测试证据；裸 `true` 不能通过 gate |
| **G2 适配器家族** | 关闭 | 8/10 已按单测批准；随机选择器、怀孕/结局延期。家族批准不再要求精确宿主 E2E |
| **G3 节点适配** | **进行中** | 132/453 source-adapted，5/453 verified；Wave 3 低风险 105 + 已准入 R2 唯一链接 22 已 source-adapted；2 个歧义链接和 305 个硬阻塞仍 fail-closed |
| **G4 产品完成** | **MVP 已关闭，长期进行中** | MVP UI 与 packaged catalog 精确启用 5 个 verified 节点；453 节点全量 catalog/registry 对齐仍是长期目标 |
| **G5 全量回归** | **MVP 已关闭，长期进行中** | Node 261/261、Python 113/113、history-first/native-link 合同和浏览器-free release regression 均通过；全量节点回归仍等待适配 |
| **G6 发布** | **MVP 已关闭，长期进行中** | 1.22.1 MVP ZIP 已构建并独立验证；全量 453 节点发布仍不在本次范围 |

### 2.1 G2 家族现状（已冻结）

| 家族 | 状态 | 代表实现 |
| --- | --- | --- |
| 数值 / 金钱 | 已批准 | B1、D2 |
| 关系 / NPC | 已批准 | C2 |
| 任务 / 阶段捆绑 | 已批准 | C1 |
| 库存 / 物品 | 已批准 | `CE_StoryInventoryAdapter.js` |
| 临时 / 组件上下文 | 已批准 | B1、B2 |
| 时间 | 已批准 | `CE_StoryTimeAdapter.js` |
| 服装 / 衣柜 | 已批准 | `CE_StoryClothingAdapter.js` |
| 战斗 / 囚禁 / Overlay | 已批准 | `CE_StoryCombatAdapter.js` |
| 随机选择器 | 延期 | 无合格代表节点 |
| 怀孕 / 结局 / 外部写入 | 延期 | 等 R3 政策 |

延期家族不挡当前 453 节点里能用已批准家族落地的部分。碰到必须用延期家族的节点，记为 typed blocker，不准猜。

### 2.2 MVP 启用集与已落地代表节点

1. B1 Dancing Lesson — `dol-0.5.10.12:dance-studio:dancing-lesson`（MVP verified）
2. D1 Heel Lesson — `dol-0.5.10.12:dance-studio:heel-lesson`（MVP verified）
3. B2 Yoga Classes Change Room — `dol-0.5.10.12:dance-studio:yoga-class`（MVP verified）
4. C1 Soup Kitchen Maths — `dol-0.5.10.12:soup-kitchen:maths-help`（MVP verified）
5. D2 Stall Rent — `dol-0.5.10.12:market:stall-rent`（MVP verified）
6. C2 Robin Hug/Cuddle — `dol-0.5.10.12:robin:hug-cuddle`（source-adapted，测试模式）

Wave 2 新增的 4 个节点：

1. Tenyclus arcade route
2. Brothel raid
3. Docks activities
4. Maths project work

---

## 3. 政策（继续有效）

1. **家族批准 ≠ 节点发布。** G2 与节点晋级均使用可重复的单元/合同证据；节点还必须覆盖 planner、事务补偿和 source-start 合同并清零技术 blocker。
2. **测试模式可以点 `source-adapted`，正式包不行。** 发布 UI 只启用 `verified`。
3. **不准为了可点击而写派生值、发明库存、清路线冲突或跳过源初始化。**
4. **浏览器/精确宿主 E2E 已取消。** `nodeE2E` 仅作历史审计字段，不再阻塞 G1、G2、G3、G5 或节点晋级，也不得伪造为已执行。
5. **进度必须分四列报：** 系列、节点状态、适配器家族、源实体证据。禁止再把这四件事揉成一个百分比。
6. **MVP 采用 history-first 恢复策略。** 进入 `storyStart` 后的错误由 DoL 游戏/Debug
   的历史回退处理；CE 负责清理自身 hook 和 pending 状态。低风险、零写入节点不实现逐节点
   补偿器。导航前发生的原生时间/服装调整若无法延迟到目标 passage，才保留最小的失败清理。
7. **低风险节点使用声明式 native-link 合同。** 通用适配器只验证宿主版本、来源指纹、入口/目标
   passage 和唯一可见原生链接；一次通用矩阵验证适配器，节点证据由合同生成，不重复编写节点级 JS。
8. **验证按 profile 区分。** `verificationProfile=native-link` 与 `verificationProfile=typed-remedy`
   使用不同证据门槛；前者不能因为通用适配器通过就跳过该节点的来源证据和唯一链接检查。
9. **简化行为不等于放开动态猜测。** 随机、战斗/囚禁、怀孕、结局和外部写入仍停在 typed
   blocker，直到有明确合同；不使用 `Engine.play(storyStart)` 替代原生初始化。

---

## 4. 从现在起的计划

工作按波次推进。每一波结束时更新本文第 2 节数字，不再另写一份“进度报告”。

### 4.0 MVP 交付目标（新增现行目标）

首个可交付版本不等待 453 个节点全部完成，目标是交付一个可用、可回退的 Story Launcher
MVP。MVP 的正式启用集合固定为下面 5 个 `verified` R1 节点：

1. Dancing Lesson
2. Heel Lesson
3. Yoga Classes Change Room
4. Soup Kitchen Maths
5. Stall Rent

MVP 的产品承诺是：用户可查看节点入口和条件诊断，点击后沿原版入口进入 `storyStart`；
发生剧情错误时使用 DoL 的 Back/Debug Back 返回历史状态。MVP 不承诺 99 系列或 453 节点
全部可启动；全量 worklist 仍是长期交付目标。

MVP 采用三条实现规则：

- 5 个已验证 R1 节点沿现有 typed planner/family adapter 运行，默认 `history-first`；
- 低风险零写入节点统一走 `NativeLinkAdapter`，不再为每个节点创建 JS adapter；
- R2/R3、随机、战斗/囚禁、怀孕/结局和外部写入节点不进入 MVP 正式启用集合。

详细角色、输入输出、门禁、命令和交付物见 [STORY_LAUNCHER_MVP_WORKFLOW.md](STORY_LAUNCHER_MVP_WORKFLOW.md)。

### Wave 0 — 台账与门禁对齐 ✅ 已关闭（2026-08-18）

目标：让仓库里的数字和本文一致，避免继续按过期 blocker 施工。

| 条目 | 结果 |
| --- | --- |
| 1. 453 / 99 为唯一分母 | G0 freeze 产品字段为 `totalNodes: 453` / `totalSeries: 99`；235/39 只留在 `g0_07_10_historicalMapping` |
| 2. 回写 worklist 家族 blocker | 212 个节点去掉 1,202 条已批准家族 `adapter-family-unapproved:*`；延期家族保留 `random-selector` 160、`pregnancy-ending-external-write` 64 |
| 3. G1 证据骨架 | `data/story-delivery-evidence-0.5.10.12.json` 列出六条失败路径，全部 pending；`story_delivery_gate.py` G1 按预期 FAIL（exit 1） |
| 4. 测试模式默认关 | `CE_ALLOW_UNVERIFIED_STORY_EVENTS === true` 才开启；Tab 测试 24/24 通过 |

完成标准已满足：worklist 家族 blocker 与 G2 一致；当前基线为 453 / 99 /
`candidate=316 / condition-planned=0 / source-adapted=132 / verified=5`，可从 worklist 复算。

### Wave 1 — MVP-1 五节点交付 ✅ 已关闭（2026-08-19）

目标：交付首个可用 Story Launcher MVP，同时把 history-first 生命周期路径做实。

并行两轨，**任一节点升 `verified` 前 G1 必须过**：

| 轨 | 工作 | 完成标准 |
| --- | --- | --- |
| G1 | 导航失败、错 passage、渲染失败、超时、双击、清理失败 | `story_delivery_gate.py` 的 G1 检查通过 |
| MVP-1 | B1 → D1 → B2 → C1 → D2 五节点 | 每节点 planner、source-start、history-first 清理合同通过；五个 ID 保持 `verified` |

建议顺序不要改：B1/D1 先验时间和服装，B2 验工作日事务，C1 验任务捆绑，D2 验组合场景。

完不成验证的节点保持 `source-adapted`，写下一条具体 blocker，禁止改成 verified。

关闭证据（2026-08-19）：

- G1 已关闭：六条失败路径、单一 catalog、运行时硬化、零 pending hook 和冻结分母均有带命令、测试文件与时间戳的证据；M0/G1 gate PASS（长期 G0 仍按源实体清理口径进行）。
- 五个 MVP 节点的 planner/source-start/history-first 合同证据已通过；MVP release profile
  固定且只含 5 个 `verified` ID，不再要求低风险节点保留重复的逐节点事后补偿器。
- 项目已取消浏览器/精确宿主 E2E；合同证据是正式晋级证据，不再记录 `real-host-E2E-not-run` 这类非技术 blocker。
- M0-M3 已全部通过：正式 UI 和 packaged catalog 均只启用五节点；浏览器/精确宿主 E2E
  仍按产品决策取消，bulk 合同没有被自动提升为 `verified`。

### Wave 2 — 4 个 condition-planned 节点 ✅ 合同适配完成

目标：把已经收过条件的节点写成适配器。

1. Docks activities（可复用战斗/囚禁家族）
2. Maths project work（可复用 C1 任务捆绑）
3. Tenyclus arcade route
4. Brothel raid（高风险，先确认 R2/R3 和回滚，再写代码）

完成标准：四个节点至少到 `source-adapted`；能升 verified 的当场升，不能的留下 typed blocker。

当前进展（2026-08-18）：

- 四个节点均已达到 `source-adapted`：Tenyclus、Brothel raid、Docks activities、Maths project work。
- 四个节点均有 planner/adapter 合同测试；Tenyclus/Brothel/Docks 继续保留真实的 combat/captivity/overlay blocker，Maths 不再因未执行 E2E 被阻塞。
- Tenyclus 的高风险 launch 在 overlay 清理合同未证明前始终 fail-closed；Brothel 和 Docks 只初始化已批准的原生 combat 事务，不伪造捕获或战斗结果。
- 四个节点均为 `verified: false`。Wave 2 的剩余工作只包括真实技术 blocker 与统一合同证据收口，不包含浏览器/精确宿主 E2E。

### Wave 3 — 按风险批量适配剩余节点 ✅ 可施工面已关闭（2026-08-19）

在当时 338 个 candidate 上按风险切，不按“再扫一遍 99 个系列”切。

| 子波 | 对象 | 大约规模 | 结果 |
| --- | ---: | --- | --- |
| 3A | R0 / R1 | 114 | 105 个无写入 native-link 合同已 source-adapted；9 个仍 held |
| 3B | 已分类 | 76 | R1 21、R2 46、R3 9；不改变节点晋级状态 |
| 3C | R2 | 198 | 24 个准入写合同：22 个唯一链接已 source-adapted（未 verified），2 个歧义链接仍 candidate；174 硬阻塞 |
| 3D | R3 | 131 | 131 个硬阻塞；无 R3 政策就不写外部存储、结局、怀孕、成就 |

依赖延期家族的节点停在 blocker，不插入假 remedy。R2 启动必须确认；适配器写入为空。

Wave 3 readiness 证据见 `data/story/0.5.10.12/wave3-readiness-evidence.json`，由
`tests/wave3_readiness.test.js` 从 99 系列目录、453 节点 worklist、boot manifest
和当前正式 registry 重算。3A 合同见 `wave3a-contracts.json`，低风险批量合同见
`wave3-low-risk-bulk-contracts.json`，3C/3D 准入见
`wave3cd-admission.json`，3C 可执行合同见 `wave3c-r2-contracts.json`。
所有 E2E 已按产品决策取消；该政策不把任何节点升级为
`verified`，也不伪造宿主运行证据。延期家族 blocker（random-selector 160、
pregnancy-ending-external-write 64）以及 combat/captivity cleanup、外部写入政策
继续作为 typed blocker 保留。

批次文件 G0-01–10 仍可作为施工切片（每片约 24–79 节点），但汇报完成度时用节点状态，不用“批次审查完成”。

### Wave 4 — MVP 产品完成与长期 G4 ✅ MVP 部分已关闭（2026-08-19）

MVP 先完成最小产品合同；全量 G4 继续作为长期目标：

- 单一 JSON catalog 驱动 Tab / 测试 / 进度
- 系列分组、搜索、过滤、收藏、最近启动（全量 UI 增强可后置）
- 详情页展示来源、缺口条件、计划 diff、风险
- 正式 UI 只启用 `verified`
- catalog、registry、UI、测试四套计数一致

产品证据见 `data/story/0.5.10.12/wave4-product-evidence.json`；MVP 启用 5 个节点，
其余节点继续由 worklist 和测试模式承载。正式包资源数为 106，SHA-256 为
`1fa374e385b39104803c6a848d6c78cda447de24ee4ee62dc8ab3238dce1f173`。

### Wave 5 — G5 回归 + G6 发布 ✅ MVP 部分已关闭（2026-08-19）

- MVP 五节点：planner、source-start、history-first 清理合同回归；native-link 批量节点使用
  参数化合同矩阵；风险适配器另加专项失败路径测试
- 每个纳入系列：`series-complete` 或有证据的排除
- 可复现 ZIP、CHANGELOG、干净安装 / 升级 / 卸载已通过；正式包精确验证 5 个启用 ID。
- 本次只关闭 MVP 发布范围；只有长期 G0–G5 都关闭后，453 节点项目才算 100%。

回归和发布检查见 `docs/WAVE5_6_RELEASE_CHECKLIST.md` 与
`tools/release_regression.py`。这些工具不会把未验证节点或临时 ZIP 当成正式发布。

---

## 5. 每条节点的固定工序

沿用适配工作流，不另发明流程：

```text
分界 -> 源证据 -> 条件清单 -> 最小 remedy
  -> 原生触发 -> history-first 清理/逃生 -> 分层合同证据 -> verified
```

单节点完成定义：

- 系列与入口指纹已记录
- 条件确定，未知动态条件是 blocker 而不是猜测
- 只写 allowlist，优先宿主 API
- 原生入口副作用只发生一次
- 声明的 `storyStart` 合同在 0.5.10.12 源码基线上通过
- 准备失败 / 启动失败按 profile 清理；MVP 以 history-first 为主，hook 必须清零
- 风险、可逆性、外部写入已记录

---

## 6. 以后怎么报进度

只更新下面这张表（改数字，不新开报告）：

| 列 | 现在 | 目标 |
| --- | ---: | ---: |
| 系列 partitioned | 99 | 99 |
| 系列 series-complete | 0 | 99 |
| 节点 candidate | 316 | 0 |
| 节点 condition-planned | 0 | 过渡态 |
| 节点 source-adapted | 132 | 过渡态 |
| 节点 verified | 5 | 453 |
| 家族已批准 / 延期 | 8 / 2 | 8 / 2，或延期转正 |
| G1 证据 | 6 条失败路径通过，G1 已关闭 | 6 条失败路径通过 |
| 发布包 | MVP-5 已发布；无全量正式包 | MVP 发布通过；长期 G6 通过 |

源实体 20,579 只作为审查工作量，不进完成百分比。

---

## 7. 明确不做的事

- 不把 235 当成全量目标再开一轮“G3 = 0/235”
- 不把 M4/M5 规划完成说成节点已适配
- 不把单元测试通过说成 `verified`
- 不要求、不执行、不伪造浏览器/精确宿主 E2E；旧 `nodeE2E` 只作历史审计
- 不在随机选择器、怀孕/结局政策出来之前强行补这两个家族
- 不为了进度另写第三套里程碑名字

---

## 8. 已废弃的进度说明书

下列文件已移入 [archive/](archive/)，只作历史快照。其中的状态、百分比和下一步**一律作废**。

仓库内：

- `docs/archive/G2_GATE_COMPLETE.md`
- `docs/archive/PROJECT_PROGRESS_REPORT_2026-08-18_G2_COMPLETE.md`
- `docs/archive/STORY_M5_STATUS_0.5.10.12.md`
- `docs/archive/STORY_REMAINING_WORK_0.5.10.12.md`
- `docs/archive/STORY_SERIES_ADAPTATION_QUEUE_0.5.10.12.md`

仓库外（`dol2/` 工作区根目录，从未进 CE 仓库）：

- `../archive/deprecated-progress/PROJECT_PROGRESS_REPORT_2026-08-18.md`
- `../archive/deprecated-progress/NEXT_STEPS_EXECUTIVE_SUMMARY.md`
- `../archive/deprecated-progress/WORKFLOW_STATUS_SUMMARY.md`
- `../archive/deprecated-progress/G2_COMPLETION_SUMMARY.md`
- `../archive/deprecated-progress/COMMIT_READY_SUMMARY.md`

仍然有效、但不再承担“当前进度”职责的规范：

| 文件 | 继续做什么 |
| --- | --- |
| [STORY_FULL_DELIVERY_WORKFLOW.md](STORY_FULL_DELIVERY_WORKFLOW.md) | G0–G6 完成合同 |
| [STORY_SERIES_ADAPTATION_WORKFLOW.md](STORY_SERIES_ADAPTATION_WORKFLOW.md) | 单节点工序 |
| [PROJECT_BLUEPRINT_STORY_EVENT_LAUNCHER.md](PROJECT_BLUEPRINT_STORY_EVENT_LAUNCHER.md) | 产品与技术边界 |
| [DEVELOPMENT_WORKFLOW.md](DEVELOPMENT_WORKFLOW.md) | 分支、PR、评审 |
| [G2_COMPLETION_NO_E2E_POLICY.md](G2_COMPLETION_NO_E2E_POLICY.md) | 家族批准不卡 E2E |
| [G2_DEFERRED_FAMILIES_FINAL_STATUS.md](G2_DEFERRED_FAMILIES_FINAL_STATUS.md) | 两个延期家族的理由 |

数据文件（worklist、G0 freeze JSON、G2 completion JSON）不是说明书，但其中若仍写“235 为 G3 目标”或过期家族 blocker，以本文为准，并在 Wave 0 回写。
