# 开发计划

按本轮用户确定的方向执行：效率和成果优先，允许实现粗糙，边做边改。保留原计划的 1、2、5，压成三件事。快速跑通做一次，新版适配和剧情扩展交替推进。

执行规格见 [GitHub Issue #20](https://github.com/g2thub/Degrees-of-Lewdity_Cheat_Extended/issues/20)；本地副本见 [开发规格](DEVELOPMENT_SPEC.md)。

## 已做

- `/tmp/dol-extension-venv/bin/python tools/build_release.py --ce-root .` 已生成并验证 `dist/cheat-extended.mod.zip` 与 SHA-256 文件。版本 `1.22.5`，112 个资源，SHA-256 `3324f92b5d53e9a9cb4ec9e4a867e98549ec04099e9fbc7f22be1adfdcf4c06f`。
- 已从官方 GitGud 源码仓库检出 DoL `0.5.13.8` tag（commit `fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad`），源码仅放在 `/tmp/dol-0.5.13.8-source`，没有复制或提交游戏源码。
- 矿井菜单保持原 event ID 与收藏/最近状态关联，改为 `Mine Intro`、`Mine Return` -> `Mine`、`Mine Escape`；复用原版 Mine Intro 的 `mine_init` 和 Mine Return 的状态转换，拒绝缺失 Mine setup/tunnel 的普通进入/逃脱，不重置既有 mine 状态。R2 逃脱取消确认时不导航。
- Maths project 菜单启动改为沿原版 School Library 初始化和链接进入 `Maths Project`，再沿原版 `Work on solution` 链接到 `Maths Project Work`；保留原版状态、时间和技能变化，并在成功或条件失败分支验证。未升级目录适配成熟度。
- 两条功能路径通过 Story Tab facade 与模拟 SugarCube 生命周期测试；实际 DoL 0.5.13.8 游戏/ModLoader 短路径尚未运行，不能描述为游戏内验证。

## 已知问题

- 仍未在真实 0.5.13.8 游戏/ModLoader 会话中执行三个矿井入口和 Maths project 的操作路径；当前结论基于官方 tag 源码及模拟宿主回归。
- 产包基于当前 CE 1.22.5 代码；打包验证不代表其他剧情或主要功能已适配 DoL 0.5.13.8。

## 接下来

1. 可运行 DoL 0.5.13.8 ModLoader 时短路径试用三个矿井入口和 Maths project 单次 Work on solution；只按实际覆盖范围记录验证。
2. 从本次官方 0.5.13.8 源码差异开始，挑选下一项影响实际使用的兼容问题，或继续一个具体剧情小批。
3. 需要新安装包时复用现有 `python3 tools/build_release.py --ce-root .` 命令。
