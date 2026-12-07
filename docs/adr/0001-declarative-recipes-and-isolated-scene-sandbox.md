# 声明式启动配方与独立沙盒试玩架构

为将 Story Event Launcher 从仅 9 个专用适配器 + 444 个裸跳入口扩展至覆盖 DoL `0.5.13.8` 全量互动事件，我们决定采用“4 种通用运行时原语（`passage`、`pool-pin`、`widget`、`chain`）+ 声明式**启动配方 (Launch Recipe)**”驱动所有**事件入口 (Event Entry)**，并建立**就地触发 (Live Launch)** 与**沙盒试玩 (Scene Sandbox)** 双模式隔离执行机制，其中**沙盒试玩**使用 CE 自身独立快照而非复用宿主原生 `$frozenValues`。

## Considered Options

- **继续逐事件手写专用 JS 适配器（`CE_StoryAdapter_*.js`）**：需要为数百至上千个事件维护独立文件，在人力与跨版本维护成本上不可持续；现有 9 个专用适配器已证明仅适合极少数强状态机入口。
- **全量使用 `CE_StoryDirectEntryAdapter` 裸跳 `Engine.play`**：遇到依赖 `$NPCList`、`$phase`、临时上下文或随机事件池的剧情会报错、代词缺失或逻辑卡死。
- **直接复用 DoL 宿主 `<<freezePlayerStats>>` / `$frozenValues`（`base-debug/scene-viewer.twee`）**：经源码核对，DoL 自身的 `special-nightmares`（噩梦）与《Hopeless Cycle》画作流程也会读写 `$frozenValues`，且 `<<freezePlayerStats>>` 在 `$frozenValues` 已存在时会直接跳过，导致从沙盒进入噩梦或画作时快照相互覆盖或还原失效。
- **绕过 `<<runeventpool>>` 直接抽取内联片段渲染**：会跳过外层事件池的 NPC 生成与地点初始化并随源码改名剧烈漂移，因此改为利用宿主原生 `V.eventPoolOverride` 并在 `T.eventpool` 内严格校验命中（Fail-Closed）。

## Consequences

- **池内点播 (Pool Pin)** 在执行 `<<runeventpool>>` 前强制校验目标事件 ID 是否存在于当前 `T.eventpool` 中；未命中时立即中止并输出缺失条件诊断（在**沙盒试玩**中自动还原快照），绝不静默回退为随机播放其他事件。
- **沙盒试玩**将快照保存在 CE 独立命名空间内，进入时常驻「沙盒试玩中 · 退出并还原原档」操作条，默认屏蔽 `feats` 成就解锁并提醒玩家避免在沙盒态覆盖正常存档，同时保留显式的高级「解除沙盒并保留当前状态」选项。
- 既有的 9 个专用 JS 适配器作为成熟 `L2` 实现继续在统一运行时下运行。
- 自 `v1.22.10` 起，4 原语运行时、DoL `0.5.13.8` 源码驱动配方覆盖层（`z-e2e-verified-setup.json`）、冻结 `State.prng` 下的 `prngPull` / 嵌套 `pinPath` **池内点播**探测、天气与 NPC 服装兼容防护及零链接空段落续接均已通过 8 分片云端真实浏览器 E2E 全量验证（1,979/1,979 Sandbox 与 1,100/1,100 Live 全部 0 失败）。
- 自 `v1.22.11` 起，补充 `CE_StorySandbox` / `CE_StoryRuntime` 的 DOM、jQuery 与原生宿主引用克隆守卫（消除沙盒退出后原版 `<<numberStepper>>` `Illegal invocation`）、`CE_StoryRecipeRunner` 对 DoL `<= 0.5.12.13` 旧版妊娠结构的兼容桥接、`CE_StoryWidgetTrigger` 的 `avery_mansion` / `DEFAULT_FARM_STATE` / `DEFAULT_FARM_WORK_STATE` 统一默认值，并将云端浏览器 E2E 升级为 16 分片从触发至结局的深层多步连续推进（`1,979/1,979` 沙盒试玩与 `1,976/1,976` 就地触发、15,211 步全部 0 失败）。
