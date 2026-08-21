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

正式支持键由静态宿主身份和浏览器加载后身份共同组成：

```text
{
  gameVersion,
  hostSha256,
  embeddedModInventorySha256,
  runtimeModSetAndOrderSha256,
  storyFingerprintSha256,
  setupSurfaceFingerprintSha256,
  maplebirchSha256,
  ceCommit,
  ceZipSha256
}
```

本地整合 HTML 的 SHA 和内嵌 ZIP inventory 可以静态复现；最终启用状态、依赖处理后的加载顺序和加载后 `Story`/`setup` 指纹只能由真实浏览器采集。`setupSurfaceFingerprintSha256` 是粗粒度 API 兼容门禁，不能代替逐事件的 passage/widget/函数指纹。

从 CE `1.22.2` 起，必须区分“验证基线”和“宽容运行支持”：

- `0.5.10.12` 仍是唯一的目录来源、合同、内容指纹和完整支持键验证基线；其它宿主不得冒充该来源版本或继承其已验证声明。
- 运行宿主采用完整四段数值区间 `>=0.5.10.12 <0.5.11.0`。基线后的同线版本属于 capability-gated best-effort 支持，不代表其宿主 SHA、Mod inventory 或全局 Story 指纹已经获批。
- 版本范围匹配只允许继续执行逐入口门禁；目标 passage、SugarCube API、唯一原生链接、风险确认、写入 allowlist、补偿和看门狗任一检查失败，仍必须在副作用前禁用该入口。
- `0.5.10.11` 及更早版本、`0.5.11.0` 及以后版本，以及缺失、非四段或带后缀的版本字符串一律 fail closed。后续扩大窗口必须显式修改统一版本策略并补齐回归矩阵。

### 1.4 内嵌 Mod inventory

[0.5.10.12-local-integrated-mods.json](../data/host/0.5.10.12-local-integrated-mods.json) 是从 `window.modDataValueZipList` 直接生成的 machine-readable inventory。当前结果为：

- `embeddedCount = 27`；每项均有数组序号、manifest 名称/版本、ZIP SHA-256、`boot.json` SHA-256、依赖声明和别名；
- `inventorySha256 = c17e55a8c4de6c9d54c0c25e356472b3b610a85cf1b21ae7d091c4e496871497`；
- 数组顺序是 ModLoader `LocalLoader` 的输入顺序，不宣称等于依赖处理后的最终运行顺序；
- `staticState = embedded-loader-input` 证明 ZIP 已内嵌、可解码且 manifest 可解析；`runtimeEnabled = null` 明确表示尚未由浏览器证明初始化成功。

27 项按输入顺序为：

```text
ModLoaderGui@1.9.1, ConflictChecker@1.3.0,
ModLoader DoL ImageLoaderHook@2.101.0, ModSubUiAngularJs@1.2.0,
BeautySelectorAddon@2.9.0, ImageLoaderHook2BeautySelectorAddon@1.1.0,
CheckGameVersion@2.2.1, CheckDoLCompressorDictionaries@1.3.0,
TweeReplacerLinker@1.0.0, TweeReplacer@1.7.0,
I18nTweeReplacer@1.1.0, I18nTweeList@1.0.0,
I18nScriptList@1.0.0, ReplacePatcher@1.3.0,
TweePrefixPostfixAddon@1.0.1, Diff3WayMerge@1.1.1,
DoLTimeWrapperAddon@1.2.0, ModdedClothesAddon@1.6.3,
ModdedHairAddon@1.0.2, ModdedFeatsAddon@1.1.1,
SweetAlert2Mod@1.1.0, ModuleCssReplacer@1.0.1,
DoLLinkButtonFilter@1.1.0, ModI18N@1.0.8a,
Cheat-Lyra@1.1.3, CombatStatusDisplay-Lyra@1.0.1,
Lyra@0.5.10.12-1.0.8a-0628-besc-hikari-ucb
```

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
- CE `boot.json` 声明版本 `1.22.2`，要求 maplebirch `>=4.1.14` 和 GameVersion `>=0.5.5.9`。本节保留的 `v1.22.1` commit 与 ZIP SHA-256 仅是上一版基线证据；`1.22.2` 测试报告和 Release 必须另记实际 tag commit 与新 ZIP SHA-256。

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
python3 tools/extract_host_mod_inventory.py \
  "../DoL-0.5.10.12-Lyra-1.0.8a-besc-hikari-ucb-0628-backup-20260814-1450/Degrees of Lewdity.html" \
  -o "$tmp_dir/local-host-mods.json"
cmp data/host/0.5.10.12-local-integrated-mods.json "$tmp_dir/local-host-mods.json"
```

### 3.1 浏览器加载后采集

`tools/capture_runtime_story_fingerprint.js` 必须在精确宿主加载 maplebirch 与当前 CE、并触发 `:storyready` 后执行。它从 `window.modUtils` 记录实际 Mod 名称、版本和最终顺序，优先通过 SugarCube `Story.getAllRegular/getAllInit/getAllWidget` 枚举已加载 passage，并记录 `setup` 顶层 API 的类型/函数源码/对象键表面。报告还以结构化 `browser` 对象记录 `navigator.userAgent`、platform、vendor、language 和可用的 User-Agent Client Hints，供测试报告解析浏览器版本；浏览器元数据不参与 Mod/Story 内容指纹。只有宿主未暴露上述 Story API 时才退回 DOM；报告的 `story.enumerationSource` 会明确写为 `dom-fallback`，这种报告不得批准为正式基线。结果同时返回并写入 `window.CE_RUNTIME_STORY_FINGERPRINT`，供浏览器 E2E 保存为 JSON。

运行时基线验收必须保存并断言：

1. `gameVersion`、ModLoader 版本和实际 Mod 顺序完整，maplebirch 与 CE 均存在且版本正确；
2. 27 个内嵌项均出现在运行列表，缺失、重复、版本漂移或顺序变化均失败；
3. `story.enumerationSource = sugarcube-story-api`，且 `story.passageCount`、`story.fingerprintSha256` 和 `setup.surfaceFingerprintSha256` 与批准基线一致；
4. 最终 result envelope 的 `browser.userAgent` 与 `browser.platform` 非空，并保存 maplebirch ZIP SHA-256、CE commit/ZIP SHA-256 和加载日志中的错误；浏览器版本从结构化 browser 字段解析，不依赖控制台文本；
5. 每个已发布剧情事件仍校验自己的来源指纹；全局指纹不能把一个失效事件误判为可用。

## 4. 证据边界与未确认事项

1. 官方源码 tag 可以唯一定位；汉化发布 tag、release 资产和 ModLoader tag也可以唯一定位。
2. 汉化发布仓库不保存完整游戏或汉化源码，因此不能从该仓库 commit 单独重建 release HTML；还需要其 README 指向的 ModLoader 和 I18N 构建工作流及对应依赖资产。
3. 本地 HTML 与公开 release HTML 的 passage 内容完全一致，但文件 SHA 不同。不能把本地 SHA 写成官方 release SHA，也不能声称官方源码直接编译就会得到任一 ModLoader HTML 的字节结果。
4. `besc`、`hikari`、`ucb` 和 `0628` 只在本地 Lyra manifest、目录名和本地初始提交说明中得到确认。当前证据不能把这组整合选项唯一映射到一个公开 Git commit；它们属于本地整合层，不作为官方源码身份的一部分。
5. maplebirch 与 CE 均未嵌入宿主 HTML。浏览器端最终测试必须同时记录宿主 SHA、maplebirch ZIP SHA、CE commit/ZIP SHA 和实际加载顺序。
6. 本次 P0 静态工作没有完成浏览器主运行环境中的指纹采集，因此 27 项的 `runtimeEnabled`、最终依赖顺序、加载后 Story 指纹和 setup 表面指纹仍为明确 blocker。在首次精确宿主 E2E 产出并批准运行时 JSON 前，不得把静态 inventory 当作完整支持键，也不得启用剧情强制触发。
