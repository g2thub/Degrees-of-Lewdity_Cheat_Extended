![Cheat Extended Banner](docs/assets/banner.png)

# Degrees of Lewdity — Cheat Extended

面向《Degrees of Lewdity》的开源综合辅助扩展 Mod，基于上游 [chris81605/Degrees-of-Lewdity_Cheat_Extended][upstream] 持续维护与扩展。

- **当前版本**：`v1.23.0`（[GitHub Releases](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/releases) · [更新日志](CHANGELOG.md)）
- **验证基线**：Degrees of Lewdity `0.5.13.8` · MapleBirchFramework `>=5.6.3` · ModLoader `>=2.17.0`
- **开源协议**：[CC BY-NC-SA 4.0](LICENSE.txt)

---

## 兼容性与前置依赖

当前已通过 GitHub Actions Playwright Chromium 实机验证的运行基线为 **Degrees of Lewdity `0.5.13.8` + MapleBirchFramework `>=5.6.3` + ModLoader `>=2.17.0`**。

| 依赖名称 | 最低版本（`boot.json`） | 说明 |
| --- | --- | --- |
| [ModLoader][JML] | `>=2.17.0` | SugarCube 2 模组加载器 |
| [MapleBirchFramework (maplebirch)][MF] | `>=5.6.3` | 必需核心框架（`boot.json` 硬依赖） |
| `ModLoader DoL ImageLoaderHook` | `>=1.0.0` | ModLoader 图片钩子插件（常规内置插件） |
| `TweeReplacer` | `>=1.0.0` | ModLoader 段落替换插件（常规内置插件） |
| `ReplacePatcher` | `>=1.0.0` | ModLoader 脚本与段落补丁插件（常规内置插件） |
| `SweetAlert2Mod` | `^1.0.0` | 弹窗确认与提示组件（常规内置插件） |

- **可选配套**：[Degrees of Lewdity 中文本地化][DOLCN]。
- **框架互斥**：请勿同时安装 `MapleBirchFramework` 与 [Simple Frameworks][SF]（同时加载会导致严重冲突）。脚本层虽保留旧版 `Simple Frameworks >=2.0.5` 检测回退，但 `boot.json` 已硬依赖 `maplebirch >=5.6.3`，当前仅对秋枫白桦框架提供实机验证支持。
- **版本兼容策略**：自 `v1.22.3` 起不再按宿主版本号硬拦截加载；在非基线版本上仍可尝试运行，剧情事件会在启动前逐入口执行实际能力检查，条件不足时安全中止（fail-closed）并提示原因。
- **宿主补丁适配**：已适配 DoL `0.5.13.8` 怀孕系统、市场/纹身/寄生补丁，以及 MapleBirch `v5.6.3` 生命周期与战斗同伴补丁的双加载顺序兼容。

---

## 安装与使用

### 安装步骤

1. 从 [GitHub Releases](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/releases) 下载 `cheat-extended.mod.zip`（可选用相邻 `.sha256` 文件校验完整性）。
2. 确认宿主已搭载上述前置依赖（且未同时启用两套前置框架），通过 ModLoader 导入并启用。

### 游戏内入口

- **原版作弊菜单**：打开游戏「作弊」页面，下方即为「作弊拓展」主面板；未开启原版作弊时，可在选项中启用「强制启用作弊模式」。
- **选项页**：在游戏「选项」中找到「作弊拓展选项」，可开关强制启用作弊模式、侧边栏图标入口、禁用状态栏操作区、显示「标签页管理」、强制启用成就系统、贞操带强制肛交倾向及隐藏左侧画布辅助图标。
- **左侧状态栏**：点击左侧状态栏的「作弊拓展」折叠按钮，可展开已启用的左侧快捷、空间节点与言灵面板；开启侧边栏图标后，状态栏收起时也能直接打开弹窗面板。
- **自定义标签页**：在选项页勾选「显示作弊拓展标签设置页」后，可在菜单末尾打开「标签页管理」，自由调整各功能页顺序、隐藏项目或收藏置顶。

### 安全卸载与存档清理

如需从现有存档彻底移除本 Mod，建议先进入 `DEBUG MODE` 标签页，点击 **「卸载 cheatExtended」**（调用 `clearCEVars` 清理本 Mod 写入的存档变量）并保存一次存档，再从 ModLoader 中卸载。

---

## 功能清单

本 Mod 的所有现存功能按使用场景划分为以下 7 个部分（部分旧版标签在游戏内界面仍显示繁体名称，下表统一使用简体说明）：

### 1. 移动、传送与住所

| 功能 | 说明 |
| --- | --- |
| 全图传送 | 整合宿主主区域与原版作弊传送点并附中文地名，支持收藏与最近记录、Debug 精选分组、危险模式（可搜索全部非 widget 游戏段落）与二次确认；已通过 163 个全图传送目标（含 `DP Test` 无阴茎 NPC 临时性别兼容防护与渲染后还原）及 2 个特殊住所真实浏览器云端 E2E 全量验证。 |
| 空间节点 | 在左侧状态栏提供常驻快捷传送点（如孤儿院卧室、伊甸小屋），复用统一安全跳转链路且不覆盖宿主 `setup.majorAreas`。 |
| 特殊住所 | 可将象牙项链地下水牢与触手平原设为常驻住所，支持轻量休息恢复与各自对应的粉雾/豌豆荚互动。 |

### 2. 剧情与事件

| 功能 | 说明 |
| --- | --- |
| 剧情事件目录 | 按 7 大**交互形态**（具名 NPC、随机与异种遭遇、故事线、职业活动、生理心理与超自然、时间天气与节日、囚禁与结局）三级懒加载收录 1,979 条**事件入口**（含 652 条**体验等级** `L2` 完整闭环与 1,327 条 `L1` 基础可启动），打包采用紧凑目录 `scripts/CE_StoryCatalog.js` 与精简发包清单，支持中文搜索、分组折叠、收藏保留与最近记录。 |
| 沙盒试玩与就地触发 | 每条**事件入口**绑定基于 DoL `0.5.13.8` 源码补全的声明式**启动配方**（含 `data/story/0.5.13.8/recipes/z-e2e-verified-setup.json`）：**沙盒试玩**适配 SugarCube 2.36.1 冻结 `Save` / `Config.saves`、冻结 `State.prng` 与 DOM / jQuery / 原生宿主引用克隆隔离，消除沙盒退出后原版 `<<numberStepper>>` `Illegal invocation`，并补齐 DoL `<= 0.5.12.13` 旧版妊娠结构桥接、天气与 NPC 服装兼容防护、`farm`/`farm_work`/`avery_mansion` 标准默认状态及零链接空段落续接，支持退出完整还原；**就地触发**提供最小写入摘要确认（高危默认受保护）。16 分片深层多步云端真实浏览器 E2E 已 100% 通过 1,979 项沙盒试玩与 1,976 项全量可就地触发（累计 15,211 步从触发至结局连续推进，`0` 报错、`0` 外联阻塞）。 |
| 池内点播与贞操带优先覆盖 | 面向随机事件池提供确定性**池内点播**（支持嵌套 `pinPath`、`prngPull` 预探测与 fail-closed 诊断）；内置**贞操带优先覆盖**专题，涵盖 70 条独立 `L2` 入口、一般场景关联标注、一键筛选及**沙盒试玩**临时佩戴与退出还原（含已注释原版条目 strict fail-closed 回滚）。 |

### 3. 角色状态、属性与生理

| 功能 | 说明 |
| --- | --- |
| 左侧快捷 | 在左侧状态栏提供一键状态全恢复、PC 立刻高潮与随身换装快捷按钮。 |
| 状态控制面板 | 为疼痛、创伤、自控、压力、敏感度、性兴奋、疲劳与技能提供独立开关及正负倍率调节，可配合状态变量 Hook 使用。 |
| 纯洁永驻 | 自定义纯洁上限（最高 1000），非处亦可维持满纯洁，并可调节纯洁恢复（1–10 倍）与降低（0–1 倍）倍率。 |
| 额外转化点数 | 每日自动为天使、堕天使、恶魔、狼、猫、奶牛、哈比、狐狸等指定转化路线增加设定点数。 |
| 大量挤奶 / 大爆蛇模式 | 调节产奶与精液容量、上限、当前存量及单次释放倍率；大爆蛇模式仅在男性/双性 PC 或 DEBUG 模式下显示。 |
| PC 怀孕与寄生物怀孕控制 | 支持自定义人类与非生物怀孕（适配 DoL `0.5.13.8` 新版怀孕系统），并可调整寄生物前后腔体插槽上限、无限动态扩展与怀孕概率倍率。 |
| 特质与守护开关 | 原「快速言灵」中的 5 项常驻系统开关已剥离为独立「特质与守护开关」页签：蜜瘾者/植物爱好者特质锁定、每日状态额外恢复、状态变量 Hook、天使无限放逐，以及战斗与水下场景永不耗氧开关。 |

### 4. 战斗与对抗

| 功能 | 说明 |
| --- | --- |
| 伤害倍数与疼痛衰减 | 独立开关并调节玩家对敌伤害倍数与战斗所受疼痛衰减倍率。 |
| 敌方 HP / AP 显示 | 在战斗界面动态插入图形化敌方血条与状态条，兼容主流界面扩展。 |
| 战斗束缚 | 按五类敌人与玩具/面部/手部/脚部/贞操带类别独立设置每场战斗施加束缚的概率，走宿主原生装备流程并支持模拟测试。 |
| 贞操带强制肛交倾向 | 佩戴任意贞操带且肛交条件满足时，敌方固定选择肛交分支，不可用时自动回退原版逻辑（位于选项页，默认关闭）。 |
| 新增战斗动作 | 为天使化、恶魔化、猫化及通用角色新增专属普通战与触手战战斗技能动作。 |

### 5. 服装、衣柜与外观

| 功能 | 说明 |
| --- | --- |
| 随身换装 | 随时弹窗打开衣柜直接单件穿脱或换装（适配 `Dynamic` 渲染时序）；位于服装店 / 森林商店时自动拦截开启且不泄漏 `$wardrobe_location` 状态，处于战斗或非安全受限地点时均弹出确认（含结束战斗提示），支持验证 `$safePassage` 后传回安全屋或原地开启，束缚状态下显示非阻断提示且受诅咒装备仍受原版保护；支持标题栏 `✖` 直接关闭与底部按钮返回 CE 菜单，并在跨弹窗切换或段落跳转时自动清理状态。 |
| 大容量衣柜 | 突破原版衣柜容量上限，可调节至最多 10,000 件并支持衣柜分页显示。 |
| PC 缝衣中 | 每日按比例自动修复服装耐久度，并支持按部位开关耐久锁定。 |
| 一键添加所有服装+ | 支持按部位一键全添加、指定添加与多关键词筛选添加各类服装（部分特殊约束服装需谨慎穿脱）。 |
| 服装类型管理 | 自定义穿戴服装的特质与预设并支持换装自动套用；启动时自动补全缺失特质以修复自定义服装导致的服装店爆红。 |
| 自动调温 | 自动将体温维持在 `36.5–37.5℃` 正常区间，避免因气温变化过冷或过热。 |
| 魔术回路 | 自定义纹身文字、颜色与属性，适配 MapleBirch `v5.6.3` 官方纹身接口并支持绑定言灵。 |
| PC 肤色与瞳色自定义 | 基于 [Spectrum][Spectrum] 调色盘自由定制肤色（含幽灵肤色效果）与左右眼独立瞳色（支持异色瞳）。 |

### 6. 经济、学习、农场与成就

| 功能 | 说明 |
| --- | --- |
| 收支倍率调整与 Money Watch | 设置收入倍率（`1–100`）与支出倍率（`0.1–1`），并附带用于拦截金钱直接修改的实验性 Money Watch 开关。 |
| 黑心商店 | 启用摆摊黑心模式，自定义单次售卖数量上下限与销售额倍数。 |
| 跳舞与寻欢洞报酬加倍 | 分别提升舞台跳舞小费与妓院地下室寻欢洞的收益倍率。 |
| 用功学习 | 不去学校不计旷课，查看各科出席与学习进度，并可将当周考试成功率固定或手动拉满。 |
| 农场助手 | 提供一键快捷操作、建造加速、农作物管理、细项升级控制及牲畜与育儿室设置。 |
| 成就解锁器与强制启用成就 | 支持分页搜索、单项或一键全解锁/重置成就并同步 `localStorage.dolFeats`；选项页另可绕过作弊与调试模式对成就的锁定。 |

### 7. 时间、言灵、工具与通用选项

| 功能 | 说明 |
| --- | --- |
| 时间流速控制 | 支持暂停时间（`0`）或按 `0–10` 倍速调节时间流逝速度。 |
| 时空穿越 | 支持今天/昨天/明天与整点快捷跳转、精确日期时间跳转及相对时间增减。 |
| 声明式言灵系统与深层玩法预设库 | 将旧版「言灵集」与「快速言灵」统一收口为单一「言灵」工作台与侧边栏轻操作视图，支持跨存档全局 `localStorage` 持久化：内置**动作言灵**（零代码积木构建器、多步连招、执行摘要与单步撤销 Undo）、**状态监控**（共享可读指标库 69 项含全 40 位具名 NPC 与安全自定义点路径，侧边栏随过场/执行/撤销自动刷新）、**自动守护**（过场与按日节点条件触发，进入**沙盒试玩**自动暂停并在退出后恢复）、**预设言灵库**（经 DoL `0.5.13.8` 5 源零遗漏源码盘点构建的 12 大玩法领域 / 13 分桶 **778** 条**深层玩法预设** + **6** 条精选新手引导预设 = **784** 条，含 10 个声明式深层原语、内联场景跳转/高风险二次确认与单向联动剧情事件启动器）、**高级代码言灵**（隔离 JS 与点击式 SugarCube 兼容执行 + 旧存档 `$cccheat` 显式预览勾选迁移）及 `CEYL1:` 分享码（高危代码默认不勾选标红展开源码审查、冲突后缀合并/显式覆盖、两步确认库重置）。 |
| 虚空创造 | 浏览 DoL `setup.foodstuff` 全量食物/植物/材料并按分类（`_productType`）与数量（`_amount`：`1 / 10 / 100 / 500 / 1000`）向背包直接添加物品。 |
| DEBUG MODE | 切换原版除错模式，并提供「卸载 `cheatExtended`」变量清理与旧版（`1.3.2` 及更早）升级爆红修复按钮。 |
| 标签页管理与通用选项 | 调整功能标签顺序、隐藏或收藏置顶；选项页另提供强制显示作弊按钮、侧边栏图标入口、禁用左侧状态栏操作区与隐藏画布辅助图标开关。 |

---

## 更新日志

完整的版本变更与发布说明请查看 [CHANGELOG.md](CHANGELOG.md) 或 [GitHub Releases](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/releases)；`v1.20` 及更早期的历史版本记录保留于仓库 Git 提交历史中。

---

## 开发与构建

```bash
# 1. 运行 JS 单元测试（656 项）与 Python 全量工具测试（143 项；需要 jsonschema 时使用含该依赖的 Python 解释器）
node --test tests/*.test.js
/usr/bin/python3 -m unittest discover -s tools -p 'test_*.py'

# 2. 校验 5 源零遗漏言灵严格审计、剧情目录、静态门禁、账本/Fixture 与发布回归门禁
node tools/audit_yanling_5source.js --strict
node tools/pre-e2e-checks.js
node tools/test_capture_runtime_story_fingerprint.js
/usr/bin/python3 tools/build_story_catalog.py --check
/usr/bin/python3 tools/story_state_fixtures.py check
/usr/bin/python3 tools/release_regression.py --json

# 3. 生成确定性精简发布压缩包与校验文件（dist/cheat-extended.mod.zip）
/usr/bin/python3 tools/build_release.py --ce-root .

# 4. 云端真机 Playwright Chromium 深层 E2E（由 .github/workflows/e2e-browser.yml 调度，或通过 Cloud Shell 零污染脚本一键复现）
# - 16 分片全量剧情与全图传送：tools/e2e_story_teleport_all.mjs + tools/merge_story_e2e_reports.mjs
# - 8 分片全量 784 条深层玩法预设 + Check 4k 全交互闭环：tools/e2e_yanling_presets_all.mjs + tools/run_yanling_e2e_cloudshell.sh
```

相关文档与 CI 流程：[术语表 GLOSSARY.md](GLOSSARY.md) · [架构决策记录 docs/adr/](docs/adr/) · [云端浏览器 E2E 工作流](.github/workflows/e2e-browser.yml)

---

## 相关链接、致谢与授权

### 原版游戏（作者：Vrelnir）

- [Vrelnir Blog][blog] · [英文维基][wiki-en] · [中文维基][wiki-cn] · [官方 Discord][discord] · [游戏源码仓库][gitgud]

### 上游与致谢

本项目基于 [chris81605/Degrees-of-Lewdity_Cheat_Extended][upstream] 持续维护与扩展，感谢以下开发者、作者与社区贡献者：

- **ModLoader**：Lyoko-Jeremie
- **MapleBirchFramework（秋枫白桦框架）**：MaplebirchLeaf
- **Simple Framework**：emicoto
- **Degrees of Lewdity 汉化组成员** & **QQ 群「污度孤儿中国模组交流群」**
- **贴吧作者与优化**：`用户_aeVUUeW`（第二代言灵系统 & 随身衣柜）、`Tony70124`（第三代言灵系统）、`北极星勾陈一`（言灵优化）、`丧心病`
- **GitHub 贡献**：`Ayndpa Ji Fuyao`（全成就解锁及农场助手相关代码）、`jaymoda88`（安全渲染代码）
- **第三方库**：[Spectrum][Spectrum] 调色盘

<details>
<summary>原作者代码授权证明</summary>

- 第二代言灵系统 & 随身衣柜 By 用户_aeVUUeW@贴吧-DOL吧  
![授权-2代言灵+随身衣柜](https://github.com/chris81605/Degrees-of-Lewdity_Cheat_Extended/blob/main/%E6%8E%88%E6%AC%8A/%E6%8E%88%E6%AC%8A-2%E4%BB%A3%E8%A8%80%E9%9D%88%2B%E9%9A%A8%E8%BA%AB%E8%A1%A3%E6%AB%83.jpg)

- 第三代言灵系统 By Tony70124@贴吧-DOL吧  
![授权-3代言灵](https://github.com/chris81605/Degrees-of-Lewdity_Cheat_Extended/blob/main/%E6%8E%88%E6%AC%8A/%E6%8E%88%E6%AC%8A-3%E4%BB%A3%E8%A8%80%E9%9D%88.jpg)

</details>

### 开源协议

本项目依据 **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (`CC BY-NC-SA 4.0`)** 协议许可，详情见 [LICENSE.txt](LICENSE.txt)。

[upstream]: https://github.com/chris81605/Degrees-of-Lewdity_Cheat_Extended
[blog]: https://vrelnir.blogspot.com/
[wiki-en]: https://degreesoflewdity.miraheze.org/wiki
[wiki-cn]: https://degreesoflewditycn.miraheze.org/wiki
[discord]: https://discord.gg/VznUtEh
[gitgud]: https://gitgud.io/Vrelnir/degrees-of-lewdity/-/tree/master/
[JML]: https://github.com/Lyoko-Jeremie/sugarcube-2-ModLoader
[MF]: https://github.com/MaplebirchLeaf/SCML-DOL-maplebirchframework
[SF]: https://github.com/emicoto/DOLMods
[DOLCN]: https://github.com/Eltirosto/Degrees-of-Lewdity-Chinese-Localization
[Spectrum]: https://bgrins.github.io/spectrum/
