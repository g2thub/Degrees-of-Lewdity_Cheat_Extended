# Changelog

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
- 历史 addon `Widgets State Man_1/2` 等缺失项仍为 known closure warnings。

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
- Historical manifest entries `addon-replace/Widgets State Man_1.txt` and `addon-replace/Widgets State Man_2.txt` remain absent from the source tree. They are retained for manifest compatibility and are reported as explicit known closure warnings; they are not counted as packaged files.
- Native host equipment APIs and exact passage event payload remain version-sensitive; toy wear now supplies only temporary hidden fallback DOM (`stiWearButton`, `stiCarryButton`, `sti_already_owned_*`, `carryCount`, `stiCursedText`) and removes only nodes it created. If the host throws after mutating inventory/worn state, the state is re-read before deciding failure or trying another candidate.
- `anal_shield` rejection paths remain delegated to the native wear function while the temporary DOM bridge prevents missing-node errors.
- `scripts/CE_sideBarIcon.js` was pre-existing user-modified (“dirty”); the feature change is limited to its reversible menu entry and is recorded here.

## Rollback
- Remove the combat-restraint manifest entries, `scripts/CE_combatRestraint.js`, and `game/CE_combatRestraint.twee`; remove the reversible sidebar menu entry. Restore the prior release archive.

## Package
- Strict manifest-derived ZIP excludes `tests/`, `scripts/release/`, `.git/`, `.DS_Store`, backups, and other development artifacts; adjacent `.sha256` is generated and verified.
