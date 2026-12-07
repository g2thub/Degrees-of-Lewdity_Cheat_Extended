# 贞操带专题体验等级 L2 实机冒烟核对清单

> 适用版本：官方原版 `DoL 0.5.13.8` + `MapleBirchFramework v5.6.3`（Cheat Extended 剧情事件标签页）。
> 验证边界：自 `v1.22.10` 起已覆盖全部 **70** 条独立贞操带条目的`启动配方`执行、状态回滚、双重确认与 Fail-Closed 防护；自 `v1.22.11` 起升级为 GitHub Actions Playwright Chromium 16 分片深层多步全量 E2E，在沙盒（`1,979/1,979`）与就地触发（`1,976/1,976`）双模式下累计推进 15,211 步均保持 `totalFailures=0`（`school-pool-entrance-whitney` 亦已实机验证回滚通过）；以下清单保留用于版本升级或手工回归抽检。

## 0. 通用前置与退场基准检查

- 打开游戏右上角设置面板 ->「剧情事件」标签页，筛选 `体验等级: L2` 且标签含 `贞操带`，确认共展示 **70** 条独立贞操带专题条目（42 条 `passage` + 12 条四季 `pool-pin` + 16 条非季节内联 `pool-pin`）。
- 试玩前记录当前存档的 `$worn.genitals`、`$wardrobe.genitals`、`$money`、`$timeStamp`、`$daily`、`$weekly` 与 `$C.npc` 状态。
- 在任何`沙盒试玩`期间：
  - 页面提示栏显示沙盒状态且不写入跨档成就（Feat 抑制生效）。
  - 点击「退出沙盒」回到启动前段落，核对上述变量完全还原，且同级 `$daily.*` / `$weekly.*` 标记未被清零。

## 1. 钥匙链与角色解锁路径（Gwylan / Mason）

- [ ] `dol-0.5.13.8:chastity:passage:gwylan-chastity-removal`
  - 启动形态：`named-npc` / `沙盒试玩`。
  - 实机核对：不触发初次取物委托循环，顺利衔接 Gwylan 拆解对话并正确识别 `Whitney` 来源；若切至 `gwylan-chastity-removal-2` 应识别 `temple` 与寄生虫分支。
- [ ] `dol-0.5.13.8:chastity:passage:mason-chastity-ask` -> `mason-chastity-accept` -> `mason-chastity-grab` / `escape`
  - 实机核对：`Winter` 来源贞操带与 `C.npc.Mason.chastityKeyCarried=1` 正确注入；进入 `Ask` 后钥匙感知推升至 `2`，进入 `Accept` 解锁 `Grab` 与 `Escape` 后续链接，泳装与露出/淫乱度检定无 `NaN` 或未定义报错。

## 2. 贞操寄生虫与 `notParasite` 隔离保护

- [ ] 穿戴 `chastity parasite` 并置 `penilechastityparasite = "slime"` 后，以`沙盒试玩`启动 `dol-0.5.13.8:chastity:passage:brothel-show-virginity-chastity`。
  - 实机核对：`贞操带优先覆盖`自动跳过寄生虫，临时换装为标准贞操带，且 `Briar` 与后续检查医生 `Harper` 的文本、代词正常渲染。
  - 退出沙盒后，原有 `chastity parasite` 与 `$penilechastityparasite` 原样恢复。

## 3. 神殿誓言、肛门护盾与赎罪金校验

- [ ] `dol-0.5.13.8:chastity:passage:temple-male-chastity-fitting`、`temple-chastity-fitting`
  - 实机核对：场景位于神殿（`$location === "temple"`），男性角色选型（笼/带）与初次加锁分支无异常。
- [ ] `dol-0.5.13.8:chastity:passage:temple-chastity-shield` 与 `temple-chastity-shield-removal`
  - 实机核对：分别对应 `anal_shield=0` 加装与 `anal_shield=1` 拆卸，无寄生虫空指针异常。
- [ ] `dol-0.5.13.8:chastity:passage:temple-forgiveness-chastity-check`
  - 实机核对：预置 £10,000（`money=1000000`）且 `$grace=-10`，赎罪扣款出口链接可完整点通；退出沙盒后金钱恢复原值。

## 4. 黄金贞操带完整闭环（湖底 -> 商店/博物馆 -> Gwylan 王水 1–5）

- [ ] `dol-0.5.13.8:chastity:pool:lake-ruin-gold-chastity-belt`（`池内点播`）
  - 实机核对：水下废墟开箱撬锁成功并精准定位黄金带事件；即使触发前身上已穿戴普通贞操带，`启动配方`也已安全清空生殖器槽位。
- [ ] `dol-0.5.13.8:chastity:passage:lake-gold-chastity-belt` 与 `sextoys-inventory-gold-chastity-belt`
  - 实机核对：默认 `沙盒试玩`；情趣商店试戴后点击离开可沿 `sextoyInvReturnLink` 返回 `Adult Shop`，不致死锁。
- [ ] `dol-0.5.13.8:chastity:passage:museum-golden-chastity-belt`
  - 实机核对：`Winter` 与博物馆提示清理正常运行，`Underwater Temple` 来源拍照剧情正常推进。
- [ ] `dol-0.5.13.8:chastity:passage:gwylan-chastity-removal-gold` 至 `gold-5`
  - 实机核对：`Gold 3`–`5` 中角色身着病号服、工作靴与防护面罩，原便服寄存于 `$store` 的 `gwylanChastity` 标签中；`Gold 5` 溶蚀结束后自动取回寄存衣物且如有寄生虫则正常脱落。

## 5. Avery / Sydney / Whitney / 街警专题

- [ ] `dol-0.5.13.8:chastity:passage:avery-office-warming-chastity`
  - 实机核对：`endear=20` 与下午 13:00 办公选单可继续推进工作分支。
- [ ] `dol-0.5.13.8:chastity:passage:sydney-chastity-remove-intro` 与 `pool:confession-sydney-romance`
  - 实机核对：后者在周日 13:00 且 `daily.massAttended=1` 下避开弥撒覆盖，成功点播忏悔室浪漫支线；默认均为`沙盒试玩`。
- [ ] `dol-0.5.13.8:chastity:passage:whitney-chastity-beg` ~ `replace`、`street-police-*-chastity`
  - 实机核对：公园日间请求、R2 舒缓战斗与替换链路通畅；街警支线通过 `bus="domus"` 顺利退回城镇道路。

## 6. 12 项四季天气氛围`池内点播`

- [ ] 依次在`沙盒试玩`中抽测至少冬雪（`winter-anywhere-2`、`snow-anyalley-3`）、雨天无伞（`rain-anyalley-2`）、秋叶（`autumn-anywhere-3`）与夏街（`summer-residentialstreet-1`）。
  - 实机核对：命中指定 `eventAmbient` 池内条目并输出贞操带保护反馈；`rain-anyalley-2` 确保持械槽位为空（不触发雨伞格挡），且不会落入无关日常天气文本。

## 7. 学校更衣室、禁闭室、胶水与 Fail-Closed 保护

- [ ] `dol-0.5.13.8:chastity:pool:school-changing-boys-*`、`girls-bump`、`girls-whitney-comment`
  - 实机核对：15 槽位 `previousClothes` 在 `School Boy/Girl Changing Room` 中无报错，`_justChangedClothes` 正常触发评价，退出沙盒后 `$previousClothes` 恢复原状。
- [ ] `dol-0.5.13.8:chastity:pool:english-glue`
  - 实机核对：下装耐久由 `20` 扣减 `30` 破损并显露贞操带，Doren 与 Kylar 角色状态正常。
- [ ] `dol-0.5.13.8:chastity:pool:school-pool-entrance-whitney`（原版已注释）
  - 实机核对：`池内点播`必须遵循 **Fail-Closed** 原则中止执行、提示目标池条目缺失并完整回滚已穿戴的测试用贞操带。

## 8. `就地触发`双重确认闸门核对

- [ ] 将 `dol-0.5.13.8:chastity:passage:whitney-chastity-beg-relief`（`R2` 且启用`贞操带优先覆盖`）切换为`就地触发`：
  - 实机核对：必须依次弹出 `R2` 风险确认框与`贞操带优先覆盖`装备变更确认框；任一步骤点「取消」均须安全中止且不改动当前存档的 `$worn.genitals`。
