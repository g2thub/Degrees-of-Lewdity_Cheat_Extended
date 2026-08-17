# DoL 0.5.10.12 宿主基线

本文锁定 CE 剧情事件工作的源码参考、编译宿主和测试依赖。源码 tag、汉化发布资产、本地整合 HTML 是三个不同层次，不能用其中一个的版本号代替另一个的内容指纹。

## 1. 已锁定基线

### 1.1 官方游戏源码

- 仓库：[Vrelnir/degrees-of-lewdity](https://gitgud.io/Vrelnir/degrees-of-lewdity)
- tag：[0.5.10.12](https://gitgud.io/Vrelnir/degrees-of-lewdity/-/tree/0.5.10.12)
- commit：[3ecf56d7337e76a0bdf9f5284c483d7ecdd511d0](https://gitgud.io/Vrelnir/degrees-of-lewdity/-/commit/3ecf56d7337e76a0bdf9f5284c483d7ecdd511d0)
- commit 时间：`2026-06-14T22:06:39+01:00`
- commit 标题：`Updated to 0.5.10.12`

该 commit 的 `version` 文件为 `0.5.10.12`，`game/01-config/sugarcubeConfig.js` 中 `StartConfig.version` 也是 `0.5.10.12`。这是剧情逻辑和 Twee/JavaScript 来源引用的候选源码基线；在建立逐 passage 来源映射前，不把它当作本地整合宿主的字节级构建证明。

### 1.2 中文本地化发布

- 发布仓库：[Eltirosto/Degrees-of-Lewdity-Chinese-Localization](https://github.com/Eltirosto/Degrees-of-Lewdity-Chinese-Localization)
- tag：[v0.5.10.12-chs-1.0.8a](https://github.com/Eltirosto/Degrees-of-Lewdity-Chinese-Localization/tree/v0.5.10.12-chs-1.0.8a)
- commit：[866d0558c8ad3d67176246198d893b4c4f9f8239](https://github.com/Eltirosto/Degrees-of-Lewdity-Chinese-Localization/commit/866d0558c8ad3d67176246198d893b4c4f9f8239)
- release：[v0.5.10.12-chs-1.0.8a](https://github.com/Eltirosto/Degrees-of-Lewdity-Chinese-Localization/releases/tag/v0.5.10.12-chs-1.0.8a)
- commit 时间：`2026-06-28T15:43:01+08:00`

该仓库是发布与说明仓库，不包含完整游戏源码。其 README 说明 ModLoader 游戏本体由 [Lyoko-Jeremie/DoLModLoaderBuild](https://github.com/Lyoko-Jeremie/DoLModLoaderBuild) 构建，汉化内容由独立的 `ModI18N` 包加载。

本基线使用 release 资产 `DoL-ModLoader-0.5.10.12-v2.101.1.zip`：

| 对象 | SHA-256 |
| --- | --- |
| 官方汉化发布 ZIP | `a6d0d558712cac63d67c57836b0f14b0925c5b1b103290245361c0f81669a9d8` |
| ZIP 内 `Degrees of Lewdity.html` | `a320b4f5853087ba0ecd633e745ea5b37ec5d9128beecf40d2800940465b90f8` |

GitHub release API 返回的 ZIP digest 与本地下载后计算的值一致。

### 1.3 当前本地编译宿主

文件：

```text
../DoL-0.5.10.12-Lyra-1.0.8a-besc-hikari-ucb-0628-backup-20260814-1450/Degrees of Lewdity.html
```

| 属性 | 值 |
| --- | --- |
| 文件大小 | `80,582,475` bytes |
| SHA-256 | `d6b1e6ac8ba29ea48154e5716121a05f73418039b407a82afa80fdebd3018c4a` |
| `StartConfig.version` | `0.5.10.12` |
| ModLoader 核心版本 | `2.101.1` |
| 本地宿主 Git commit | `080d39573019a89baaa4c0063cb53cd53fe60a4c` |

本地 HTML 不是上述 release HTML 的字节副本。它额外内嵌了 27 个 Mod ZIP，其中 Lyra manifest 为 `0.5.10.12-1.0.8a-0628-besc-hikari-ucb`。但是，对 release HTML 和本地 HTML 使用 `tools/extract_story_candidates.py` 后进行逐 passage 比较，结果为：

- 两边均有 `15,431` 个 passage；
- `(pid, title)` 集合完全相同；
- tags、content length 和 content SHA-256 全部相同；
- `changed_common = 0`、`only_release = 0`、`only_local = 0`。

因此，P0 的静态 base-game passage 分析可以把本地 HTML 视为 release HTML 的静态 passage 等价样本；这不证明 27 个内嵌 Mod 在运行时没有新增、替换 passage 或改变条件。正式运行支持只针对完整支持键，不得仅凭 `0.5.10.12` 宣称覆盖任意整合构建。

正式支持键定义为：

```text
{ gameVersion, hostSha256, enabledModSetAndOrder, maplebirchSha256, ceCommit }
```

本地整合 HTML 的 SHA、ModLoader/maplebirch/CE 版本是当前静态基线的证据；27 个内嵌 Mod 的完整 manifest、启用状态、加载顺序，以及加载后 `Story`/`setup` 指纹仍是进入运行时 E2E 前的阻塞项。版本或支持键任一部分不匹配时，剧情强制触发功能必须降级为禁用。

## 2. 依赖证据

当前 HTML 的 ModLoader 源码内 `ModUtils.version` 返回 `2.101.1`，对应 ModLoader tag [`2.101.1`](https://github.com/Lyoko-Jeremie/sugarcube-2-ModLoader/tree/2.101.1) 和 commit [`17c16d91b6c10ea14ee19a4ddd49a3f76bd1655f`](https://github.com/Lyoko-Jeremie/sugarcube-2-ModLoader/commit/17c16d91b6c10ea14ee19a4ddd49a3f76bd1655f)。本地 HTML 内嵌的相关依赖为：

| Mod | 嵌入版本 | CE / maplebirch 要求 |
| --- | --- | --- |
| ModLoader | `2.101.1` | CE `>=2.17.0`；maplebirch `>=2.0.0` |
| ModLoaderGui | `1.9.1` | maplebirch `>=1.0.0` |
| ConflictChecker | `1.3.0` | maplebirch `>=1.0.0` |
| ModSubUiAngularJs | `1.2.0` | maplebirch `>=1.0.0` |
| BeautySelectorAddon | `2.9.0` | maplebirch `>=2.0.0` |
| ModLoader DoL ImageLoaderHook | `2.101.0` | CE `>=1.0.0` |
| TweeReplacer | `1.7.0` | CE/maplebirch `>=1.0.0` |
| ReplacePatcher | `1.3.0` | CE/maplebirch `>=1.0.0` |
| SweetAlert2Mod | `1.1.0` | CE `^1.0.0` |
| CheckGameVersion | `2.2.1` | 提供运行时游戏版本检查 |

maplebirch 和 CE 没有嵌入当前 HTML，而是在测试时外部加载：

- maplebirch 源码 HEAD/tag `maplebirch-release-v4.1.14`：`cf57f88cfaac9536bdf8d28b6ada64724dd1fead`；`package.json` 与本地 Mod ZIP manifest 均声明 `4.1.14`。本地 `package/maplebirch-0.5.10.12-v4.1.14.mod.zip` SHA-256 为 `a95583750131c718a236a3a925e294f7b2b373452b499b6ef3b103d3cbef1f8a`。
- CE `boot.json` 声明版本 `1.22.1`，要求 maplebirch `>=4.1.14` 和 GameVersion `>=0.5.5.9`。本地 release tag `v1.22.1` 解析到 `71dab2df286807429a41a566bba17e8b1b5c15e3`；当前开发 HEAD 会继续前进，测试报告必须另记实际 HEAD。原始 ZIP SHA-256 为 `9eeeb909dbb9bb3c57a81b8e68e97995a0ca31710488bcdaf2841a01a4d28626`。

## 3. 复现命令

锁定远端 refs：

```bash
git ls-remote --tags https://gitgud.io/Vrelnir/degrees-of-lewdity.git refs/tags/0.5.10.12
git ls-remote --tags https://github.com/Eltirosto/Degrees-of-Lewdity-Chinese-Localization.git refs/tags/v0.5.10.12-chs-1.0.8a
git ls-remote --tags https://github.com/Lyoko-Jeremie/sugarcube-2-ModLoader.git refs/tags/2.101.1
git ls-remote --tags https://github.com/MaplebirchLeaf/SCML-DOL-maplebirchframework.git refs/tags/maplebirch-release-v4.1.14
```

只读浅克隆源码：

```bash
tmp_dir="$(mktemp -d)"
git clone --depth 1 --branch 0.5.10.12 https://gitgud.io/Vrelnir/degrees-of-lewdity.git "$tmp_dir/official"
git clone --depth 1 --branch v0.5.10.12-chs-1.0.8a https://github.com/Eltirosto/Degrees-of-Lewdity-Chinese-Localization.git "$tmp_dir/localization-release"
git -C "$tmp_dir/official" rev-parse HEAD
git -C "$tmp_dir/localization-release" rev-parse HEAD
```

复核 release 和本地宿主：

```bash
release_url="https://github.com/Eltirosto/Degrees-of-Lewdity-Chinese-Localization/releases/download/v0.5.10.12-chs-1.0.8a/DoL-ModLoader-0.5.10.12-v2.101.1.zip"
curl -L --fail "$release_url" -o "$tmp_dir/DoL-ModLoader.zip"
shasum -a 256 "$tmp_dir/DoL-ModLoader.zip"
unzip -p "$tmp_dir/DoL-ModLoader.zip" "Degrees of Lewdity.html" > "$tmp_dir/release-host.html"
shasum -a 256 "$tmp_dir/release-host.html"
shasum -a 256 "../DoL-0.5.10.12-Lyra-1.0.8a-besc-hikari-ucb-0628-backup-20260814-1450/Degrees of Lewdity.html"
python3 tools/extract_story_candidates.py "$tmp_dir/release-host.html" -o "$tmp_dir/release-candidates.json"
python3 tools/extract_story_candidates.py "../DoL-0.5.10.12-Lyra-1.0.8a-besc-hikari-ucb-0628-backup-20260814-1450/Degrees of Lewdity.html" -o "$tmp_dir/local-candidates.json"
python3 tools/compare_story_candidates.py "$tmp_dir/release-candidates.json" "$tmp_dir/local-candidates.json"
```

## 4. 证据边界与未确认事项

1. 官方源码 tag 可以唯一定位；汉化发布 tag、release 资产和 ModLoader tag也可以唯一定位。
2. 汉化发布仓库不保存完整游戏或汉化源码，因此不能从该仓库 commit 单独重建 release HTML；还需要其 README 指向的 ModLoader 和 I18N 构建工作流及对应依赖资产。
3. 本地 HTML 与公开 release HTML 的 passage 内容完全一致，但文件 SHA 不同。不能把本地 SHA 写成官方 release SHA，也不能声称官方源码直接编译就会得到任一 ModLoader HTML 的字节结果。
4. `besc`、`hikari`、`ucb` 和 `0628` 只在本地 Lyra manifest、目录名和本地初始提交说明中得到确认。当前证据不能把这组整合选项唯一映射到一个公开 Git commit；它们属于本地整合层，不作为官方源码身份的一部分。
5. maplebirch 与 CE 均未嵌入宿主 HTML。浏览器端最终测试必须同时记录宿主 SHA、maplebirch ZIP SHA、CE commit/ZIP SHA 和实际加载顺序。
