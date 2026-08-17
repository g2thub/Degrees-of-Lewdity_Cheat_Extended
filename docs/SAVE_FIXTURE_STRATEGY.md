# Story Launcher 存档与状态夹具策略

本项目把“离线状态夹具”和“可导入的真实 SugarCube 存档”分开管理。两者用途不同，不能互相冒充。

## 当前宿主的存档边界

当前锁定宿主是 DoL `0.5.10.12`，HTML SHA-256 为
`d6b1e6ac8ba29ea48154e5716121a05f73418039b407a82afa80fdebd3018c4a`。

宿主源码表明：

- SugarCube `Save.serialize()` / slot 导出返回 LZString Base64 文本，解压后是 JSON save object。
- save object 至少涉及 `id`、`state` 和 `version`；slot 保存通常还带 `metadata`。
- `state` 使用 SugarCube history/delta 结构，而不是单独的 `$variables` 对象。
- DoL 可以对单历史节点存档启用 `JsonCompressor` 字典压缩，并以 `metadata.jsoncompressed` 和 state dictionary 标识。
- DoL 加载逻辑读取 `save.state.delta[0].variables.saveVersions`，并执行版本兼容、Ironman、迁移和宿主初始化检查。

因此，离线拼出一个看起来像 `{id, state, version}` 的对象并压缩，不能证明它是有效 DoL 存档。它可能缺少 PRNG、history、版本迁移数据、NPC/服装结构或压缩字典上下文。

## 已提交的 synthetic 夹具

目录 `fixtures/story-launcher/0.5.10.12/` 中的 JSON 是
`synthetic-planner-state`，只供条件规划器、最小修改计算和错误诊断测试使用。

它们具备以下强制属性：

- `importableSave: false`
- `browserGenerated: false`
- `browserVerified: false`
- `containsPrivateData: false`
- 不包含 SugarCube `id/state/version` save envelope
- 绑定精确宿主版本和 SHA-256
- 由固定工具按稳定排序重复生成，并在 manifest 中记录 SHA-256

当前场景：

| Fixture | 用途 |
| --- | --- |
| `synthetic-new-game-minimal` | 空集合、默认值和最小 planner 输入 |
| `synthetic-early-game-hub` | 普通非战斗、非事件、日间 hub 状态 |
| `synthetic-mid-game-neutral` | 有数值、关系和物品条件，但不声称对应具体 NPC/任务 |
| `synthetic-missing-conditions` | 时间、属性、关系、物品和服装条件全部不满足 |

`new-game`、`early-game` 和 `mid-game` 是测试意图标签，不是宿主剧情完成度证明。特别是这些 JSON 不能在游戏导入界面使用。

生成和验证：

```bash
python3 tools/story_state_fixtures.py generate
python3 tools/story_state_fixtures.py validate
python3 tools/story_state_fixtures.py check
python3 -m unittest discover -s tools -p 'test_story_state_fixtures.py' -v
```

日常 CI 应执行 `check`：它同时验证字段、安全标志、条件结果、文件集合、manifest SHA 和生成器输出是否一致。

## 必须由真实宿主生成的存档

以下夹具不能由离线生成器伪造，必须在精确宿主、maplebirch 和当次 CE 构建中通过浏览器操作生成：

- 完成角色创建后的真实新档
- 正常推进得到的早期、中期和后期存档
- 战斗、Overlay、商店衣柜、学校/工作、拘禁和怀孕状态
- NPC 未认识、已认识、任务进行中、任务完成和互斥阶段
- Ironman、压缩存档、迁移自旧版本等特殊保存路径

真实夹具生成流程：

1. 从干净浏览器配置启动锁定宿主。
2. 记录宿主 HTML、maplebirch ZIP、CE commit/ZIP 和加载顺序的 SHA-256。
3. 使用固定测试角色名和固定选项，不导入个人存档。
4. 只通过正常 UI 或明确记录的测试 bootstrap 到达目标状态。
5. 在目标 passage 调用宿主 `Save.serialize()` 或正式导出按钮。
6. 立即在同一宿主新会话中导入并加载，记录落点、控制台错误和关键状态断言。
7. 清除姓名、自由文本日记等非测试数据；若清理会改变签名或存档有效性，则重新生成，不直接编辑导出文本。
8. 将原始导出物放入受控的大文件/测试制品存储；Git 只提交不含私人信息的 manifest、SHA 和生成记录。

只有完成第 6 步的文件可以标记 `browserVerified: true`。没有浏览器回载证据时，一律保持 `false`。

## 隐私与维护规则

- 禁止提交开发者或玩家的个人存档。
- 固定测试角色不得使用真实姓名、账号、邮箱或自由文本。
- 真实存档 manifest 必须记录生成日期、fixture ID、版本指纹和负责人员，不记录本机路径。
- 游戏、框架或 CE 指纹变化后，真实夹具状态回退为待验证；不得沿用旧的 `browserVerified`。
- synthetic 夹具增加字段或条件类型时，必须同时更新生成器、校验器和单元测试。
