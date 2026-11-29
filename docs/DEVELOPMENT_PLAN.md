# 开发计划

按本轮用户确定的方向执行：效率和成果优先，允许实现粗糙，边做边改。保留原计划的 1、2、5，压成三件事。快速跑通做一次，新版适配和剧情扩展交替推进。

执行规格见 [GitHub Issue #20](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/issues/20)；本地副本见 [开发规格](DEVELOPMENT_SPEC.md)。

## 已做

- `python tools/build_release.py --ce-root .` 已生成并验证 `dist/cheat-extended.mod.zip` 与 SHA-256 文件。版本 `1.22.5`，112 个资源，SHA-256 `d6dd8479be25eb1aea718c34c90b8bbf2f5e855f170f911fb93bb0ce26bf61fe`。
- 已对照官方 DoL `0.5.13.8` tag（commit `fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad`）和 MapleBirchFramework `v5.6.3` 源码完成核对；参考源码仅保留在临时目录，没有复制或提交游戏源码。
- 完成 **MapleBirchFramework `v5.6.3` 集成适配**：
  - 将 `boot.json`、`CERegist.js`、`framework_detector.js` 依赖版本统一更新至 `maplebirch >=5.6.3`，补全 `additionFile` 遗漏的 `addon-replace/Widgets_6.txt`。
  - 修复 `CERegist.js` 区域注册生命周期（提前至 `afterRegisterMod2Addon` 并保留 `ModLoaderLoadEnd` 幂等兜底）、移除 `modList.pushUnique`，全仓库框架检测统一改用 `getAnyModByNameNoAlias` 避免 `Simple Frameworks` 别名冲突。
  - 调整 `addon-replace/Widgets_5.txt` 与 `addon-replace/Widgets_6.txt` 以与 MapleBirch `v5.6.3` `defiance` 战斗同伴补丁在双加载顺序下共存；`CE_tattoo.js` 优先接入 `maplebirch.tool.patch.bodywriting.add`；`CE_CombatSkill.js` 增加安全判空。
- 完成 **DoL `0.5.13.8` 宿主补丁与主要功能适配**：
  - 修复 `boot.json` 中 6 处宿主补丁（`ingame.js` 改锚定 `V.semen_amount < released`、`maxParasites` 迁移至 `parasite.js` 并改用参数 `orifice`、`FeatsUI` 适配 `<<elseif $debug>>`、`Widgets Market` 切至 `$foodstuff[$stall_foodstuff].amount`、`Widgets Bodywriting` 改用 `findRegex` 同时匹配英/汉文本、`Widgets Text` 精确锚定 `<<widget "skincolourtext">>`）。
  - 适配怀孕系统重构（`game/CE_Pregnancy.twee` 优先使用 `<<sceneInseminate>>` 与 `clearPlayerPregnancies()`，兼容旧版回退）；同步修复 `Ce_tattoo_widget.twee`、`CE_StoryAdapter_D2_StallRent.js`（放行 `V.daily.stall_lewdity`）、`CE_featUnlocker.js`（`seeds`）、`CE_customerEyesColor.js`（`V.customEye` / `V.custom_eyecolours`）、`CE_addAllClothes.js` & `CE_getAllCothes.twee`（英文名称回退）、`CE_parasiteControl.js`、`CE_statControl.js`、`CE_TimeTravelPlus.js`、`CE_hostLocationCatalog.js` / `CE_locationLabelsZhCN.js` 及 `tools/release_regression.py` 跨平台路径检查。
- 矿井入口与 Maths Project 启动已沿用上一轮适配，本轮新增 `tests/dol_0_5_13_8_maplebirch_5_6_3_compat.test.js` 及 `tests/story_adapter_d2.test.js` 回归，通过 Node 全量测试（321/321）、`pre-e2e-checks.js`、源码双顺序补丁模拟和 `release_regression.py`（5/5 项全绿）。

## 已知问题

- 仍未在真实 DoL `0.5.13.8` + MapleBirchFramework `v5.6.3` 浏览器/ModLoader 会话中执行实机游戏 E2E；当前结论基于官方 tag 源码、单元测试、补丁双顺序模拟和打包回归。
- 产包版本号仍沿用 CE `1.22.5`（与 `mvp-release-profile.json` 保持同步），后续如正式发版可统一升版本号并更新 `CHANGELOG.md`。

## 接下来

1. 在可运行 DoL `0.5.13.8` + `maplebirch-0.5.13.8-v5.6.3.mod.zip` 的浏览器/ModLoader 中实机冒烟测试 CE 入口、怀孕/纹身/黑心商店/成就/眼色/拳皇伤害、三个矿井入口、Maths Project 和 Stall Rent。
2. 根据实机反馈处理剩余兼容细节，并按系列小批继续推进下一批剧情适配。
3. 需要新安装包时复用现有 `python3 tools/build_release.py --ce-root .` 命令。
