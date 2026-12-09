# Changelog

## [1.23.0] - 2026-12-09

## Added
- **全新声明式「言灵」系统重构（闭环 Spec `#1` 及子工单 `#2`–`#23`）**：
  - **统一入口与常驻开关剥离 (`game/CE_yanling.twee` / `game/CE_cheatExtendedMenu.twee` / `game/Widgets cheat_extended.twee` / `scripts/CE_sideBarIcon.js`)**：合并原「言灵集」与「快速言灵」为单一「言灵」主工作台及侧边栏受控轻视图，将原 5 项常驻系统开关（`$CE_nectarKeeperEnabled`、`$swich_extraStatusRestore`、`$CE_VarHook_enable`、`$CE_noAngelBanishLoss`、`$CE_lockOxygenEnabled`）剥离为独立「特质与守护开关」页签。
  - **动作言灵、零代码积木构建器、单步撤销与跨存档持久化 (`CE_YanlingSchema` / `CE_YanlingRegistry` / `CE_YanlingRuntime` / `CE_YanlingStore` / `CE_YanlingUI` / `css/CE_CSS.css`)**：提供中文分类积木连招编排、10 个深层机制声明式原语、执行变更摘要与单步撤销（Undo）、筛选与分类偏好持久化及跨存档全局 `localStorage['CE_Yanling_v1']` 存储（不随 `clearCEVars` 清档丢失）。
  - **共享可读指标库与侧边栏状态监控 (`CE_YanlingRegistry` / `CE_YanlingUI`)**：内置 9 大分类 69 项核验可读指标（覆盖全部 40 位具名 NPC、8 条转化、10 项罪行、13 项名声、9 项区域声望及安全自定义点路径），侧边栏紧凑监控条随 `:passagedisplay`、言灵执行与 Undo 自动刷新。
  - **自动守护规则引擎与沙盒试玩自动暂停 (`CE_YanlingRuntime` / `CE_YanlingUI`)**：支持过场（单过场每条至多触发一次防循环）与按日节点（`registerCE_genericTimeEvent('onDay', ...)`）条件触发、零代码条件构建器与状态胶囊，同步识别 `CEStorySandbox.isActive()` 在**沙盒试玩**期间自动暂停并在退出后恢复，4 层防线彻底禁止高危代码挂入自动守护。
  - **高级代码言灵隔离执行与旧存档显式迁移 (`CE_YanlingCodeRunner`)**：提供隔离 JS 执行与仅点击触发的离屏 SugarCube 兼容运行器（带 `Wikifier.stopWikify` 恢复防泄露），支持检测旧存档 `$cccheat` 并通过显式横幅预览勾选迁移（绝不静默执行）。
  - **便携分享码与本地库重置 (`CE_YanlingShare`)**：支持 `CEYL1:` 版本化分享码导入/导出、高危代码默认取消勾选并标红展开完整源码审查、默认追加后缀合并与显式覆盖冲突策略，以及两步确认重置本地言灵库。
  - **预设言灵库与 DoL `0.5.13.8` 全游戏 12 大领域深层玩法预设 (`CE_YanlingPresets` + `CE_YanlingPresets_D01..D12B`)**：通过 5 源零遗漏机械化盘点总账（`tools/build_yanling_5source_ledger.py`、`data/yanling/0.5.13.8/audit-5source-ledger.json` 共 1,864 项：1,617 项映射至 13 个领域分桶、247 项经审计排除、0 项未归属）与严格门禁（`tools/audit_yanling_5source.js --strict`），实装 **778** 条深层玩法预设 + **6** 条精选新手引导预设（共 **784** 条，覆盖核心急救、全战斗/吞噬/虫群、外观商店/传送内裤/家具、8 转化/妊娠/耳史莱姆/噩梦、遗迹与全古董画作、种田/烹饪/垂钓/农牧、城镇基建/公寓/9 声望、校园/圣殿/邪教、12 职业与隐藏线、犯罪/通缉/Mickey 13 名声/黑道、12 囚禁循环与终局、季节血月节日与全 40 名 NPC），并支持内联场景跳转/高风险二次确认（严格遵循 ADR-0001 fail-closed 池内点播与 ADR-0002 live 确认闸门）及与剧情事件启动器单向联动。
  - **云端实机深层浏览器 E2E 与零污染复现工具链**：新增 `tools/e2e_yanling_presets_all.mjs`（默认实测全量 784 条预设，支持 `--deep-steps 3` 连续场景点击与变更后 `<<pass 15>>` + `Engine.play('Bedroom')` 生存验证）、`tools/run_yanling_e2e_cloudshell.sh`（严格 `/tmp` 零污染一键复现）、`tools/e2e_browser_smoke.mjs` Check `4k` 及 `.github/workflows/e2e-browser.yml` 8 分片 `yanling-presets-full-e2e` 作业；在 `.github/workflows/ci.yml` 接入 `audit_yanling_5source.js --strict`。

## Fixed
- **云端实机深层 E2E 捕获的 10 项运行时与预设根因修复 (`tests/yanling_e2e_bugfixes.test.js` / `tests/yanling_code_review_fixes.test.js`)**：
  - 修复 `CE_StoryPoolPin` 预探测与 `CE_YanlingCodeRunner` 离屏 `<<exitAll>>` 导致 `Wikifier.stopWikify = 2` 残留中断后续点击的问题。
  - 修复真实 DoL `0.5.13.8` + ModLoader 宿主下 `Engine`/`Story`/`State`/`Wikifier` 仅挂于 `window.SugarCube.*` 时的解析兼容。
  - 修复新档进入 `Domus House Lock` → `Domus House Sneak`（看门狗）→ `Domus House Dog` 因原版 `variables-start.twee` 未初始化 `$index` 导致的 `<<stateman>> <<He>>` 空指针崩溃（在 `play_scene_passage` 与 `CE_StoryRecipeRunner` 对齐补齐 `V.index = 0` 安全兜底）。
  - 修复篝火烹饪 `V.bird.firepit` Cooker 字段、贝利收租 `V.rentThug.traps`、Wren 舞会 `V.wrenHeistDance`、圣殿告解 `V.sydneySeen`、水烟馆 `flats-hookah` 新档启动及码头潜行 `V.bus = "S"` 等多步深层前置缺失。
  - 修复双轴代码审查发现的 ADR-0002 live 确认闸门绕过、ADR-0001 池内点播未就绪降级、引导预设指标与前置修正、新手引导卡上限收敛、`D05`/`D08`/`D09`/`D12B` 重复 `mount()` 及 `CE_YanlingShare` `Object.defineProperty` 钩子问题。
  - 修复 `tools/build_yanling_5source_ledger.py` 与其单测在 Python 3.9 下的 `Path.write_text(..., newline=...)` 兼容问题。

## Changed
- 将分支 `feat/yanling-system` 合入 `main`，版本由 `v1.22.11` 升级至 `v1.23.0`，同步更新 `boot.json`、`data/story/0.5.13.8/release-profile.json`、`data/story/0.5.10.12/mvp-release-profile.json`、`readme.md`、`CHANGELOG.md`、`GLOSSARY.md` 与 `docs/adr/0003-declarative-yanling-system-and-deep-gameplay-presets.md`。

## Testing
- **本地全量静态与单元测试**：
  - `node tools/audit_yanling_5source.js --strict`：**PASS**（13/13 领域、1,617/1,617 映射资产 100% 覆盖、778 条唯一领域预设、0 未覆盖、0 失效引用）
  - `node --test tests/*.test.js`：**656/656 PASS**
  - `/usr/bin/python3 -m unittest discover -s tools -p 'test_*.py'`：**143/143 PASS**
  - `node tools/pre-e2e-checks.js`（`CRITICAL: 0, MAJOR: 0, MINOR: 0`）、`node tools/test_capture_runtime_story_fingerprint.js`、`audit_story_review_pipeline.py`、`validate_story_ledger.py`、`story_state_fixtures.py check`、`build_story_catalog.py --check`、`release_regression.py --json`、`build_release.py` 与 SHA-256 校验全部通过。
- **Google Cloud Shell 真实 `DoL 0.5.13.8 + ModLoader 2.101.1 + MapleBirch 5.6.7` 浏览器深层 E2E（基于 `f2cf867`）**：
  - 全交互烟雾闭环（`tools/e2e_browser_smoke.mjs`）：**15/15 PASS**（含 Check `4k` 言灵全工作台、5 常驻开关、自动守护沙盒暂停/恢复、分享码审查与 XSS 隔离，`pageErrors=0`、`blockingConsoleErrors=0`、`blockedOutbound=0`）
  - 4 分片全量深层预设实机验收（`tools/e2e_yanling_presets_all.mjs --deep-steps 3`）：**784/784 PASS**（`280` 立即执行 + `333` 场景跳转 + `117` 状态监控 + `54` 自动守护；累计 **999 次真实场景内交互点击**、**334/334 变更后 `<<pass 15>>` + 场景切换生存检测**，0 报错）

## Rollback
- 回退到 `v1.22.11` 可恢复上一稳定版本。

## [1.22.11] - 2026-12-07

## Fixed
- **沙盒克隆与回滚宿主演示组件完整性 (`CE_StorySandbox` / `CE_StoryRuntime`)**：增加 DOM 元素、jQuery 实例、函数、正则/日期/集合及原生宿主引用克隆守卫，彻底修复在 `:: Bedroom` 或剧情退出/回滚沙盒后重新打开原版作弊菜单渲染 `<<cheats>>` 时大量 `cannot execute macro <<numberStepper>>: Illegal invocation` 报错的问题（真实 Chromium Check `4j` 验证：沙盒前 64 个、退出/回滚后 64 个步进器均完好且无 `Illegal invocation`）。
- **旧版 `0.5.12.13` 妊娠与空段落兜底 (`CE_StoryRecipeRunner`)**：新增 DoL `<= 0.5.12.13` 旧版妊娠结构桥接 `syncLegacyPregnancyBridge`，解决监狱分娩剧情跳转至 `:: Pregnancy Birth Prison 2` 时出现 `has no usable links` 卡死的问题；在 `variables.index == null` 且存在 `NPCList` 数组时默认 `V.index = 0`；并加固 `installEmptyPassageFallbackHook`，过滤 `#exportWarning` / `#customOverlayContainer` / `#debugOverlay` / `#CE-story-sandbox-bar` / `.hidden` / `.link-broken` 干扰元素。
- **NPC 服装/地点预设与精简目录容量控制 (`CE_StoryWidgetTrigger`)**：新增 `speech_attitude` 宿主 getter/setter 兼容守卫与 `BROKEN_WIP_LINK_FALLBACKS`（`Estate Manor` 缺失段落回退至 `Estate`）；在 `applyLocationPreset` 进入 `"avery_mansion"` 前置设置 `{ schedule: "work" }`，保留 `applyNpcsPreset` 既有顺序并避免 `<<npc "Avery" 1>>` -> `<<getNNPCClothes Avery>>` 抛错导致后续 `$NPCList[0].clothes.lower` 缺失；统一引入 `FLAG_STATE_DEFAULTS`（含 `DEFAULT_FARM_STATE` / `DEFAULT_FARM_WORK_STATE`）与递归 `fillMissingDefaults()`，并在应用 `flags.mine` 时镜像原版 `<<mine_init>>` 默认补齐 `V.prof.pickaxe = 0`（消除 `Mine Explore` 随机 `"gem"` 分支中 `<<pickaxedifficulty>>` 报 `Not a number`），将重复农场预设字段收拢至运行时默认，确保 `scripts/CE_StoryCatalog.js` 保持在 `1,985,691` bytes（严格 `< 2,000,000` bytes 发包上限）。
- **原版 `:: Machine` 输出与全量办公室随机分派修复 (`boot.json` / `z-e2e-verified-setup.json`)**：通过 `ReplacePatcher` 将 DoL 原版 `:: Machine` 调试输出 `Tattoo gun use: <<print $machine.tattoo.use>><br>` 替换为非 wiki 解析的 `<<- $machine.tattoo.use>><br>`，避免玩家穿戴下装使 `T.bottom` 为对象时，SugarCube 误将 `left_bottom` / `right_bottom` 中的 `_bottom` 展开为 `left[object Object]`；同时为所有 `dol-0.5.13.8:passage:office-*` 及 `avery-office-assistant` 补全 `per_npc.manager` 预设，消除 `Office Assignment Start` 随机掷骰切入 `Office Filing Start` 时 `<<office_manager>>` 报错。
- **全量深层多步剧情前置状态补全**（`data/story/0.5.13.8/recipes/l2-fishing.json`、`l2-wild-supernatural-captivity.json`、`z-e2e-verified-setup.json`、`story-events.json`、`scripts/CE_StoryCatalog.js`）：逐轮消除云端 16 分片深测中暴露的 445 个跨步骤前置缺漏（包括钓鱼袭击 `setup.npcs.saved`、`hopeless-cycle-ending-*` `hcChallengesRun`/`prisonerBrands`/`hcItems`、`bird` 狩猎计数、`farm_work` 牲畜描述符、`avery_tower`/`avery_passage`、`nightmareExit`、`wraithclose2` `bus`、产子容器 `upgrades`/`deadCreatures`/`leaveLink`、`per_npc.manager`、`beastRitual` 等）。

## Added
- **16 分片深层多步云端真机 E2E 与工作流升级**：扩展 `tools/e2e_story_teleport_all.mjs`、`tools/merge_story_e2e_reports.mjs` 与 `.github/workflows/e2e-browser.yml` 至 16 分片（`shard: [0..15]`、`--shard-count 16`、`timeout-minutes: 25`），在**沙盒试玩**与**全量可就地触发（Live）**双模式下沿剧情链接连续推进至结局/步数上限；在 `tools/e2e_browser_smoke.mjs` 新增 Check `4j`（实机覆盖 `Bedroom` 原版 `<<numberStepper>>` 64 项步进器与 `Pregnancy Birth Prison 2` 产程全链路）；补充 `tests/story_sandbox_passage.test.js`（Slices 16–19）、`tests/e2e_smoke_and_ci.test.js`、`tests/e2e_story_teleport_all.test.js` 与 `tests/dol_0_5_13_8_maplebirch_5_6_3_compat.test.js`（`Machine` `ReplacePatcher` 规则）回归单测。

## Changed
- 将分支 `fix/deep-story-e2e-and-stepper` 合入 `main`，移除 `.github/workflows/e2e-browser.yml` 的临时特性分支推送触发器，发布版本升级至 `v1.22.11`，并同步更新 `boot.json`、`data/story/0.5.13.8/release-profile.json`、`data/story/0.5.10.12/mvp-release-profile.json`、`readme.md`、`docs/CHASTITY_L2_SMOKE_CHECKLIST.md` 与 `docs/adr/0001-declarative-recipes-and-isolated-scene-sandbox.md`。

## Testing
- 合入分支 `fix/deep-story-e2e-and-stepper`（`97db229`）GitHub Actions 16 分片深层多步 E2E 100% 通过：
  - `Cloud Browser E2E`（DoL `0.5.13.8` + ModLoader `2.101.1` + MapleBirch `5.6.7`，1 Smoke + 16 Shards，17/17 全部 `success`）：[Run #47750370863](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/actions/runs/47750370863)（`totalFailures=0`、`blockedOutbound=0`；Sandbox `1,979/1,979`、Live `1,976/1,976`、累计深层推进 `totalSteps=15,211`、`step0Failed=0`、`multiStepFailed=0`、全图传送 `163/163`、特殊住所 `2/2`、UI 点击 `6/6`、Smoke Check `4j` PASS）。
- `main` 发布前执行全量静态单测（Node `504/504`、Python `140/140`）、`pre-e2e-checks.js`（`CRITICAL: 0, MAJOR: 0, MINOR: 0`）、`test_capture_runtime_story_fingerprint.js`、`audit_story_review_pipeline.py`、`validate_story_ledger.py`、`story_state_fixtures.py check`、`build_story_catalog.py --check`、`release_regression.py`、`build_release.py` 与 `(cd dist && shasum -a 256 -c cheat-extended.mod.zip.sha256)`，及 `main` 合入后的 GitHub Actions `CI` + `Cloud Browser E2E` 复验。

## Rollback
- 回退到 `v1.22.10` 可恢复上一稳定版本。

## [1.22.10] - 2026-12-07

## Fixed
- **剧情传送运行时与池内点播 (`CE_StoryPoolPin` / `CE_StoryWidgetTrigger` / `CE_StorySandbox` / `CE_StoryRecipeRunner` / `CE_StoryClothingAdapter` / `CE_StoryEventsTab`)**：支持嵌套 `pinPath` 与冻结 `State.prng` 的 `prngPull` 预探测及快照还原；补齐宿主天气与 NPC 服装兼容防护；在零链接且无报错的纯跳转空段落自动追加继续链接；加固 strict fail-closed 回滚与 `outside` / `store` / `worn` 规范化。
- **全图传送 (`CE_fullMapTeleport`)**：补齐 Debug 精选与特殊地点前置状态初始化；针对原版 `DP Test` 无阴茎随机 NPC 触发 `<<speak>>` 空指针异常的问题，临时设定 `settings.{maleChanceSplit, maleChance, maleNPCVaginaChance}` 并在 `:passagedisplay` 后自动还原用户设置。
- **全量 1,979 条剧情事件前置状态源码级补全**（`data/story/0.5.13.8/recipes/z-e2e-verified-setup.json`、`legacy-l2.json`、`l2-chastity.json` 及重新生成的 `story-events.json` / `scripts/CE_StoryCatalog.js`）：依据 DoL `0.5.13.8` 源码全面补齐 `$bird`（含 `materials`/`upgrades`/`firepit`/`hunts` 非零坐标）、`$sexRitual`、`$shopHunt`、`$huntGame`、`$mine`、`$avery_mansion`、`$rentThug`、`$pubfame`、`$undergroundbrothel`、夜间/特定时段事件时间窗、缺失 NPC 槽位及 `Connudatus Street` 随机劫持抑制；保持 `boot.json` 资源清单与 `L2` 数量不变。

## Added
- 新增 8 分片全量剧情传送与全图传送云端真机 Playwright E2E 套件（`.github/workflows/e2e-browser.yml`、`tools/e2e_story_teleport_all.mjs`、`tools/merge_story_e2e_reports.mjs`）及配套回归单测（`tests/e2e_story_teleport_all.test.js`、`tests/host_integration_nav_robustness.test.js`、`tests/story_pool_pin_and_widget.test.js`、`tests/story_clothing_adapter.test.js`、`tests/story_time_adapter.test.js`、`tests/ui_panels_p1.test.js` 等）。

## Changed
- 将分支 `fix/story-teleport-full-e2e` 合并入 `main`，清理 `.github/workflows/e2e-browser.yml` 临时特性分支触发器（仅保留 `main` 推送触发与 PR 路径触发），同步更新 `readme.md`、`docs/CHASTITY_L2_SMOKE_CHECKLIST.md` 与 `docs/adr/0001-declarative-recipes-and-isolated-scene-sandbox.md`。
- `.github/workflows/e2e-browser.yml` 因上游移除了 `v5.6.3` Release 资产，将云端 E2E 默认拉取的 MapleBirch 压缩包更新为官方 `v5.6.7`（SHA-256 锁定校验，`boot.json` 最低依赖保持 `>=5.6.3` 不变）。

## Testing
- 合入分支 `fix/story-teleport-full-e2e`（`f571231`）GitHub Actions 真实浏览器全量 E2E 100% 通过：
  - `CI`（Static validation）：[Run #47691023554](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/actions/runs/47691023554)
  - `Cloud Browser E2E`（DoL `0.5.13.8` + ModLoader `2.101.1` + MapleBirch `v5.6.3`，1 Smoke + 8 Shards）：[Run #47691022215](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/actions/runs/47691022215)（`totalFailures=0`、`blockedOutbound=0`；Sandbox `1,979/1,979`、Live `1,100/1,100`、全图传送 `163/163`、特殊住所 `2/2`、UI 点击 `5/5`、Smoke `passed: true`）
- `main` 发布前执行全量静态单测（Node `498/498`、Python `140/140`）、`pre-e2e-checks.js`（`CRITICAL: 0, MAJOR: 0, MINOR: 0`）、`test_capture_runtime_story_fingerprint.js`、`audit_story_review_pipeline.py`、`validate_story_ledger.py`、`story_state_fixtures.py check`、`build_story_catalog.py --check`、`release_regression.py`、`build_release.py` 及 `main` 合入后的 GitHub Actions CI + Cloud Browser E2E 复验。

## Rollback
- 回退到 `v1.22.9` 可恢复上一稳定版本。

## [1.22.9] - 2026-12-06

## Fixed
- 完成全仓代码审查三阶段修复与回归加固（PR #61，闭环 Spec `#40` 及 `#41`–`#60`）：
  - **核心运行时、战斗与养成模块**：清理残留全局变量与冗余日志噪音；修复战斗技能崩溃、触手战软锁、多目标索引对齐及 `CE_EnemyState` / `CE_NPCHealthBars` / `CE_TentacleState` 动画与边界竞态；加固纯洁、寄生、寻欢洞、花蜜、金钱作弊与成就解锁器的存档安全边界；消除自定义肤色/眼色/服装特质管理中的 XSS / 宏注入风险、Spectrum 取色器泄漏与多存档污染；统一按规范命名与整理工作区资源。
  - **剧情事件启动器与沙盒隔离 (`CEStorySandbox` / `CEStoryRecipeRunner`)**：适配 SugarCube 2.36.1 冻结 `Save` / `Save.autosave` / `Config.saves` 存取器属性（可写 `autosave` 与 `isAllowed` 阻断存档与自动存档并在退出/提交时完整还原）；修复启动配方 `outside` 顶层与嵌套条件补齐及失败回滚、池内点播 (`pool-pin`) 嵌套池与 fail-closed 诊断、`allowCommit` 高危/结局防保留保护、贞操带优先覆盖穿脱还原与遗留 `L2` 入口诊断汉化；改进事件与成就搜索的中文输入法 (`compositionstart/end`)、分组折叠与沙盒收藏保留。
  - **界面面板与随身系统**：修复 `CE_combatRestraint` 18 部位复选框绑定与 `Simulate` JSON 输出（含非战斗态返回）；修复 `CE_inventory_helper`（虚空创造）`setup.foodstuff` 物品列表与 `_productType` / `_amount` 初始化；修复 `CE_autoRepairClothes` 耐久表格与多项次级面板（学习、农场、怀孕、传送、时间穿越、纹身、添衣、产奶等）；加固 `CE_portableWardrobe` 在 `Clothing Shop` / `Forest Shop` 等商店场景下的开启拦截与状态隔离；保障 `#CE-cheatExtended-version` 版本徽章在任意段落切换下保持单例。
  - **发包瘦身、CI 与云端真机 E2E 基建**：精简 `boot.json` 与 `tools/build_release.py` 发布清单并采用紧凑版 `scripts/CE_StoryCatalog.js`，移除零调用遗留脚本与冗余发包文件；锁定 Cloud Browser E2E 供应链校验与离线外联网络隔离，补强 Playwright 实机断言（18 部位束缚、170 项 `setup.foodstuff` 物品、6 行修衣耐久表、`outside` 配方、`Clothing Shop` 防护、版本号单例与冻结 `Save` 沙盒隔离）。

## Changed
- 打包体积与目录结构瘦身：通过 `tools/build_story_catalog.py` 生成紧凑版 `scripts/CE_StoryCatalog.js`，清理未引用旧适配器/测试段落与测试辅助文件出发布包，统一 `.gitattributes` 行尾规范与 `docs/archive/` 归档目录。
- `readme.md` 同步更新 `v1.22.9` 版本说明、核心功能表描述与 CI 对齐的本地验证/构包命令。

## Testing
- PR #61 GitHub Actions 验证全绿通过：
  - `CI`（Static validation）：[Run #47603299431](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/actions/runs/47603299431)
  - `Cloud Browser E2E`（DoL `0.5.13.8` + ModLoader `2.101.1` + MapleBirch `v5.6.3` Playwright Chromium）：[Run #47603299406](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/actions/runs/47603299406)（13/13 checks PASS，1,979/1,979 目标存在且 `missing=0`，`pageErrors=0`，`blockingConsoleErrors=0`，`blockedOutbound=0`）
- `main` 发布前本地全量验证：`node --test tests/*.test.js`（484/484）、`/usr/bin/python3 -m unittest discover -s tools -p 'test_*.py'`（140/140）、`node tools/pre-e2e-checks.js`（`CRITICAL: 0, MAJOR: 0, MINOR: 0`）、`node tools/test_capture_runtime_story_fingerprint.js`、`tools/*.js|mjs` 语法检查、`python3 -m compileall -q tools`、`audit_story_review_pipeline.py`、`validate_story_ledger.py`、`python3 tools/story_state_fixtures.py check`、`python3 tools/build_story_catalog.py --check`、`python3 tools/release_regression.py` 全部通过。

## Rollback
- 回退到 `v1.22.8` 可恢复上一稳定版本。

## [1.22.8] - 2026-12-05

## Fixed
- 加固 **随身换装 / 随身衣柜 (`CEPortableWardrobe`)** 在战斗与多弹窗切换场景下的全链路稳定性（Commit `66cf16c`）：
  - **首屏单件分类与列表渲染**：`game/CEoverlayReplace.twee` 改为直接向 `#customOverlayContent` 渲染 `<<CE_portableWardrobe>>`，在渲染周期内设置 `Dynamic.Stage.SugarCubeRender` 并立即调用 `Dynamic.processTasks()`（非 Dynamic 环境保留补齐兜底），修复战斗或日常打开随身衣柜时 `#wardrobeLinks` / `#wardrobeList` 首屏空白及 `Unable to locate element {#wardrobeLinks}/{#wardrobeList}`、`Unable to find Dynamic id` 告警，并在 `restoreContext()` 中清理 `Dynamic.liveIds` 引用。
  - **消除 `CE_LastTab` 粘滞弹窗**：`scripts/CE_sideBarIcon.js` 为 `portableWardrobe` 标签新增 `rememberTab: false` 并在 `CE_TabManager.restore()` 跳过与清理旧存档残留值，避免按 `ESC` 取消后下次打开作弊菜单再次自动弹出确认框。
  - **跨弹窗切换与 `:passagestart` 孤立弹窗防护**：`scripts/CE_portableWardrobe.js` 引入 `#customOverlay` `MutationObserver` 与同步状态自愈逻辑，切入 `characteristics` / `outfitEditor` 等弹窗后立即还原 `$wardrobe_location` 并解除 `active` 接管；区分底部「關閉衣櫃」返回 `CEcheatMenu` 与标题栏右上角 `✖` / `window.closeOverlay()` 直接关闭弹窗；修复 `:passagestart` 在缺失 `T.buttons.reset()` 时调用原版 `closeOverlay()` 抛 `TypeError` 的问题。
  - **战斗受限判定、`$safePassage` 校验、标题栏按钮与束缚提示**：当 `V.combat` 为真或位于 `setup.majorAreas` 外时均触发确认弹窗（包含战斗结束红色警告）；校验 `Story.has($safePassage)` 并在无效时安全回退 `Bedroom` 且清理命名空间 `:passageend` 监听；增加 `promptToken` 与 `isVisible()` 恢复以防止并发/异常关闭后 `prompting` 锁死；在标题栏添加 `.CE-portable-wardrobe-close-btn`（`✖`），并在 `leftarm`/`rightarm`/`feetuse === "bound"` 时显示 `.CE-portable-wardrobe-notice` 非阻断提示（受诅咒装备仍受原版规则保护）。

## Testing
- 新增 [tests/portable_wardrobe.test.js](tests/portable_wardrobe.test.js)（9/9）覆盖上述渲染、生命周期、边界回退与 Tab 状态行为。
- `node --test tests/*.test.js`（393/393）
- `/usr/bin/python3 -m unittest discover -s tools -p 'test_*.py'`（128/128）
- `node tools/pre-e2e-checks.js`、`node tools/test_capture_runtime_story_fingerprint.js`、`python3 tools/build_story_catalog.py --check`、`python3 tools/release_regression.py --json`、`python3 tools/test_build_release.py`、`python3 tools/story_state_fixtures.py check`
- GitHub Actions `Cloud Browser E2E` 实机 Playwright Chromium（DoL `0.5.13.8` + ModLoader `2.101.1` + MapleBirch `v5.6.3`）验证：[Run #47501524588](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/actions/runs/47501524588)（`e2e_browser_smoke.mjs` PASS；战斗随身换装 12 场景专项测试 12/12 PASS、WARN=0、FAIL=0、locateWarns=0、dynamicWarns=0、`pageErrors=0`）

## Rollback
- 回退到 `v1.22.7` 可恢复上一稳定版本。

## [1.22.7] - 2026-12-05

## Added
- 面向 **Degrees of Lewdity `0.5.13.8`** + **MapleBirchFramework `v5.6.3`** 上线全量「剧情事件」启动配方体系与双体验模式（PR #38，闭环 Spec `#24` / `#25` 及 `#26`–`#37`）：
  - **Schema v2 与全量事件目录**：共收敛 **1,979** 条事件入口（**652** 条 `L2` 完整闭环 + **1,327** 条 `L1` 基础可启动），覆盖 `810` 条 `passage`、`1,141` 条 `pool-pin`、`9` 条 `chain` 与 `19` 条 `widget` 入口（`scripts/CE_StoryRecipeSchema.js`、`scripts/CE_StoryCatalog.js`、`story-events.json`）。
  - **独立「沙盒试玩」与安全就地触发**：原子快照/还原、成就屏蔽、SugarCube `Save.onSave` / 存档警示条、`allowCommit` 高危/结局防保留保护、池内点播（`pool-pin`）Fail-Closed 校验、Widget 容器触发及 `R2`/`R3` 就地触发写入摘要确认（`scripts/CE_StorySandbox.js`、`scripts/CE_StoryRecipeRunner.js`、`scripts/CE_StoryPoolPin.js`、`scripts/CE_StoryWidgetTrigger.js`）。
  - **贞操带优先覆盖专题**：涵盖 `70` 条独立 `L2` 贞操带事件入口与一般场景贞操关联标注、UI 一键「贞操带」筛选，以及进入前自动临时佩戴与退出还原（`scripts/CE_StoryChastityOverride.js`）。
  - **七大交互形态三级懒加载导航 Tab**：「剧情事件」Tab 重构为 7 大交互形态分组与按需渲染树（`scripts/CE_StoryEventsTab.js`、`css/CE_CSS.css`），兼容原有收藏/最近记录与一键搜索筛选。
  - **核心专题 L2 闭环**：覆盖钓鱼全系统、新版矿井、圣殿抄经室、万圣节南瓜大赛、Bailey 打手、Kylar 父母庄园、高街传单、城镇/荒野可攻略角色、妊娠/转化/噩梦与 27 个绝望循环正式结局等。
  - **GitHub Actions 云端真机 E2E 基础设施**：新增 `.github/workflows/e2e-browser.yml`、`tools/prepare_dol_0_5_13_8_host.py`、`tools/e2e_browser_smoke.mjs`，支持 PR 自动及 `workflow_dispatch` 手动构建 DoL `0.5.13.8` + ModLoader + MapleBirch `v5.6.3` 并执行 Playwright Headless Chromium 全链路实机验证。

## Testing
- `node --test tests/*.test.js`（384/384）
- `python3 -m unittest tools/test_prepare_dol_0_5_13_8_host.py tools/test_build_story_catalog.py tools/test_build_release.py tools/test_release_regression.py`（17/17）
- `node tools/pre-e2e-checks.js`、`python3 tools/build_story_catalog.py --check`、`python3 tools/release_regression.py`、`python3 tools/build_release.py --ce-root .`
- GitHub Actions `Cloud Browser E2E` 实机 Playwright Chromium 验证通过（1,979/1,979 目标存在且 `missing=0`、`pageErrors=0`、`blockingConsoleErrors=0`）

## Rollback
- 回退到 `v1.22.6` 可恢复上一稳定版本。

## [1.22.6] - 2026-11-29

## Changed
- 适配最新 **Degrees of Lewdity `0.5.13.8`** 与 **MapleBirchFramework `v5.6.3`**：
  - 将 `boot.json` 中 `maplebirch` 依赖及启动检测最低版本更新为 `>=5.6.3`，补全 `additionFile` 中的 `addon-replace/Widgets_6.txt`。
  - 修复 `CERegist.js` 与 `framework_detector.js` 在 MapleBirch `v5.6.3` 下的生命周期注册时机（提前到 `afterRegisterMod2Addon` 幂等注册，保留 `ModLoaderLoadEnd` 兜底）、移除 `modList.pushUnique` 依赖，并统一改用 `getAnyModByNameNoAlias` 避免 `Simple Frameworks` 别名误判。
  - 重写 `addon-replace/Widgets_5.txt` 与 `addon-replace/Widgets_6.txt`，确保与 MapleBirch `v5.6.3` `defiance` 战斗同伴补丁在双加载顺序下均无冲突；保护 `CE_CombatSkill.js` 对 `maplebirch.combat.CombatAction.reg` 的调用。
  - 适配 DoL `0.5.13.8` 宿主补丁：`ingame.js` 改锚定 `V.semen_amount < released`、`maxParasites` 迁移至 `parasite.js`（参数 `orifice`）并显式导出 `window.CE_parasiteControlLimit`、`FeatsUI` 适配 `<<elseif $debug>>`、`Widgets Market` 切换至 `$foodstuff[$stall_foodstuff].amount`、`Widgets Bodywriting` 改用 `findRegex` 同时兼容英/汉文本、`Widgets Text` 精确锚定 `<<widget "skincolourtext">>` 避免与 `skintonetext` 冲突。
  - 适配 DoL `0.5.13.8` 怀孕系统重构（`CE_Pregnancy.twee` 优先使用 `<<sceneInseminate>>`、`clearPlayerPregnancies()`、`$cumLoads`、`$pendingPregnancies` 与物种开关保护，保留旧版回退）。
  - 适配 MapleBirch `v5.6.3` 官方 `maplebirch.tool.patch.bodywriting.add` 纹身接口并修复 `Ce_tattoo_widget.twee` 索引读取、英汉双语写入与颜色判定；同步更新 `CE_StoryAdapter_D2_StallRent.js`（放行 `V.daily.stall_lewdity`）、`CE_featUnlocker.js`（排除/初始化 `seeds`）、`CE_customerEyesColor.js`（修复 `V.customEye` 读档初始化并保留 `V.custom_eyecolours`）、`CE_addAllClothes.js` / `CE_getAllCothes.twee`（英文服装备用名称）、`CE_statControl.js`（`VarHook.on` 回调参数）、`CE_TimeTravelPlus.js`（去除 `jumpToHour` 重复跳转）、`CE_hostLocationCatalog.js` / `CE_locationLabelsZhCN.js`（同步 `0.5.13.8` `Lake: Shore` 与新增调试目的地）及 `tools/release_regression.py`（跨平台 POSIX 路径比对）。
  - 包含矿井三个入口（`Mine Intro` / `Mine Return` / `Mine Escape`）与 `Maths Project` 经由 `School Library` 原生启动路径的 DoL `0.5.13.8` 适配。

## Testing
- `node --test tests/*.test.js`（321/321，新增 `tests/dol_0_5_13_8_maplebirch_5_6_3_compat.test.js` 及 `tests/story_adapter_d2.test.js` 回归）
- `node tools/pre-e2e-checks.js`、`node tools/test_capture_runtime_story_fingerprint.js`
- `python tools/build_story_catalog.py --check`、`python tools/story_state_fixtures.py check`、`python tools/test_build_release.py`
- `python tools/release_regression.py --json`、`python tools/build_release.py --ce-root .`
- 上游 DoL `0.5.13.8` 源码与 MapleBirch `v5.6.3` 补丁双顺序模拟验证（未执行真实浏览器实机 E2E）

## Rollback
- 回退到 `v1.22.5` 可恢复升级前的版本与 `maplebirch >=4.1.14` 依赖配置。

## [1.22.5] - 2026-08-22

## Added
- 新增“特殊住所”开关，可将象牙项链地下水牢和触手平原作为常驻住所使用。
- 两个住所提供轻量休息恢复，以及各自的粉雾/豌豆荚 kinky 互动。

## Testing
- `node --test tests/*.test.js`（299/299）
- `python tools/release_regression.py --json`
- `python tools/build_release.py`

## Rollback
- 回退到 `v1.22.4` 可移除本功能。

## [1.22.4] - 2026-08-22

## Added
- 综合设置新增“贞操带强制肛交倾向”开关，默认关闭并随 SugarCube 存档保存。
- 玩家佩戴任意 `chastity` 类型贞操带时，敌方在肛交条件满足的情况下固定选择肛交分支。
- 肛交不可用时自动回退到宿主原本的敌方行动逻辑。

## Testing
- `node --test`（299/299）
- `python tools/build_release.py`

## Rollback
- 回退到 `v1.22.3` 可移除本功能。

## [1.22.3] - 2026-08-21

## Changed
- 宿主游戏版本号不再参与剧情启动拦截；旧版、新版、缺失或非标准版本字符串都会继续进入实际能力检查。
- 移除 `boot.json` 中的 `GameVersion >=0.5.5.9` 依赖，避免 ModLoader 在剧情能力检查前按版本号拒绝加载。
- 目录、合同与来源证据仍严格固定为 DoL `0.5.10.12`，但不会要求用户运行相同版本。
- passage、SugarCube API、唯一原生链接、风险确认、状态 allowlist、事务回滚和看门狗门禁保持不变。

## Rollback
- 回退到 `v1.22.2` 可恢复宿主版本范围检查。

## [1.22.2] - 2026-08-21

## Added
- 新增统一 `CEStoryVersionPolicy`，集中解析、比较并审计剧情启动器的宿主版本范围，取代四处容易漂移的兼容判断副本。
- 新增完整版本矩阵回归，覆盖精确基线、前向修订、旧版、跨版本线、缺失与畸形版本，以及 Tab、Runtime、DirectEntry、NativeLink 和 Wave 3C 五层门禁。

## Changed
- 剧情目录、合同、指纹和已验证证据继续严格固定 DoL `0.5.10.12`；运行时宿主改为前向宽容范围 `>=0.5.10.12 <0.5.11.0`。
- `0.5.10.13` 及后续同线四段版本可在逐入口能力检查通过后启动；`0.5.10.11` 及更早版本、`0.5.11.0` 及以后版本仍安全拒绝。
- `StoryRuntime` 现在执行最终版本策略门禁，补上 2026-08-20 初次兼容改动遗漏的事务型入口检查。
- NativeLink 与 Wave 3C 合同保持严格来源版本，不再把其它版本的合同静默重写成 `0.5.10.12`；SugarCube `Story` API 继续作为全局 API 的兼容回退。
- 剧情 Tab 会对前向宿主显示“兼容模式”提示；版本范围只解除版本号阻断，不绕过 passage、Engine、唯一链接、风险确认、状态 allowlist、回滚和看门狗门禁。

## Testing
- `node --test tests/*.test.js`
- `node tools/pre-e2e-checks.js`
- `node tools/test_capture_runtime_story_fingerprint.js`
- `python -m unittest discover -s tools -p 'test_*.py' -v`
- `python tools/release_regression.py --json`
- `python tools/build_release.py`

## Compatibility
- 唯一已验证基线仍为 DoL `0.5.10.12`；`0.5.10.13+` 到 `<0.5.11.0` 属于 capability-gated best-effort 支持，不宣称具备相同的宿主指纹验证。
- 宿主版本必须是完整四段非负整数；仅容忍首尾空白和可选 `v` 前缀。缺段、多段、预发布后缀或非数字版本全部 fail closed。

## Rollback
- 回退到 `v1.22.1`；剧情入口将恢复为仅允许精确 `0.5.10.12`。

## Package
- 发布包继续由 manifest 驱动确定性构建，并附相邻 SHA-256 校验文件。

## [1.22.1] - 2026-08-19

## Added
- 热修复：直达适配器同时解析 `window.SugarCube.Story/Engine` 与 `window.Story/Engine`，修复本地游戏中大量 `story-start-unavailable` 导致入口不可点击的问题。
- `passage-api-unavailable` 与真正的 `story-start-unavailable` 现在使用不同诊断文案。
- 剧情栏目现从完整 453 节点 worklist 生成，覆盖 99 个系列的主要与次要剧情入口；用户点击“进入剧情”后直接进入该节点声明的原版 `storyStart`。
- 新增主要/次要、R0–R3、进度、搜索、收藏和最近入口筛选；99 个系列默认折叠，避免一次展开 453 张卡片。
- R2/R3 入口保留一次确认；宿主版本不匹配或 passage 缺失时拒绝跳转。
- Story Launcher MVP：正式启用 Dancing Lesson、Heel Lesson、Yoga Classes Change Room、Soup Kitchen Maths、Stall Rent 五个已验证 R1 节点。
- 新增机器可读的 `story-launcher-mvp-5` release profile，统一约束正式 catalog、worklist、manifest 和发布测试的五节点范围。
- 新增统一 `CEStoryNativeLinkRegistry`：105 个低风险零写入合同共用一个声明式适配器，不再按节点编写重复 JS；支持严格结构化链接证据和源码指纹对两种模式。
- Wave 3C：24 个已准入 R2 节点接入确认门控的零写入 native-link 适配器；22 个唯一链接升为 `source-adapted`（仍未 verified），2 个歧义链接 fail-closed。

## Changed
- `story-events.json` 与生成的 `CE_StoryCatalog.js` 由 6 条扩展到 453 条。成熟适配状态仍按原 worklist 显示，不把 direct-entry 伪装成 typed-adapter verified。
- Story Runtime 默认采用 `history-first`：进入目标剧情后由 DoL Back/Debug Back 回退，CE 负责清理 pending、watchdog 和生命周期 hook，并保留导航失败前的最小补偿。
- 正式 UI 展示并允许进入全部 453 个 direct-entry 节点；其中 5 个保留成熟 `verified` 标记，其余节点继续显示原有适配成熟度。
- M4/M5 重建与交付门禁保留并校验 release profile 中的五个 `verified` 节点，避免旧的零验证基线将其降级。

## Testing
- `node --test tests/*.test.js`
- `/usr/bin/python3 -m unittest discover -s tools -p 'test_*.py' -v` (113/113)
- `python3 tools/build_story_catalog.py --check`
- `python3 tools/release_regression.py --json`
- `python3 tools/build_release.py`

## Compatibility
- Story Launcher MVP 固定适配 DoL `0.5.10.12`；其他宿主版本会在启动前关闭事件入口。
- 既有 ModLoader / maplebirch>=4.1.14 / TweeReplacer / ReplacePatcher / SweetAlert2Mod / GameVersion 依赖不变。

## Known Limitations
- 本版仅交付五节点 MVP，不代表 99 系列、453 节点已全部可启动。
- R2/R3、随机选择器、战斗/囚禁、怀孕/结局和外部写入节点仍不在正式启用集。
- `fingerprint-pair` 合同在运行时才检查唯一可见原生链接；不满足时会拒绝启动且不写入状态。

## Rollback
- 回退到 `cheat-extended-1.22.0.zip`，或移除 Story Launcher 的 manifest 项及 `StoryCaption` 注册入口。

## Package
- 使用 manifest 驱动的确定性 ZIP；发布包内含五节点 MVP profile，并生成相邻 SHA-256 校验文件。

## [1.22.0] - 2026-08-12

## Added
- 全图传送：新 CE tab「全圖傳送」，默认目录 = host `majorAreas` ∪ `cheats-teleport`（去重），Debug 精选分组默认折叠。
- 危险模式：可搜索全部 non-widget passage（单次最多渲染 200 条），非安全目标 SweetAlert2/confirm 二次确认。
- 统一跳转流水线：服装店硬拦截、战斗 `<<endcombat>>`、优先 `<<cheats-teleport-function>>`、关 overlay、`Engine.play`。
- 收藏（软顶 50）与最近（20）写入 `$CE_fullMapTeleport`；宿主目录数据 `scripts/CE_hostLocationCatalog.js`。
- **Hotfix**：列表按钮使用 `<<capture>>` 固化目标，修复 `<<for>>` 点击时全部落到最后一个 passage（如 Forest Hunter Intro）的问题。
- **中文地名**：默认目录/Debug 精选/分组标题显示中文；`passage` 仍为英文以保证 `Engine.play` 正确。

## Changed
- **空间节点**：不再覆盖 `setup.majorAreas`，只读宿主列表；安全判定与 host 对齐；快捷跳转走 `setup.CEFullMapTeleport.teleportTo`；文案导流至全图传送。
- 版本 `1.21.0` → `1.22.0`。

## Testing
- `node --test tests/*.test.js`
- `node scripts/release/validate-package.js --dry-run`
- `node scripts/release/validate-package.js --package` + ZIP/sha256
- 真实宿主 E2E：DoL 0.5.10.12 + Maplebirch v4.1.14 + CE 1.22.0 ZIP（见交付说明）

## Compatibility
- 既有 ModLoader / maplebirch≥4.1.14 / TweeReplacer / ReplacePatcher / SweetAlert2Mod / GameVersion 依赖不变。
- 依赖宿主 widget `<<cheats-teleport-function>>`；缺失时 fallback 为 `<<endcombat>>`。

## Known Risks
- 危险模式任意 passage 仍可能软锁/坏档；默认 OFF。
- 条件类 cheats 入口默认隐藏（`conditional: true`），解锁状态未做运行时重算。
- 历史 addon `Widgets State Man_1/2` 源文件已删除；后续维护版本会同步移除失效 manifest 引用。

## Rollback
- 回退到 `cheat-extended-1.21.0.zip`；或移除 `CE_fullMapTeleport*` / `CE_hostLocationCatalog.js` 与 tab 注册，恢复旧 `CE_teleportation.twee`。

## Package
- Strict manifest ZIP + adjacent `.sha256`。

## [1.21.0] - 2026-08-10

## Added
- 战斗束缚：每场战斗一次判定、五类敌人概率、独立类别与宿主原生装备流程。
- 中英文设置页、快捷入口、模拟/确认施加、存档迁移与状态清理。

## Changed
- 概率设置改为 numberslider + 数字输入双控，所有输入钳制到 0–100；运行时使用真实 `:passagedisplay` 事件并采用扩展自有 namespace。
- 战斗束缚启动时只读取宿主已有的只读 `window.setup` 并向其注册 API；宿主尚未提供 `setup` 时安全停止。移除该设置页 `checkbox` / `listbox` 不支持的 `autocheck` 参数。
- 随身衣柜不再执行 `window.setup = window.setup || {}`；仅在宿主已有 `setup` 是可扩展对象时挂载 `CEPortableWardrobe`，避免 Maplebirch v4.1.14 的只读全局属性中断后续 CE 脚本。

## Testing
- `node --test tests/*.test.js`（38/38 GREEN；含只读且不可配置 `window.setup` 下随身衣柜与后续战斗 API 连续注册回归测试）
- `node --check scripts/CE_combatRestraint.js` and all feature JavaScript files.
- `node scripts/release/validate-package.js --dry-run`
- `node scripts/release/validate-package.js --package` with ZIP integrity, allowlist membership, and SHA-256 verification.
- 真实 Chromium E2E：DoL 0.5.10.12 + Maplebirch v4.1.14 + 本 CE ZIP；确认 `window.setup` 为 `writable:false/configurable:false` 但可扩展，`typeof window.setup.CEPortableWardrobe === "object"`、`typeof window.setup.CECombatRestraint === "object"`，且无只读 `setup` / `tw-user-script` 启动错误。

## Compatibility
- Requires the existing ModLoader/TweeReplacer/ReplacePatcher/SweetAlert2Mod/GameVersion contracts declared in `boot.json`.
- 已在真实 SugarCube 宿主与 Maplebirch v4.1.14 加载链完成 Chromium E2E。

## Known Risks
- 若未来宿主完全不提供 `setup`，或提供不可扩展的 `setup` 对象，随身衣柜会安全跳过 API 注册而不抛错；当前 Maplebirch v4.1.14 的对象可扩展，已通过真实 E2E。
- 日志中的 `TweeReplacer cannot find findString ... Widgets Market` 是既有 addon 对宿主版本敏感的兼容警告；本次战斗束缚根因修复未修改该非本功能补丁。
- Historical manifest entries `addon-replace/Widgets State Man_1.txt` and `addon-replace/Widgets State Man_2.txt` point to files removed from the source tree. A later maintenance revision removes those stale entries; released 1.21.0 archives remain unchanged.
- Native host equipment APIs and exact passage event payload remain version-sensitive; toy wear now supplies only temporary hidden fallback DOM (`stiWearButton`, `stiCarryButton`, `sti_already_owned_*`, `carryCount`, `stiCursedText`) and removes only nodes it created. If the host throws after mutating inventory/worn state, the state is re-read before deciding failure or trying another candidate.
- `anal_shield` rejection paths remain delegated to the native wear function while the temporary DOM bridge prevents missing-node errors.
- `scripts/CE_sideBarIcon.js` was pre-existing user-modified (“dirty”); the feature change is limited to its reversible menu entry and is recorded here.

## Rollback
- Remove the combat-restraint manifest entries, `scripts/CE_combatRestraint.js`, and `game/CE_combatRestraint.twee`; remove the reversible sidebar menu entry. Restore the prior release archive.

## Package
- Strict manifest-derived ZIP excludes `tests/`, `scripts/release/`, `.git/`, `.DS_Store`, backups, and other development artifacts; adjacent `.sha256` is generated and verified.
