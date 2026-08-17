# 剧情候选人工审核流程

本流程把 P0 extractor 的原始线索转换为可分派、可合并和可审计的人工审核队列。字段定义以 [review-ledger.schema.json](../data/story/0.5.10.12/review-ledger.schema.json) 为准；事件分母与排除边界以 [STORY_EVENT_CATALOG.md](STORY_EVENT_CATALOG.md) 为准。

## 1. 当前输入基线

输入 `/tmp/ce-story-candidates-p0.json` 的 SHA-256 为 `99d853797dee0d65779a9df150538d859491adb4fc5b88cf8784cab4f0295db0`，对应宿主：

```text
DoL version: 0.5.10.12
Host SHA-256: d6b1e6ac8ba29ea48154e5716121a05f73418039b407a82afa80fdebd3018c4a
Passages: 15,431
Passages with at least one clue: 15,416
Raw clues: 193,219
```

原始线索构成：

| kind | 数量 | 占比（约） | 审核意义 |
| --- | ---: | ---: | --- |
| `widget-call` | 160,709 | 83.2% | 大量是通用文本、状态和战斗宏，只能作依赖证据 |
| `internal-link` | 27,558 | 14.3% | 可建立 passage 图；含 1,546 个自链接和 240 条未解析 clue（109 个唯一目标） |
| `widget-definition` | 4,908 | 2.5% | 由 411 个 widget passage 提供；一个容器可定义很多入口或工具 |
| `passage-include` | 44 | <0.1% | 适合识别共享片段和前置初始化，但不是独立事件结论 |

`widget-call` 中高频项包含 `effects`、代词、状态刷新和通用结算宏。按一条 clue 建一条审核任务会制造大量重复工作，也会把公共机制误判为剧情。原始线索只保留为证据层，人工队列以“宿主实体证据包”为单位。

## 2. 三层数据模型

```text
raw clue（不可人工逐条审核）
  -> source entity bundle（可分派的候选证据包）
  -> reviewed event（人工确认的剧情事件）
```

### 2.1 原始 clue

原样保留 extractor 的 `kind / passage / target`，只允许增加宿主版本、passage PID/指纹和 clue 序号。不得在这一层写事件名、条件或风险结论。

### 2.2 source entity bundle

聚合键版本为 `host-entity-v1`。同一宿主 SHA 下，使用以下键：

```text
passage: <hostSha12>:passage:<pid>
widget:  <hostSha12>:widget:<definingPassagePid>:<widgetName>
dynamic: <hostSha12>:dynamic:<sourcePassagePid>:<stableClueOrdinal>
```

- `passage` 包收集该 passage 的 tags、指纹、全部入链/出链、include、widget 调用，以及是否来自 Debug 菜单。
- `widget` 包以定义位置和 widget 名为键，收集定义 passage、所有调用来源和内部链接。widget 名相同但定义位置不同不得自动合并。
- `dynamic` 包承载 `$passage`、`_nextPassage`、模板表达式、带引号解析残留等不能静态解析的链接目标。人工解析成功后，将证据移动/引用到实际 passage 或 widget 包；不能解析则保留 blocker。

不得使用标题前缀、相似字符串、NPC 名或 passage 名的词法相似度自动合并剧情。这些规则会把同一地点的独立事件合并，也会把同一剧情的不同命名阶段拆错。

### 2.3 reviewed event

一个事件可以引用多个 source entity bundle。只有人工完成事件边界和入口链审核后才能分配 `eventId`。共享片段、结果页和结算页应 `merged` 到主候选或 `excluded:shared-fragment`，不能各自成为事件。

进入 `included` 或 `ready-for-catalog` 前必须填写结构化 `catalogHandoff`：`naturalSource`、`storyStart`、`sourceRefs`、`triggerStrategy`、`entryEvidence` 和 `dependencies`。这些字段是交给 StoryCatalog 的稳定边界，不能只写在 `notes` 或自由文本 evidence 中。

## 3. 降噪和排序规则

### 3.1 只降权，不自动排除

以下信号单独出现时只降低优先级：

- 仅有高频通用 `widget-call`，没有入链、出链、定义或 Debug/ending 元数据；
- passage 带 `widget` tag；
- 只有自链接；
- 只被 `include`，没有玩家可见入口证据；
- 标题看起来像 `Test`、`Widgets`、`Debug`。

标题和 tag 都可能误导，自动排除必须由人工确认源码内容后写入 disposition。

### 3.2 建议优先级

队列可以按以下证据加权排序，但分数只用于派工：

| 信号 | 建议权重 |
| --- | ---: |
| 宿主 passage 带 `ending` tag | +8 |
| 出现在宿主 Debug eventList | +5 |
| 有来自不同 passage 的静态入链 | +4 |
| 有非 widget 来源的静态入链 | +3 |
| 定义 widget 且该 widget 被非 widget passage 调用 | +3 |
| 有 `passage-include` 或动态目标待解析 | +1 |
| 仅高频通用 widget 调用 | -5 |
| 仅自链接 | -3 |
| 只有 widget 容器证据 | -3 |

分数不得写成 `included/excluded` 的依据，也不得推断事件条件。

### 3.3 可合并维度

自动聚合只允许基于精确实体身份：宿主 SHA、passage PID、内容 SHA、widget 定义位置、精确静态目标。人工合并可以基于已追踪的入口链、共享初始化、同一玩家可识别事件和相同 `storyStart`。所有人工合并都必须设置 `mergedInto` 并保留原证据。

## 4. disposition 与审核阶段

`disposition` 表示候选最终处置：

| 值 | 含义 | 必填关联字段 |
| --- | --- | --- |
| `pending` | 尚未作出纳入判断 | `owner` 或至少一个 blocker |
| `included` | 已确认计入剧情分母 | `eventId`、源码证据 |
| `excluded` | 已确认不计入分母 | `exclusion.reason`、具体说明和源码证据 |
| `merged` | 证据属于另一候选/事件 | `mergedInto`、合并理由 |

`reviewStage` 表示工作进度：

```text
queued -> triaged -> boundary-reviewed -> evidence-reviewed
       -> ready-for-catalog -> closed
```

`disposition` 与 `reviewStage` 不应混用。例如一个 `pending` 候选可以已完成 `triaged`，但因动态目标未解析而不能进入 `boundary-reviewed`。

## 5. owner、blocker 和来源证据

### 5.1 owner

owner 使用 GitHub 登录名或稳定团队 ID，不写“产品组”“待定”等无法追责的称谓。队列项进入 `triaged` 后必须有 owner；转交时更新 owner，并在 `notes` 记录原因。

### 5.2 blocker

blocker 必须包含机器可分组的 `code`、具体 `detail` 和可执行 `nextAction`。允许的代码由 schema 固定，包括事件边界未知、自然入口未知、storyStart 未知、动态目标未解析、条件源码未知、运行时依赖、范围决策、重复审核和其他。

“太复杂”“以后再看”不是有效 blocker。有效示例是描述需要追踪哪个 widget/动态目标或需要负责人裁决哪项范围。

### 5.3 来源证据

每条 `included`、`excluded` 或 `merged` 记录至少保留一个 source entity，并附 source evidence：

- extractor 证据：kind、来源 entity、target 和原始文件锚点；
- passage 元数据：PID、tag、内容 SHA-256；
- 人工追踪：naturalSource 到 storyStart 的链接/widget/函数链；
- 运行观察：精确宿主、存档夹具和实际落点。

`verified: true` 只表示审核员已核对这条证据，不表示事件适配达到 `verified`。

初始台账提供了 5 条可复现的种子记录：它们只是 extractor 中按 passage 顺序取到的前 5 个 `ending` tag 证据包。所有记录均保持 `pending/queued`，用于验证合并、blocker 和派工流程；它们尚未占用首批席位，也不代表 5 个独立事件。

## 6. 人工审核操作顺序

1. **生成证据包**：按 `host-entity-v1` 聚合，不改变原始 clue 文件。
2. **机械降噪**：为公共 widget 调用、widget 容器、自链接和动态目标打标并排序，不自动排除。
3. **初筛 disposition**：人工确认明显的 UI、Debug、导航、共享片段、机械 passage；填写排除证据。
4. **边界审核**：从高优先 passage/widget 包追踪入链和出链，确认一个玩家可识别事件包含哪些证据包。
5. **入口审核**：分别记录 `naturalSource` 与 `storyStart`；动态目标或 widget 参数不能解析时建立 blocker。
6. **纳入目录**：确认事件身份后分配稳定 `eventId`，将相关候选设为 `included` 或 `merged`。
7. **分配首批席位**：只有 `included` 且达到 `evidence-reviewed` 的候选可以占用席位。
8. **交给条件适配**：目录团队只交付来源和边界；不得在没有源码证据时填写 requirements/remedies。

不要求一次物化并提交全部 15,431 个 passage 包。可以按优先级分批写入 `records`，但未物化部分必须由 `sourceSummary` 和输入 SHA 保持可审计。

## 7. 首批 20 席位分配

[review-ledger.json](../data/story/0.5.10.12/review-ledger.json) 初始化了 `A1` 到 `J2` 共 20 个空席位，与目录规范的十组代表能力一致。

分配规则：

1. 候选必须为 `included`、`reviewStage=evidence-reviewed`，宿主版本和来源指纹一致。
2. 审核证据必须足以说明该事件为何符合席位的 `selectionIntent`；不得由标题猜测条件类型。
3. 同一 `eventId` 只能占一个席位；同一剧情线优先选事件边界最清楚、入口最可复现者。
4. A–D 优先选择低风险、静态入口清晰的候选，为运行时和规划器建立基线。
5. E–J 必须有选择器/widget/动态上下文或高风险状态的源码证据后才能分配。
6. `proposed` 由审核员提出，第二名审核员复核后改为 `assigned`；无合格候选则 `unavailable` 并写明已审核范围。
7. 席位分配不改变事件的 `disposition` 或适配状态；它只决定 P1/P2 的代表性施工顺序。

## 8. 批次与完成门禁

建议每批 25–50 个证据包，由一个 owner 在同一宿主 SHA 上审核。每批结束统计：

```text
queued / included / excluded / merged / pending-with-blocker
```

P0 issue #3 的完成门禁：

- extractor 输入和宿主 SHA 已锁定；
- 原始数量和 kind 分布写入初始台账；
- 聚合键、disposition、owner、blocker 和证据契约可由 schema 校验；
- 20 个席位存在且初始不虚构候选；
- 人工审核可以分批进行，不要求手工处理全部 193,219 条 clue；
- 任何进入 `included` 的事件都必须能追溯到宿主实体和人工来源链。

## 9. 全队列生成

当前全队列由独立工具生成，不提交 25 MB 的 extractor 原始 clue：

```bash
python3 tools/extract_story_candidates.py \
  "../DoL-0.5.10.12-Lyra-1.0.8a-besc-hikari-ucb-0628-backup-20260814-1450/Degrees of Lewdity.html" \
  -o /tmp/ce-story-candidates-p0.json

python3 tools/build_story_review_queue.py \
  /tmp/ce-story-candidates-p0.json \
  -o data/story/0.5.10.12/source-entity-queue.json \
  --summary data/story/0.5.10.12/source-entity-queue.summary.json

python3 tools/test_build_story_review_queue.py
```

生成结果：

```text
extractor input SHA-256: 99d853797dee0d65779a9df150538d859491adb4fc5b88cf8784cab4f0295db0
source entities: 20,579
  passage: 15,431
  widget definition: 4,908
  unresolved dynamic target: 240
pending with at least one blocker: 20,579
unique entity keys: 20,579
queue entity digest: dea6ab54b5793e5e7cceb56cc46946fd9faf991e34ff56a17986f3dcfd1cc7cb
generated queue file SHA-256: dd54b73ef48e17127bac5d89e35f161b3220b6a6d8b08a340bd8fb2715457c29
```

`source-entity-queue.json` 为紧凑单行 JSON，大小 `13,957,724` bytes；同一文件 gzip 后约 `2,282,476` bytes。它不是理论上的最小摘要，但这是当前直接可审计全队列：passage 包保留静态目标、include、widget 定义、入链计数、clue digest 和 blocker；widget-call 明细只保留计数/digest，不复制 160,709 条高噪音 clue。若仓库体积门禁要求更严，可以只版本化生成器和 `source-entity-queue.summary.json`，在 CI/审核时重建全队列；不得改为提交原始 clue。

## 10. 人工批次 P0-001

[review-batch-001.json](../data/story/0.5.10.12/review-batch-001.json) 完成了 33 个 source entity 的人工审核：

- 27 个带 `ending` tag 的 passage：源码和静态边证明它们属于 Hopeless Cycle 的 7 个结局入口及 20 个连续阶段；7 个入口设为 `included`，20 个阶段设为 `merged`。
- 6 个 B-D 席位证据候选：`included` 只表示事件边界和来源可定位，不表示条件适配完成。
- B1/B2、C1/C2、D1/D2 在批次中保留提名证据；主台账仍为 `unassigned`，因为候选尚未规范化为满足 schema 的完整记录。
- A1/A2 未找到满足“仅需导航/临时上下文且边界证据完整”的候选，保持 `unassigned`，没有为凑数猜测事件条件。

提名所记录的 gate 只是源码中直接观察到的表达式，不是完整条件清单，也不是批准的 remedy。下一轮必须向上检查所有 enclosing branch、入口副作用、变量派生和运行时 API，并把候选规范化写入主 ledger，才能先进入 `proposed`，经复核后再进入 `assigned`。

## 11. 剩余工作量

Issue #3 仍应保持开放。当前进度按 source entity 计：

```text
全队列：20,579
已人工审核：33（0.16%）
尚未人工审核：20,546（99.84%）
included：13
merged：20
明确 excluded：0
批次提名：6 / 20；主台账 proposed：0 / 20
首批席位 assigned：0 / 20
```

以每批 25–50 项计算，剩余至少需要 411 个 50 项批次，或约 822 个 25 项批次。source entity 数量不是最终事件分母：只有完成 `included / excluded / merged` 人工处置后，才能得到事件分母。P0 completion 的完成仅表示队列已可复现、可分派和可审计，不表示 denominator 已收敛，也不表示 20 个代表事件已适配。
