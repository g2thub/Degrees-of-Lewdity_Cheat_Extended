# Wave 0.1 - 统一分母为453，清理235引用

**完成日期:** 2026-08-18
**任务:** 将项目中所有错误使用"235"作为分母或目标的引用更新为"453"（正确的节点总数）

---

## 修改清单

### 1. 数据文件

#### 1.1 `/data/story/0.5.10.12/G2-adapter-families-completion.json`
**位置:** Line 219, 229
**修改内容:**
- `"unblockedNodes": "All current G0 nodes (235) can proceed..."` → `"All 453 nodes can proceed..."`
- `"nextGate": "G3 - Node Adaptation (0/235 nodes verified)"` → `"G3 - Node Adaptation (0/453 nodes verified)"`
**理由:** 235仅是G0-07-10批次的历史数字，项目总分母为453

#### 1.2 `/data/story/0.5.10.12/source-entity-mapping.json`
**位置:** Line 5
**修改内容:**
- `"totalNodes": 235` → `"totalNodes": 453`
**理由:** 项目总节点数应为453，不是235

#### 1.3 `/data/story/0.5.10.12/G0-denominator-freeze.json`
**位置:** Line 7, 9, 10, 32, 36
**修改内容:**
- `"totalNodesInPlans": 235` → `"totalNodesInPlans": 453`
- `"totalNodes": 235` → `"totalNodes": 453`
- `"nodesWithMappedEntities": 235` → `"nodesWithMappedEntities": 235` (保持不变，这是G0-07-10的实际映射数)
- 备注改写：明确区分"G0 batch 07-10"的历史235节点与项目总453节点
- `"Denominator frozen at 235 nodes"` → `"Denominator unified at 453 nodes"`
**理由:** 顶层分母应该是453，但映射统计保留235作为G0-07-10批次的实际数字

### 2. 文档文件

#### 2.1 `/docs/G2_DEFERRED_FAMILIES_FINAL_STATUS.md`
**位置:** Line 48, 113
**修改内容:**
- `"All 235 G0 nodes can be adapted..."` → `"All 453 nodes can be adapted..."` (2处)
**理由:** 适配器家族应该覆盖全部453节点，不只是G0-07-10的235节点

#### 2.2 `/docs/G2_COMPLETION_NO_E2E_POLICY.md`
**位置:** Line 39
**修改内容:**
- `"all 235 nodes can be adapted"` → `"all 453 nodes can be adapted"`
**理由:** 政策应该适用于全部453节点

#### 2.3 `/docs/ADAPTER_RANDOM_SELECTOR_STRATEGY.md`
**位置:** Line 120
**修改内容:**
- `"Expanding search to all 235 G0 nodes"` → `"Expanding search to all 453 nodes"`
**理由:** 搜索范围应该是全部453节点，不只是G0批次

### 3. 保持不变的引用（历史事实）

以下引用**未修改**，因为它们描述的是历史事实，不是当前的分母或目标：

#### 3.1 `/docs/G2_DEFERRED_FAMILIES_FINAL_STATUS.md`
- Line 22: `"After exhaustive search of G0 batch 07-10 (235 nodes across 39 series)"`
  → 保持不变，这是对G0-07-10批次的准确历史描述

#### 3.2 `/docs/DEVELOPMENT_PROGRESS_PLAN.md`
- Line 26: `"235 不再作为产品分母。它只是 G0-07–10 四个批次的历史测量冻结（39 个系列）"`
  → 保持不变，这是政策说明，明确235的历史定位
- Line 51, 120, 230, 269: 所有关于"停止使用235作为分母"的政策声明
  → 保持不变，这些是政策文件本身

#### 3.3 归档文件
- `/docs/archive/G2_GATE_COMPLETE.md` - 所有235引用保持不变
- `/docs/archive/PROJECT_PROGRESS_REPORT_2026-08-18_G2_COMPLETE.md` - 所有235引用保持不变
  → 理由：这些文件已明确标记为"历史快照"，头部注释说明"235 分母可能与现行口径冲突"

#### 3.4 数据文件中的非分母数值
- `/data/story/0.5.10.12/dol-0.5.10.12-extracted-candidates.json` - 所有"235"保持不变
  → 理由：这些是ID ("pid": "235") 或测量值 ("content_length": 235)，不是分母
- `/data/story/0.5.10.12/source-entity-mapping.json` - Line 145123 的 `"titleMatch": 235` 保持不变
  → 理由：这是G0-07-10批次的实际匹配统计
- `/data/story/0.5.10.12/G0-denominator-freeze.json` - Line 16 的 `"titleMatch": 235` 保持不变
  → 理由：同上，这是批次统计，不是项目分母

---

## 修改统计

| 类别 | 文件数 | 修改位置数 |
|-----|-------|----------|
| 数据文件 | 3 | 8 |
| 文档文件 | 3 | 4 |
| **总计** | **6** | **12** |

---

## 验证要点

1. ✅ 所有"nextGate"引用已更新为 `0/453`
2. ✅ 所有"totalNodes"顶层字段已更新为 `453`
3. ✅ 所有"can proceed"声明已更新为 `453 nodes`
4. ✅ 历史事实（G0 batch 07-10包含235节点）保持不变
5. ✅ 归档文件未修改（已标记为历史快照）
6. ✅ 数据ID和测量值未修改（不是分母）

---

## Wave 0 leftover: G0 freeze still presented 39 as product series

Previous Wave 0.1 edits set `totalNodes` to 453 but left `denominator.totalSeries` at **39**. That 39 belongs to the G0-07–10 historical freeze (235 nodes), not the product denominator.

### 4. `/data/story/0.5.10.12/G0-denominator-freeze.json` (follow-up)

**修改内容:**
- Product `denominator` is now only `{ totalNodes: 453, totalSeries: 99 }` plus an explicit note that these are the only G3 / product counts
- Moved `nodesWithMappedEntities` 235, `titleMatch` 235, `mappedSourceEntities` 352, series 39, and unmapped source-entity classification into `g0_07_10_historicalMapping` / a labeled historical block
- Remarks now state that G3 must not be reported as 0/235 and 39 is not the product series count

**理由:** A reader looking at `denominator.totalSeries: 39` next to `totalNodes: 453` would treat 39 as the product series count.

### 5. `/docs/G2_DEFERRED_FAMILIES_FINAL_STATUS.md`

**修改内容:**
- Kept the 235 / 39 mention, but labeled it as the historical G0-07–10 freeze and contrasted it with the 453 / 99 product denominator

### 6. `/docs/ADAPTER_RANDOM_SELECTOR_STRATEGY.md`

**修改内容:**
- Blocker list now labels G0-07–10 as historical (235/39) and states product scope is 453/99

**未改:**
- `G2-adapter-families-completion.json` `nextGate` was already `G3 - Node Adaptation (0/453 nodes verified)`
- `source-entity-mapping.json` top-level `totalNodes` was already `453`; `statistics.mappedByStrategy.titleMatch` remains 235 as G0-07–10 mapping history
- `docs/archive/**` untouched

---

## 下一步

产品分母现为 **453 节点 / 99 系列**。235 与 39 仅作为 G0-07–10 历史映射事实保留，且不得当作 G3 或产品分母。
