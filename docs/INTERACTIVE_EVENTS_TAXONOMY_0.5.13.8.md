# Degrees of Lewdity `0.5.13.8` 全量互动事件分类目录（按交互形态）

> 本文档基于官方源码仓库 `Vrelnir/degrees-of-lewdity` 标签 `0.5.13.8`（commit `fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad`）全量静态解析，并结合官方 `DoL Changelog.txt`、`events.twee-config.yml`、游戏内置 `journal.twee` / `debug-menu.js` / `feats.js` 及官方 Miraheze Wiki 资料交叉核对而成。所有数量、角色、目录、事件池与入口名称均来自真实源码统计与检索。

---

## 0. 研究基准、数据总览与分类框架

### 0.1 一手来源与定量总览

| 指标项 | DoL `0.5.13.8` 实测值 | 说明 |
|---|---|---|
| 官方源码版本 | `0.5.13.8`（`"Dark History"` 系列更新） | `fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad` |
| 官方文档与配置 | [Degrees of Lewdity Wiki](https://degreesoflewdity.miraheze.org/)、`DoL Changelog.txt`、`events.twee-config.yml` | 覆盖 `0.5.11`–`0.5.13.8` 全部机制变更 |
| `.twee` 源码文件数 | **686** 个（含 `base-*`、`overworld-*`、`special-*`） | `.js` 文件共 **237** 个 |
| 剧情 Passage 总数 | **16,457** 个（唯一标题 **16,457** 个） | 较 `0.5.10.12`（15,431 个）净增 +1,026 个 |
| `[widget]` 复用块数 | **476** 个 widget passage / **5,231** 个 `<<widget>>` 定义 | 含各类随机分发器与状态触发器 |
| `<<addinlineevent>>` 内联事件池 | **161** 个事件池 / **1,822** 次调用（**1,670** 个独立事件 ID） | 与 `278` 次 `<<addevent>>` 共同构成主要随机事件池 |
| 具名角色（Named NPCs） | **32** 位（`setup.NPCNameList`），其中 **10** 位可攻略（`setup.loveInterestNpc`） | 另有 **8** 位持久化半具名角色（`setup.perName`） |
| 调试事件菜单 | **356** 个预置事件/状态入口（`setup.debugMenu.eventList`：`Main` 87 + `Events` 150 + `Character` 119） | 游戏自带场景测试基准 |
| 正式 `[ending]` 标签 Passage | **27** 个（全部属于 `Hopeless Cycle`） | 另含多条软坏结局（Soft Bad-Endings）与囚禁循环 |

### 0.2 按交互形态划分的七大总纲

在《Degrees of Lewdity》中，单一“按地点”或“按 Passage”的清单无法反映事件如何与玩家发生交互。从**交互形态（Interaction Form）× 触发机制（Trigger Mechanism）**出发，全游戏所有可触发互动事件可无遗漏地归入以下七大形态：

| 形态编号 | 交互形态 | 核心参与者 | 主要触发机制 | 典型源码位置 |
|---|---|---|---|---|
| **形态一** | **主角 × 具名 NPC 交互** | 主角 ↔ 32 位具名 NPC + 8 位持久化 NPC（含多 NPC 联动） | 地点拜访、好感/嫉妒/约会触发、礼物/恋爱吊坠、随机偶遇、尾随/绑架 | `overworld-town/special-*`、`loc-cabin`、`loc-farm`、`loc-forestshop`、`loc-bird`、`loc-wolfpack`、`loc-lake/ivory` |
| **形态二** | **主角 × 随机 NPC / 群体 / 异种生物遭遇** | 主角 ↔ 路人/帮派/校内学生/兽群/触手/史莱姆/潜伏者/Bailey 打手 | 地点移动风险检定（`<<eventsstreet>>` 等）、曝光/名声/通缉/欠租触发、尾随追逐（`stalk`） | `loc-street/`、`loc-alley/`、`loc-sea/`、`loc-forest/`、`loc-moor/`、`loc-bus/thug.twee`、`special-exhibition/`、`base-combat/stalk/` |
| **形态三** | **主角主线、支线与多阶段故事线** | 主角 ↔ 世界规则/建筑项目/组织调查/校园竞赛/区域探索 | 时间推进（房租周期、学期倒计时）、事件进度阶段（`$farm_stage`、`$pubfame` 等）、日志（`journal.twee`）追踪 | `loc-home/rent.twee`、`loc-school/`、`loc-temple/`、`loc-museum/`、`loc-town-hall/`、`loc-compound/`、`loc-island/`、`loc-mines/` |
| **形态四** | **职业、打工、经营与可重复技能活动** | 主角 ↔ 雇主/顾客/工作场所随机事件池 | 玩家主动入职/排班/摆摊/垂钓/接单，过程内嵌打工随机事件池 | `loc-cafe/`、`loc-docks/`、`loc-market/`、`loc-office/`、`loc-strip club/`、`loc-brothel/`、`loc-adultshop/`、`loc-photography/`、`loc-chalets/`、`loc-dance-studio/`、`loc-farm/`、`special-fishing/` |
| **形态五** | **主角自身生理、心理与超自然状态事件** | 主角 ↔ 自身状态（转化/妊娠/寄生/耳史莱姆/创伤噩梦/性欲/晕厥） | 状态阈值达标（`$nightmares`、`$stressmax`、`$earSlime`、`$transform`、`$pregnancy`、`$arousalmax`） | `base-system/transformations.twee`、`base-system/pregnancy/`、`base-system/sleep.twee`、`special-nightmares/`、`special-masturbation/`、`weather/passout-scenes.twee` |
| **形态六** | **时间、天气与季节节日限定事件** | 主角 ↔ 历法/天气/节日 NPC 与特殊场景 | 特定月份日期（万圣节/圣诞节/情人节）、月末**血月（Blood Moon）**、雨雪晴天及温度极端 | `flavour-text-generators/seasonal-events.twee`、`*/halloween.twee`、`*/christmas.twee`、`*/valentines.twee`、`loc-alley/park.twee`（南瓜大赛） |
| **形态七** | **囚禁循环、软坏结局与正式/特殊结局** | 主角 ↔ 监禁方/规则循环/宿命结局 | 战斗失败、昏迷/被捕、租金/规则违约、画作进入《Hopeless Cycle》 | `loc-prison/`、`loc-asylum/`、`loc-underground/`、`loc-livestock/`、`loc-mines/`、`loc-pirates/`、`loc-museum/painting-snake.twee` |

---

## 1. 形态一：主角 × 具名 NPC 交互（Protagonist × Named NPC）

源码 `game/04-Variables/variables-static.twee` 与 `npcNamed.twee` 共定义了 **32 位具名 NPC**（`setup.NPCNameList`），其中 **10 位**被列入可攻略对象池（`setup.loveInterestNpc`）；此外另有 **8 位持久化半具名 NPC**（`setup.perName`）拥有固定姓名、记忆与好感/信任标签。

### 1.1 可攻略核心角色（Love Interests，共 10 位）

`setup.loveInterestNpc = ["Robin", "Whitney", "Kylar", "Sydney", "Eden", "Avery", "Black Wolf", "Great Hawk", "Alex", "Gwylan"]`。角色在达标后可进入 `Love` 关系，支持专属礼物（`*/gifts.twee`）、恋爱吊坠（Love Locket）、假阳具/捆绑互动、节日约会及场景联动。

| 角色 | 身份 / 种族 / 年龄段 | 源码核心目录（引用 passage 数） | 核心交互形态与代表可触发事件 | `0.5.11`–`0.5.13.8` 新增/重点交互 |
|---|---|---|---|---|
| **Robin** | 孤儿（Human / Teen） | `overworld-town/special-robin/`（9 文件 / 494 passage）、`loc-home/`、`loc-park/robin.twee`、`loc-underground/robin.twee`（`<<npc>>` 共 164 处） | 房间学习（`Robin Study`）、打游戏（`Robin Play`）、摆摊帮工（柠檬水 `Robin's Lemonade` / 热可可 `Robin Chocolate`）、游乐场/电影院/公园/森林湖泊约会（`Robin Walk`）、女装线（`crossdressing.twee`）、欠租被抓救援线（码头/垃圾场/颈手枷 `robinmissing`）、礼物与亲密互动 | 扩展对战台词与交互；新增 Robin 在场时 Kylar 发现玩偶摄像头的醋意冲突触发；新对话节奏系统覆盖 |
| **Whitney** | 校霸（Human / Teen） | `overworld-town/special-whitney/`（7 文件 / 675 passage）、`loc-school/`、`loc-street/`、`special-fishing/pier/whitney.twee`（`<<npc>>` 共 185 处） | 校园储物柜/天台/教室霸凌与调情（`Bully Locker`、`whitney_roof_events`、`Whitney Rule Punishment` 强制内衣规则）、校门口拦截（`School Leave Whitney` 11 事件池）、公园抢奶昔（`Whitney Milkshake`）、街头偶遇（`Street Bully`）、去 Whitney 家拜访与帮派聚会（`Whitney Home Hang` / `whitney_home_events_gang`）、地下妓院重逢 | **`0.5.13` 重大扩写**：新增约 450 条遭遇台词与新版对话记忆系统；校园绿地泼牛奶场景；**码头钓鱼打赌与吻/恶作剧分支**（`Fishing Pier Whitney Arrive` 等 35 passage）；Love Locket 反应及对 Alex/Eden 的联动识别 |
| **Kylar** | 孤僻跟踪者（Human / Teen） | `overworld-town/special-kylar/`（8 文件 / 489 passage）、`loc-school/`、`loc-prison/kylar.twee`、`loc-home/main.twee`（`<<npc>>` 共 98 处） | 校园初遇/素描/跟踪（`Kylar Intro`、`Kylar Tease` 18 调情事件池）、街头偷窥触发（`kylarwatched` 6 事件池）、地下室强行占有（`Kylar Basement`）、深夜潜入主控卧室装摄像头/偷闻床铺（`Bedroom Kylar Camera` / `Bedroom Kylar Creep`）、绑架拘禁与斯德哥尔摩线（`Kylar Abduction` / `stockholm.twee`）、Kylar 庄园探索（`Manor Garden` 等）、监狱重逢与合作越狱（`Prison Kylar Escape`） | **`0.5.13` 新增**：主教对峙后可深挖 **Kylar 父母真相线**（图书馆→圣殿缺页→Kylar 庄园播放录像带 `Manor Tape`，解锁 `Pagan Rite` 与 `Sancta Vexatio` 成就）；卧室纸条事件（`Kylar Note`）；Love Locket 潜入翻衣柜反应；万圣节树林探索 |
| **Avery** | 商业人士（Human / Adult） | `overworld-town/special-avery/`（16 文件 / 1,557 passage，全游戏文本量最大单角色模块）（`<<npc>>` 共 151 处） | 街头偶遇搭车与周六约会（`Domus Street`→`Avery Date` / 餐厅 / 酒店）、帮忙支付 Bailey 房租、**Avery 豪宅线**（`Mansion Intro`→家务/女仆或正装礼仪/跪迎考核 `Mansion Housework`、周日豪宅晚宴与“棕狐”反抗任务 `party.twee`、豪宅地牢反转捆绑 `dungeon.twee`、夜间大逃杀追逐 `mansion chase.twee`、打牌 `cards.twee`）、**办公楼/摩天大楼与血月仪式升天线**（`office.twee`、`skyscraper.twee`） | `0.5.12`–`0.5.13` 新增战斗台词、新对话系统；更新直升机事件（`Helicopter`）；冬日酒吧约会、水疗馆（Spa）偶遇、豪宅遛狗小约会及摩天大楼分支补全；聊天容忍度提升；陷阱逃脱判定优化 |
| **Eden** | 森林猎人（Human / Adult） | `overworld-forest/loc-cabin/`（9 文件 / 323 passage）、`overworld-town/special-eden/`（2 文件 / 40 passage）（`<<npc>>` 共 104 处） | 森林晕厥/战败捕获进小屋（`Forest Hunter Intro`→`Eden Cabin`）、小屋日常同居（早中晚三餐、共浴擦背、读书拥抱、夜间狩猎 `Eden Hunting`）、外出归期倒计时与违约惩罚关笼（`Eden Caged`）、小镇偶遇/约会/公园赛跑（`Town Eden Park`）、**精神病院夜间破窗营救**（`eden_asylum_window`）、农庄围栏救援与情人节/万圣节/圣诞节专属剧情 | `0.5.13` 优化斯德哥尔摩前日程并新增晚餐场景、缩短睡前抱读耗时、同步进食侧边栏立绘 |
| **Sydney** | 虔诚/堕落信徒（Human / Teen） | `overworld-town/special-sydney/`（5 文件 / 228 passage）、`loc-temple/`、`loc-adultshop/`、`loc-school/`（`<<npc>>` 共 104 处） | 学校图书馆初遇与日常互动（借眼镜、眼药水、午睡、分享奶昔）、**圣殿纯洁 vs 堕落双路线**（`Temple Sydney`、`Sydney Temple Corrupt` 祈祷室互动）、与 Sirris 共同重开情趣店（`Dilapidated Shop`→`Adult Shop` 及后台情趣店双人事件）、约会逛街/海滩/理发（`Sydney Walk`）、英语话剧搭档、发带/书店小偷与 Love Locket 事件 | `0.5.13` 新增 **Sydney 恋爱吊坠（Love Locket）剧情** |
| **Alex** | 农庄帮工（Human / Teen） | `overworld-plains/loc-farm/`（16 文件 / 864 passage）、`overworld-town/special-alex/`（1 文件 / 35 passage）（`<<npc>>` 共 88 处） | 初遇咖啡厅/撞见 Whitney（`Street Alex Cafe`）、农庄开荒与设施建设（九块田地、瞭望塔、护栏、看门狗、温室、育儿室 `farm_stage` 1–12）、农耕/挤奶/骑行共处事件（`farm_tending_alex_events`、`farm_ride_events`）、抵御 Remy 夜间袭击（`Farm Assault`）、农舍同居（偷窥洗澡、沙发/卧室互动、发现 Remy 纹身分支 `alexRemyTattoosCheck`、Alex 育儿互动） | `0.5.11` 新增与 Alex 骑行偶遇并发现向日葵种子 |
| **Gwylan** | 森林店主（Human / Teen） | `overworld-forest/loc-forestshop/`（11 文件 / 510 passage）（`<<npc>>` 共 119 处） | 森林杂货店初遇、日常闲聊与海风/海边观景事件（`Gwylan Talk Shop` 18 项、`Gwylan Ocean Breeze Watch` 37 项）、**委托采集系统**（衣物/食材 22 项/生物体液样本 27 项/配方/鹰羽/解除贞操带/奶油互动）、**森林净化仪式**（`gwylan-ritual-beast.twee` / `gwylan-ritual-sex.twee`）、**耳史莱姆深度催眠疗法**（`gwylan-hypnosis.twee` 85 条相关 passage：平和/沉默/安眠/洞察/移除）、咖啡厅约会、上学同行闲聊（`schoolWalkChat`） | `0.5.13` 纳入 `setup.loveInterestNpc`（好感在 `partners` 阶段变为 `Love`，其余为 `Interest`）；下调解锁事件需求；移除蟑螂委托，新增渔具店（Bait Shop）作为委托来源 |
| **Black Wolf** | 狼群首领（Wolf / Adult） | `overworld-forest/loc-wolfpack/`（10 文件 / 182 passage）、`loc-forest/`（`<<npc>>` 共 35 处） | 森林狼群捕获进狼洞（`Forest Wolf Cave`）、狼群阶层挑战与护卫巡逻（`Wolf Cave Challenge`、`Wolf Patrol`）、群体狩猎（`Wolf Cave Hunt`）、狼穴日常随机事件池（`wolfcaveevent` 13+4 项）、孕期呈报与幼崽哺乳（`Pups Den`、`blackWolfPresentsPregnancyToPlayer`）、万圣节救伤狼事件 | `0.5.11` 新增 **受伤幼狼照顾事件**（`Wolf Cave Hurt Pup`） |
| **Great Hawk** | 荒原巨鹰（Hawk / Adult） | `overworld-plains/loc-bird/`（4 文件 / 374 passage）、`loc-moor/`、`special-fishing/moor/`（`<<npc>>` 共 128 处） | 荒原被捕至鹰塔（`Bird Capture`→`Bird Tower`）、**飞行教学与自由翱翔**（`Bird Fly`）、荒原合作狩猎与潜伏者捕食（`Bird Hunt` 19 事件池 + 7 观察池）、筑巢与装饰战利品收集、望远镜观测荒原（`Bird Tower Telescope Moor` 20 事件池）、晒翅日常（`Bird Tower Bask` 15 项）、鸟蛋孵化与喂养雏鸟（`bird_hunt_children_events` 7 项）、协助破开 Remy 庄园围栏 | 钓鱼系统新增荒原垂钓时的 `Fishing Moor Hawk Hunt` 触发；梦境系统包含 `Nightmare Bird` |

---

### 1.2 重要具名角色与其它具名 NPC（其余 22 位，按职能归类，全量无遗漏）

除 10 位 Love Interests 外，`setup.NPCNameList` 中其余 **22 位**具名 NPC 构成城镇治理、校园教职、灰产/地下势力与超自然遇敌的核心交互节点：

| 分组 | 角色 | 源码头衔（`title`） | 核心目录与引用频次 | 主要可触发互动事件与功能 |
|---|---|---|---|---|
| **孤儿院/反派核心** | **Bailey** | `caretaker` | `loc-home/rent.twee`、`special-avery/`、`base-system/pregnancy/`（`<<npc>>` 57） | 每周房租讨债（`Rent Intro`、`Rent Pay`、`Rent Refuse`）、没收物品赎回、孩子寄养与卖子威胁、拒绝交租后派出**打手全城追捕**（`0.5.13` Thugs 扩展）与院内直接拦截；产子打断讨租（`Pregnant Pause`）；举报狗场（`Pounded Pound`） |
| **校园教职工（6位）** | **Leighton** | `headteacher` | `loc-school/`、`special-leighton/`（`<<npc>>` 60） | 办公室处罚与留堂、违禁名声勒索拍摄（`Leighton Club Blackmail` / 付费或强迫不雅写真）、2pm 后可请其摘除手脚镣铐（`0.5.13`）、校内物品没收与搜身、教职工夜间/私人剧情（`Leighton Private`）、送入颈手枷（Debug/剧情） |
| | **Doren** | `English teacher` | `loc-school/`、`special-doren/`、`loc-park/robin.twee`（`<<npc>>` 35） | 英语课教学、英语话剧组织与排练、孤儿院屋顶/阁楼及公寓拜访（`Doren Intro`、`Doren Loft`）、协助 Robin 柠檬水/热可可摊解围、汤厨房偶遇 |
| | **River** | `maths teacher` | `loc-school/`、`loc-temple/soup-kitchen.twee`（`<<npc>>` 51） | 数学课（及 Whitney 课堂捣乱仲裁）、数学竞赛（`Maths Competition`）发起人、**周六圣殿汤厨房义工**（`Soup Kitchen`）、Mickey 调查任务对象（`pubfame: river`）、孤儿院阁楼联动 |
| | **Sirris** | `science teacher` | `loc-school/`、`loc-adultshop/`（`<<npc>>` 42） | 科学课教学与科学展（`Science Fair`）组织者、Sydney 父母身份——**情趣店重建与开业主线**（`Adult Shop Opening`）、情趣店店员打工雇主、极少数情况在 Avery 摩天大楼线中与 Doren/Robin 协同救援 |
| | **Winter** | `history teacher` | `loc-museum/`、`loc-school/`（`<<npc>>` 115） | 历史课教学（含历史颈手枷示范）、**博物馆馆长**：古董鉴定与捐赠（`MuseumAntiques`）、BDSM 文物现场演示（木马/浸水凳 `bdsm.twee`）、《Bleeding Ward》与《Hopeless Cycle》画作解锁与讲述、寻找岛屿长矛线索与“最温暖的冬天”个人往事（`Warmest Winter`） |
| | **Mason** | `swimming teacher` | `loc-school/classes/swimming*`、`loc-lake/`（`<<npc>>` 25） | 游泳课教学与泳衣检查、更衣室秘密谈话（`Mason's Secret`）与储物柜高潮事件（`Mason's Shame`）、**孤儿院花园引水造泉工程**（`$mason_pond`）、湖边潜伏与露营偶遇 |
| **城镇商户与政要（6位）** | **Sam** | `cafe owner` | `loc-cafe/`、`special-sam/`（`<<npc>>` 33） | 海风咖啡厅（Ocean Breeze）侍应打工与面包试吃、**主厨路线与翻新重开主线**（`$chef_state` 4–8：夜莺街拜访→店面翻新→盛大重开）、公园喂鸭子/鹅散步与深度谈心（`Sam Park Talk 2` 28 主题） |
| | **Briar** | `brothel owner` | `loc-brothel/`（`<<npc>>` 31） | 地下妓院入职与舞女/陪侍排班、周五特别舞台秀（`Brothel Show`：群交/猪/虫群/性机器/触手/马/颜射）、**后台性爱机器修缮任务**（深入垃圾场取粉色凝胶 `brothel_machine_repair`）、Mickey 植入 U 盘任务（`pubfame: briar`）、Avery 豪宅晚宴宾客 |
| | **Charlie** | `dance coach` | `loc-dance-studio/`（`<<npc>>` 10） | 舞蹈工作室课程（`Dancing Lesson` / `Yoga Classes`）、豪宅贵族舞会外包演出（`Dance Job`）、受 Jordan 委托调查多瑙河街神秘失踪案时的渠道引荐人 |
| | **Darryl** | `club owner` | `loc-strip club/`（`<<npc>>` 7） | 康努达图斯街脱衣舞俱乐部老板：脱衣舞排班、VIP 吧台调酒服务（`Bartending VIP`）与包厢私舞互动 |
| | **Niki** | `photographer` | `loc-photography/`、`loc-livestock/`（`<<npc>>` 19） | 摄影棚模特拍摄（`Photo Model` 露胸/内衣/全裸升级与危机）、**`0.5.11` 新增：高街扮装发传单打工**（`Photo High Start` 29 项街道事件池，含动物装热力/咆哮机制）、Remy 畜牧场拍宣传照冲突、Mickey 窃取模特照片任务（`pubfame: niki`） |
| | **Quinn** | `mayor` | `loc-town-hall/`、`special-avery/`、`loc-cafe/`（`<<npc>>` 21） | 镇长办公室公共工程立项（**修桥、修森林路、湖畔考古站、清除居民区灌木、修整校园绿地** 5 项城镇建设）、揭露镇长秘密（`Sins of the Past`）、Avery 豪宅晚宴/纸牌会重要政商宾客与咖啡厅重开剪彩 |
| **宗教、医疗与灰色人物（6位）** | **Jordan** | `pious` | `loc-temple/`、`special-sydney/`（`<<npc>>` 29） | 圣殿牧师/修道长：入门纯洁试炼（`temple_rank`）、每周贞洁检查与津贴发放、**海岛金色长矛任务**（`temple_spear_mission`）、多瑙河街邪教庄园调查委托（`jordan_ritual_dance`）、忏悔室（51 项忏悔事件池）、Avery 晚宴宾客 |
| | **Harper** | `doctor` | `loc-hospital/`、`loc-asylum/`、`loc-livestock/`（`<<npc>>` 53） | 医院周五心理预约（`harper_appointments` 催眠、体检与训犬暗示）、精神病院院长（改造/电击/药物/催眠治疗）、Remy 畜牧场每周兽医检查（反抗可灌其饮下血清 `Harper's Bane`）、寄生虫图鉴与药店配药、Avery 晚宴宾客 |
| | **Landry** | `criminal` | `loc-pub/`（`<<npc>>` 12） | 丰收街酒吧黑道情报商：销赃（`Blackmoney`）与防狼喷雾补给、**取黑匣子任务**（`$pubtask` 庄园/艾尔克街工厂）、黑客 **Mickey 引入链**（`$pub_hack_job`）、破解警方电脑消除罪行（`police_hack`）、介绍破门专家进入 Remy 庄园、揭穿并替换 Avery 许愿石阴谋（`$fake_artefact`） |
| | **Remy** | `farmer` | `overworld-plains/loc-livestock/`、`loc-estate/`、`loc-riding/`、`loc-farm/`（`<<npc>>` 67） | 荒原畜牧场农场主（牛棚/猪圈/马厩强迫劳作软坏结局）、马术学校（`Riding School`）主人、荒原庄园（`Estate`）黑市扑克牌局（Blackjack/High-Low）与破坏任务、对 Alex 农场的定时夜间侵袭（`$farm_attack_timer`）、Avery 晚宴与打牌常客 |
| | **Wren** | `smuggler` | `loc-prison/wren.twee`、`overworld-underground/loc-cave/`、`overworld-underground/special-wren/`（`<<npc>>` 18） | 走私者酒馆（`Smuggler Pub`：海滩洞穴/下水道进入）交易与打趣（11 项聊天池）、海盗船（`Zephyr`）登船剧情、**多瑙河街豪宅劫案搭档**（`Wren Heist`）、**监狱每周五放风交易商**（用鲨鱼牙换衣服/密码/绳索/锤子/逃脱通道，以及监狱合作越狱） |
| | **Morgan** | `sewer dweller` | `overworld-underground/loc-sewers/`（`<<npc>>` 20） | 旧下水道狂乱居民（下水道“家长”扮演循环 `Sewers Morgan`：投喂烤饼、母乳/惩罚、清理、探索旧水渠）、Mickey 寻回旧下水道 U 盘任务目标（`pubfame: morgan`） |
| **超自然、海上与梦魇存在（4位）** | **Ivory Wraith** | `reflection` | `overworld-forest/loc-lake/ivory/`、`loc-museum/`（`<<npc>>` 1；`C.npc` **31** 处） | 湖底废墟/水下牢狱与血月/镜面绑定实体：**全地图镜面绑架（`snatched.twee` 卧室/小屋/山洞/豪宅/海盗船）**、城镇街道/下水道/酒吧/荒原/森林伪装（`Wraith Mimic*` 拟态其他 NPC 与玩家）、《Schism》溺亡历史闪回章节（`schism.twee`）、被附身战斗（`Possessed Fight`） |
| | **Zephyr** | `pirate` | `overworld-town/loc-pirates/`、`loc-cave/pub.twee`、`loc-island/`（`<<npc>>` 25） | 海盗船船长：海上航行遭劫持登船、甲板/船舱/底舱日常劳动与惩罚（`Punish Hole` / `Figurehead`）、走私酒馆同桌饮酒、前往神秘海岛航线与回归路线 |
| | **Night Monster** | `horror` | `overworld-town/loc-street/`、`loc-monster-tower/`、`base-system/pregnancy/`（`<<npc>>` 5） | 夜晚极低几率的街道恐怖捕食者（`streetNightMonster`），可触发**怪物塔（Monster Tower）**软坏结局（需在塔中寻找隐藏窗口/飞行/应付攻击逃出）；`0.5.13` 将其关系标签从 `Love` 改为 `Interest` |

#### 1.2.1 持久化半具名角色（Persistent NPCs，`setup.perName`，共 8 位）

`game/04-Variables/variables-static.twee` 单独定义了在多个场景中保持姓名、进度与好感记忆的 8 位持久化角色（存储于 `$per_npc`）：
- **黑客**：`hacker`（**Mickey**）— 经由孤儿院与 Landry 引荐解锁，负责警局消案黑客线（`$pub_hack_job`）及完整的 **13 个名声操纵委托任务链**（`$pubfame`：`river` / `gwylan` / `temple` / `kylar` / `wren` / `hospital` / `morgan` / `niki` / `bailey` / `briar` / `office` / `remy` / `compound`）。
- **门店/职场主管**：`manager` — 见于摄影棚/度假小屋（`loc-chalets`）/办公室（`loc-office/manager.twee`）/码头/情趣店等场所管理交互。
- **监狱狱警（4 位，标签均为 `Trust`）**：`anxious_guard`（紧张狱警）、`methodical_guard`（刻板狱警）、`relaxed_guard`（散漫狱警）、`veteran_guard`（老练狱警）— 分别掌控放风、医疗室、尖塔、惩罚室与越狱线关键道具。
- **监狱狱友（2 位）**：`scarred_inmate`（伤疤囚犯，`Affection`）与 `tattooed_inmate`（纹身囚犯，`Interest`）— 掌控牢房保护、餐厅冲突、淋浴间事件与帮派线（`More than a Number` 成就需要记住五人名字）。

---

### 1.3 多具名 NPC 交叉联动事件

经源码共现扫描，共有 **169 个非调试 passage** 同时调用了 2 名以上具名 NPC（`<<npc>>`）。典型高频联动包括：
- **三角/醋意冲突**：`Kylar × Whitney`（15 处：学校食堂、万圣节屋顶/楼上）；`Kylar × Robin`（10 处：卧室摄像头/同睡触发）；`Avery × Robin`（5 处：牛津街/步行拦截）；`Alex × Whitney`（牛津街咖啡厅门口挥拳保护及 Love Locket 反应）；`Whitney × Eden`（恋爱吊坠识别）。
- **校园教职与学生合演**：`River × Whitney`（10 处：数学课捣乱、粉笔/口交/吃醋）；`Leighton × Whitney` / `Leighton × River` / `Leighton × Sirris` / `Doren × Kylar` / `Robin × Winter` / `Kylar × Sydney`（英语话剧排练与正式登台）。
- **商业与政商聚会**：`Sirris × Sydney`（8 处：破旧商店修缮与成人用品店开业）；`Avery × Bailey × Briar × Gwylan × Harper × Jordan × Quinn × Remy × Robin`（Avery 豪宅晚宴大型修罗场与暗杀/破坏任务）；`Avery × Harper × Remy`（高赌注扑克牌局 `cards.twee`）；`Bailey × Gwylan × Quinn × Sam`（咖啡厅重开庆典 `Chef Opening`）。
- **危机营救与反派合流**：`Bailey × Robin`（欠租抓捕/摩天大楼/万圣节）；`Bailey × Eden × Gwylan`（软坏结局触发与森林商店产子）；`Eden × Harper`（精神病院破窗劫走）；`Eden × Remy`（畜牧场围栏营救）；`Harper × Remy`（畜牧场兽医审查）；`Wren × Zephyr`（走私酒馆会面）；`Avery × Whitney`（地下拍卖重逢）。

---

## 2. 形态二：主角 × 随机 NPC / 群体 / 异种生物遭遇交互

该形态通过各区域 `events*.twee` 与 `<<events*>>` 调度器在玩家移动、停留、工作或满足暴露/通缉条件时随机抽取，以 `161` 个内联池（`1,822` 个子事件）与 `278` 个 `<<addevent>>` 条目为主骨架。

### 2.1 城镇街道、小巷与公共场所随机事件池

1. **城镇街道总池（`overworld-town/loc-street/widgets.twee :: eventsstreet`）**：通过 `<<addevent>>` 挂载 **111 项权重动态事件**，涵盖：
   - **普通路人/日常骚扰**：口哨（`streetCatcall`）、尾随/群体跟踪（`streetSoloStalk` / `streetGroupStalk`）、金钱/卖淫搭讪（`streetMoneyProposition` / `streetProstitutionProposition`）、摸胸/摸臀（`streetChestGroper` / `streetBottomGrope`）、强拆衣服/撕衣（`streetClothingTorn`）、大雨骚扰（`rainyDayHarass`）、纸箱躲藏（`streetCardboardBox`）、面包车绑架（`streetVan` / `streetKidnap`）、街头高跟鞋绊倒（`streetHeelTrip`）、过街/天桥/小巷抄近道（`streetCrossing` / `streetFootbridge` / `streetAlleyDetour`）、孤儿饼干（`streetOrphanCookie`）、`0.5.13` 新增星鱼街晴天街头艺人/音乐家事件（`starfishperformer` / `starfishmusician`）与**母乳过满街头好心人协助挤奶**（`streetMilking`）。
   - **14 条主干道与 3 大区小巷**：`Domus`、`Barb`、`Danube`、`Connudatus`、`Wolf`、`Cliff`、`High`、`Nightingale`、`Starfish`、`Oxford`、`Elk`、`Mer`、`Harvest`（街道专属事件见于各自 `.twee`），以及居民/商业/工业区小巷（`loc-alley/events.twee`，含翻墙、屋顶、垃圾桶、水泥搅拌机、梯子勒索等 93 个 passage）。
   - **公交车系统（`loc-bus/`）**：`Bus seat` 8 项事件池（痴汉摸索 `chikan.twee`、不良学生、孕妇让座、Wraith 伪装、被剥光赶下车等）。
2. **校园课间与公共区随机池（`overworld-town/loc-school/`）**：
   - **操场事件池（`eventsschoolcourtyard`）**：**55 个**内联事件（偷内裤、裸露/面具放飞、双性/女装名声议论、暗恋表白/助攻、偷拍勒索、霸凌泼水/抢包、警卫巡逻、流浪狗等）。
   - **走廊事件池（`eventsschoolhallways`）**：**27 个**内联事件（储物柜钥匙、撞见 Robin、数学课吃药学生、黑板涂鸦勒索、尾随干预 `Hallways Stalker Intervention` 20 反应、摸尾巴/转化特征抚摸、安全套恶作剧等）。
   - **其他校园随机池**：食堂午餐（`Canteen Lunch` 16 项）、图书馆（`School Library` 19 项）、更衣室男女池（10 + 8 + 10 + 14 项）、偷撬储物柜（`School Lockers Sneak` 11 项）、厕所隔间与窥视孔（`toilets.twee` / `toilets-gloryhole.twee`）。
3. **公共设施、商店与民宅随机池**：
   - **公园与公厕（`loc-park/`）**：遛狗/路人、深夜跑步（`Park Run` 4 项）、裸奔逃警（`Park Streak` 6 项）、公厕清理。
   - **海滩与海水（`loc-beach/` & `loc-sea/`）**：`eventsbeach` 11 项事件（大风掀裙、裸露被围观/袭击、沙滩排球/恶犬/同学/家长）；`eventsbeachphallus` **20 项**（科学课测量实验）；`beach_strip_events` 5 项；海面游泳 `eventssea` / `eventsdeepsea`（游艇派对、漂流物、缠绕、水怪、漩涡）。
   - **圣殿、医院、垃圾场、警局与偷窃点**：
     - 圣殿日常 `eventstemple` 13 项 + 忏悔室（`Temple Confess`）**51 项**；
     - 医院（救护车、病房夜袭、药房搭讪）；垃圾场 `eventstrash` 10 项；
     - 居民/豪宅拜访与潜行：`Domus House Knock`（14 项）与裸身敲门（7 项）、`Danube House Knock`（8 项）与潜行偷窃（19 项）、`Flats` 敲门/潜行/日常（32 项，`0.5.11` 新增巴布街敲门获西红柿事件）、`skul-connudatus`（街头扒窃 20 passage）与 `skul-shops`（11 家商铺深夜潜行撬收银机，37 passage）。

### 2.2 野外、荒原、湖海、地下与孤岛野兽/魔物/触手遭遇

| 区域 | 源码目录 | 核心分发器 / 池规模 | 主要异种 / 混合遭遇内容 |
|---|---|---|---|
| **森林与湖泊** | `loc-forest/`、`loc-lake/` | `eventforestoutskirts`(6+6)、`eventforest`(12)、`eventforestdeep`(10)、`eventforestsafe`(4+6)、`eventforestitem`(5)、`Lake Hang`(6)、`Lake Pots`(6) | 狼群侦察/袭击、野猪、熊、毒蛇、蜂群、食人花（吻/陷阱 `forestplant_kiss/snare`）、幻觉狐狸（`fox_grudge`）、黑狗、水中史莱姆/水草/章鱼触手、潜水摸古董罐 |
| **沼泽与荒原** | `loc-bog/`、`loc-moor/` | `eventbog`(9)、`eventbogsafe`(6)、`eventsmoorlow/mid/high`（155 个 passage） | 泥潭蜥蜴、触手缠绕、寄生虫、致幻孢子、流沙陷阱（`Moor Quicksand`）、荒原野猫、潜伏者（Lurkers）、狐狸、地缝魔物、Remy 手下巡逻队、大鹰扑袭 |
| **迷宫与触手世界** | `loc-maze/`、`loc-tentacle-world/` | `Maze` 61 passage、`tentacle_forest_events`(5) + 87 passage | 迷宫石像石化（`petrified.twee`）、史莱姆桶、触手森林/平原高潮追逐与异种交配 |
| **孤岛、海盗船与海岸** | `loc-island/`、`loc-pirates/`、`loc-coast/` | `Island Explore`(16 + 5 分类池 26 项)、`events_pirate_*`(12 项) | 巨蟒、岛民（Islander）潜行/决斗/围捕、巨型蛞蝓/虫群、触手、海盗船员强迫与底舱怪物 |
| **地下水道、海滩洞穴与新版矿井** | `loc-sewers/`、`loc-cave/`、`loc-mines/` | `eventsdrain`(6+2)、`eventssewers`、`eventscave`(3)、`Mine Explore`(8) 等 5 矿井池（41 项） | 水道鳗鱼/巨蜥/史莱姆/急流冲刷（`drain_events_deluge`）、海滩洞穴巨型鼻涕虫吞噬（`Beach Slug Vore`）、**`0.5.13` 重构矿井**（触手、史莱姆、潜伏者、未知生物、矿难塌方、水淹） |

### 2.3 状态驱动的被动随机事件（暴露、名声、尾随、通缉与 Bailey 打手）

1. **暴露狂与街头捆绑状态触发（`special-exhibition/` & `loc-street/bondage-events.twee` & `exposed.twee`）**：
   - 裸体或内衣上街、被束缚/戴颈圈/蒙眼走在 14 条主干道（`*Exposed` 17 个专用 passage + 20 个 `eventsstreet` 暴露子事件）会触发路人围观拍照、狗群追踪、摄影师强迫摆拍（`exposedBondagePhotographer`、`0.5.11` 新增绑定摄影师遇袭）、街头警车盘查或夜跑/脱光挑战（`$exhibitionismrun`）。
   - `loc-park/main.twee` 与 `special-exhibition/main.twee` 包含市场摊位暴露（`Stalls Ex`）、木箱虫群（`Crate Worms`）、公园喷泉/桥梁裸奔等 155 个 passage。
2. **尾随与追逐系统（`base-combat/stalk/`）**：
   - 通过 `<<man-stalk>>` 与 `stalk_walk_events` / `stalk_run_events` 运作：玩家移动时感知身后脚步，可选择加快脚步、躲藏、迎面反击或拐弯甩开；同时支持具名 NPC 尾随模式（`events_stalk_nnpc`：Kylar、Whitney、Eden 等）。
3. **名声（Fame）触发事件**：
   - `sex` / `prostitution` / `rape` / `bestiality` / `pregnancy` / `exhibitionism` 等高名声会在街头（`streetSexFame` 等 6 类）、码头（`dockoverhear` 11 项名声议论）、校园、酒馆等处触发狂热粉丝（`shadyFan`）、勒索、围观或强行索欢。
4. **犯罪通缉与 `0.5.13` Bailey 打手追捕系统（Town of Thugs，`loc-bus/thug.twee` & `loc-street/events.twee`）**：
   - **`0.5.13` 重大扩展**：当玩家拖欠或拒绝支付 Bailey 房租，`$rentThug.anger`（0–5 级怒火）随时间与逃脱次数不断累积：
     - **全城 12 类随机打手事件**（`thugRentIntro`、`thugTrapCar`、`thugPersistent`、`thugWander`、`thugStalk`、`thugPatrol`、`thugHound`、`thugStalkDuo`、`thugConfront`、`thugExhibition`、`thugAmbush`、`Bus Thug*` 30 个 passage）；
     - **区域陷阱（Thug Traps）**：被目击的区域会暂时变为陷阱区（最多同时 3 个），极大提高再次撞见打手概率，且打手怒火会直接推高主角诱惑值（`allure`）；
     - 仅有打败 Bailey 本人才能获得一周喘息（彻底羞辱打手可解锁成就 `Thugged It Out`）。

---

## 3. 形态三：主角主线、支线与多阶段故事线（Storylines & Quests）

### 3.1 核心生存与城镇改造主线

1. **孤儿院日常、希望/反叛值与 Bailey 房租线（`loc-home/`）**：
   - 每周结算递增的房租（含未照看子女附加费）与物品没收赎回机制（`$bailey_confiscation`）。
   - 院内阶段事件（`homeevent` case 0–5：初雪、解救被 Bailey 捆走的孤儿并获回报、抚摸走失法斗 Max、开启 **孤儿院阁楼 `Orphanage Loft`**）、院内希望值（`hope`）与反叛值（`reb`）双轨事件池（`homeeventhopehi/lo`、`homeeventrebhi/lo`），以及 Mason 修建花园泉水（`$mason_pond`）、Alex 修建温室、孤儿院密室（`Orphanage Ward`）。
2. **市政厅公共工程线（`loc-town-hall/main.twee`）**：
   - 向 Quinn 捐款推进城镇基础设施：**运河大桥**（`Bridging the Past`）、**森林安全路**（`Safe Trail`）、**湖畔考古站**（`Field Work`）、**居民区灌木清理**（`Concrete Woodland`）与**校园绿地修复**（`School Green`）。

### 3.2 校园课程、考试、检查与竞赛故事线（`loc-school/`）

- **6 门日常课程**：`English`（Doren）、`History`（Winter）、`Maths`（River）、`Science`（Sirris）、`Swimming`（Mason）、`Housekeeping`（River）。每门课均内置“普通事件 / 安全事件 / 课堂打盹”三套内联事件池（共 **17 组课堂随机池**，如 `eventsmaths` 16 项、`eventssciencesafe` 16 项）。
- **期末考试与风纪突击检查**：4 科笔试 + 游泳测试（`exam.twee`）决定学业评级与 Distinction 成就；校风检查（`inspections.twee`：男女私处/胸部突击检查，不合规将受惩罚）。
- **校园夜闯、留堂与独立支线**：`detention.twee`（12 项留堂惩罚池）、`special-night.twee`（夜闯泳池派对等）、**`Olive` 校园阅读线**（`special-olive.twee`）与 **`Scarlet`（Raul and Janet 禁书）线**（`special-scarlet.twee`）。
- **三大限时校际项目**：
  1. **科学展（Science Fair，`science-project.twee`）**：三大课题路线——本地地衣（`Local Lichen` 4 处采样）、本地蘑菇（`Local Mushrooms` 心形菇/狼菇各 5 个）、本地阳具测量（`Local Phalli` 沙滩 10 人测量）+ 可邀 Avery 出席。
  2. **数学竞赛（Maths Competition，`maths-project.twee`）**：图书馆/家中推演解题进度，可在牛津街买兴奋剂作弊；可邀 Avery 出席。
  3. **英语话剧（English Play，`english-play.twee`）**：放学后在英语教室报名选角，分别与 Kylar（操场/图书馆）、Sydney（英语教室）排练，最终于市政厅登台演出。

### 3.3 区域大型故事线与探索线

- **圣殿体系（`loc-temple/`）**：入门纯洁试炼→见习/修士/牧师晋升、每周贞洁检查与偷渡/堕落仪式；地下花园劳作与越狱（`garden.twee`）、修道院走廊探索（`cloister.twee` 52 passage）、神父/修女宿舍潜行（`quarters.twee`）、**`0.5.13` 新增抄经室（`library.twee :: Temple Scriptorium`）**——支持偷窃书信/祭坛探索与**抄经书法小游戏**（`Temple Calligraphy` 35 passage，解锁 `Nothing Copied` 成就与 `Temple Calligrapher` 特质）；海岛长矛任务（`$temple_spear_mission`）。
- **黑道与名声操控线（`loc-pub/` & `loc-compound/`）**：Landry 委托潜入庄园/工厂偷黑匣子→寻找黑客 **Mickey** 抹除警方通缉→解锁 Mickey **13 项名声增减任务**（涉及 River、Gwylan、圣殿、Kylar、Wren、医院钥匙卡、Morgan U盘、Niki、Bailey、Briar、Avery 办公楼、Remy 马场、埃尔克街大院安装摄像头）。
- **农庄建设与畜牧对抗线（`loc-farm/` & `loc-estate/`）**：与 Alex 协同开垦 9 块地、防卫围墙/哨塔/看门狗/探照灯/林地围栏/马厩鸡舍/灌溉/育儿室（共 16 种基建工程），对抗 Remy 定期进攻（`$farm_attack_timer`），并在酒吧雇佣保安（最高 S 级）。
- **博物馆古董与双画作线（`loc-museum/`）**：全地图搜集古董捐赠并听取 Winter 讲解；解锁《Bleeding Ward》故事线与大型历史时空画作线《Hopeless Cycle》（见 7.2 节）。
- **精神病院、神秘海岛、孤岛/海盗/湖底遗迹**：
  - 精神病院（`loc-asylum/`）：51 个深处探索 passage——组织秘密档案室（`Record Keeper`）、修复秘密花园（`Bramble Tamer`）、释放地下隧道生物（`Eyes in the Night`）、镜面疗法（`Mirror Madness`）；
  - 湖底水下废墟（`loc-lake/ivory/`）：水下摸宝、水底囚牢、镜面抓捕与《Schism》真相；
  - 神秘海岛（`loc-island/`）：乘海盗船或探索发现失落海岛，解锁地图区域、采集胡桃/木材/古董、建造陷阱/窗帘/王座（`Wild Monarch`）/制作岛民面具（`Face of a Guardian`）、潜入岛民城堡盗取**镀金长矛**（`Gilded Spear`）；
  - **多瑙河街邪教庄园（`loc-danube-homes/`）**：受 Jordan 委托调查地下献祭仪式并破坏石碑（`Breaking the Stone`）；
  - **走私者路线（`special-smuggler/` & `loc-cave/`）**：依据日志中不断刷新的走私时间与地点（森林/下水道/海滩/公交），拦截或潜入截胡走私货物（黄金/藏宝图）。

### 3.4 游戏原生日志（`journal.twee`）完整追踪任务核对表

`game/base-system/overlays/journal.twee`（1,902 行）是游戏官方对所有“进行中限时/长线互动事件”的一手追踪器，共涵盖五大类追踪区块：
1. **Time-Sensitive（限时任务）**：Bailey 房租与打手怒火等级、Bailey 没收品赎回期限、Eden 回小屋期限、Avery 周六/情人节/晚宴/血月摩天大楼/家务要求、Harper 周五预约、妓院周五舞台秀与陪侍外派、警局社区服务天数、Wren 劫案汇合、走私者截胡倒计时、Remy 袭击农庄倒计时、圣殿贞洁检查倒计时、学校图书馆借书/偷书归还倒计时、Gwylan 森林仪式冷却、Mickey 名声任务状态、Leighton 办公室黑料拍摄日。
2. **Reminders（长线支线提醒）**：海岛长矛任务进度、Eden 精神病院夜间营救暗号、码头排班、暴露狂挑战纸条（`$exhibitionismrun`）、Landry 黑匣子/黑客/许愿石掉包任务、Mickey 13 项细分任务进度、Robin 失踪救援位置（码头/垃圾场/颈手枷）、耳史莱姆每日指令、Sam 咖啡厅翻新与重开、Mason 孤儿院造泉、Briar 修理性爱机器、Harpy 鹰翼学飞与孵化鹰蛋、潜入 Remy 庄园破坏围栏、农庄保安与设施建设、Niki 高街酬劳领取、Jordan 多瑙河街邪教调查、Sirris/Sydney 情趣店重建进度、Gwylan 12 种细分委托、博物馆待鉴定古董与画作、Kylar 森林祭坛调查（`$kylar_altar_research`）。
3. **Fishing & School Projects**：渔具店每日限时鲜鱼订单（`baitShopRequest`）+ 5 大钓点/全鱼种图鉴；科学展、数学竞赛、英语话剧实时进度条。
4. **Collectibles（收藏与种植）**：5 处菜园（孤儿院/农庄/狼洞/Eden 木屋/精神病院）作物状态；博物馆古董+画作、`setup.foodstuff` 种子与食谱解锁进度（`0.5.13` 新增食谱图鉴）。
5. **Holidays（节日日程）**：情人节、万圣节（Whitney/Robin/Kylar/Eden/湖畔派对）与圣诞节（孤儿/Robin/Eden 礼物及圣诞晚餐）。

---

## 4. 形态四：职业、打工、经营与可重复技能活动交互

| 职业 / 活动 | 源码路径 | 触发方式 / 排班限制 | 内嵌互动事件池与特色事件 |
|---|---|---|---|
| **海风咖啡厅侍应 & 主厨** | `loc-cafe/` | 白天入店打工（`Ocean Breeze Work`） | **15 项侍应事件池**（Robin/Gwylan 探班、推车事故、暴躁游客、偷吃等）；`eventschef` 7 项主厨事件 + 学徒烹饪线 |
| **码头搬运与夜间偷窃** | `loc-docks/` | 早间 7:00 班次（需持或伪造身份证件） | `dockworkevents` **10 项工作事件** + `dockoverhear` **29 项偷听议论池**；白天发现黄金航运线索、夜间潜入窃取黄金（`Employee Benefits`） |
| **康努达图斯市场摆摊经营** | `loc-market/` | 黎明租摊位出售自产农副产品/菜肴 | 摆摊砍价、聊闲话、偷窃反击、当众暴露/自慰事件（64 passage） |
| **写字楼文秘与行政助理** | `loc-office/` | 通过中介应聘进入高楼办公区 | **多岗位模块**：文秘（`secretary.twee`）、归档防盗（`filing.twee` 31 passage）、会议室（`meeting.twee` 16 passage）、送咖啡（`coffee.twee`）、碎纸机陷阱（`shredder.twee`）、高管室与电梯/楼梯裸奔（`streak.twee`）、经理室偷窥（`manager.twee`） |
| **脱衣舞俱乐部（舞者 & 吧台）** | `loc-strip club/` | 夜晚进店应聘舞娘或 VIP 吧台调酒 | 舞台脱衣舞与包厢私舞（`dance.twee`）；`eventsbartending`（VIP 选美竞赛、灌酒脱衣、Darryl 骚扰、吧台偷听，45 passage） |
| **地下妓院（舞女 / 陪侍 / 秀场）** | `loc-brothel/` | 丰收街后门进入 | 普通陪侍/隔间窥视孔（`Brothel Gloryhole`）、**周五主题秀场**（群交、猪、虫群、性机器、触手、马、狂乱颜射）、外出陪侍预约（`brothel_escortjob`） |
| **情趣店店员（Adult Shop）** | `loc-adultshop/` | 重开后应聘（与 Sydney 或 Sirris 值班） | `adultshopclerkevents` **17 项**（VIP 顾客、补货、Whitney 偷玩具、Leighton 逛店、Sydney 后台情趣测试等） + `adultshopentryevent` 5 项 |
| **摄影棚（模特 & 高街发传单）** | `loc-photography/` | 拜访 Niki 摄影棚接模特单或传单单 | 模特拍摄升级线（`model.twee`）；**`0.5.11` 新增高街扮装发传单**（`Photo High Start`，`photo_high_events` **29 项街道事件池**，含动物装互动与中暑机制） |
| **Niki 之外的商业/体力兼职** | `loc-chalets/`、`loc-spa/`、`loc-dance-studio/` | 白天入场 | **海滨木屋度假村**（`loc-chalets/` `eventschalets` 9 项 + 79 passage：湿身、数钱、侍奉）；**水疗中心按摩师**（`loc-spa/` `spa_work` 5 项 + 65 passage：顺从/偷顾客钱包 `Idle Hands`）；**舞蹈工作室**（课程 + `Dance Job` 贵族派对潜入探索 115 passage） |
| **钓鱼系统（Fishing，`0.5.12` 新增）** | `special-fishing/`、`loc-baitshop/`、`loc-pier/` | 在**码头、海滩、海岸小径、森林湖泊、荒原** 5 大钓点垂钓 | 包含完整收竿力学小游戏（`fishing-minigame.twee`）、15 种鱼类与垃圾/衣物钓获、渔具店每日悬赏（`Bait Shop Request`）及 **76 个内联钓鱼等待事件**（渔夫搭话/掉崖提示、海鸥抢鱼、Whitney 打赌、黑熊/野猪/魔物/触手/狼袭、篝火烤鱼、荒原狐狸/徒步者） |
| **农牧业、种植、烹饪与黑灰产打工** | `loc-farm/`、`loc-domus-homes/`、`loc-danube-homes/`、`loc-flats/`、`loc-pub/`、`loc-pound/`、`loc-farmers-centre/` | 主动敲门、农田耕作、酒吧接单、狗场工作 | **3 街区敲门兼职**（Domus 14 项/Danube 8 项/Flats 7 项 + 水烟馆打工 `hookah.twee`）；**农场与农产品中心**（耕种浇水收获、挤奶、畜牧、批量销往 Farmers Centre）；**酒吧音乐献唱/偷听与黑盒任务**；**狗场洗狗/刷毛与地位竞争**（`Pound Alpha`/`Pound Runt`） |

---

## 5. 形态五：主角自身生理、心理与超自然状态事件

### 5.1 转化系统（Transformations，共 8 条路径）

`game/base-system/transformations.twee` 维护了 **动物系 5 种 + 神魔系 3 种** 共 8 套可叠加身体转化系统，每种均包含外观渐变、专属行为选项与特殊事件：
- **猫（Cat，`catTransform`）**：随猫科点数增长出现猫耳/猫尾/异瞳（`catHeterochromiaTF`）；触发舔毛、抓挠、豪宅奶油舔舐变体、追光、发情呼噜求关注（`Neko` 成就），`0.5.13` 街头恶犬事件新增猫化专属反应。
- **牛（Cow，`cowTransform`）**：乳量暴增与产奶加速，触发乳房胀痛被迫挤奶、农场/街头求挤奶（`streetMilking`）、畜牧场挤奶互动与牛角/牛耳事件。
- **狼（Wolf，`wolfTransform`）**：触发森林月夜嚎叫（`Howl at the Moon`）、狼穴顺畅融入与狩猎加成、触手平原狼嗥挣脱及街头狗类反应。
- **狐（Fox，`foxTransform`）**：触发强烈偷窃冲动与夜间潜行偷衣/藏物（`You Sly Fox`）、钓鱼偷吃、荒原狐狸互动、Gwylan 催眠特殊崩溃分支（`Gwylan Hypnosis Peace Fox Breakdown`）。
- **鹰身女妖（Harpy，`harpyTransform`）**：达 6 级后可找 Great Hawk 学会真正飞行（`Catch the Wind`），用于越过悬崖/沼泽/高塔逃生及鸟巢筑窝。
- **天使 / 堕天使 / 恶魔（Angel / Fallen Angel / Demon）**：依据纯洁与堕落动态转换：天使可释放光辉安抚与圣殿特殊弥撒（`Temple Mass Angel`）；遭遇重大纯洁破坏坠落为**堕天使**（`fallenTransform`），可进一步沉沦或受苦赎罪；**恶魔**拥有强力魅惑与掠夺选项（`Temple Mass Demon`、恶魔状态营救孤儿 `The Value of Pain`）。

### 5.2 怀孕与产子系统（Pregnancy & Parenting）

经 `0.5.12` 代码大重构后，常规与寄生虫繁殖体系（`game/base-system/pregnancy/` 共 83 passage）分为四类核心交互：
1. **常规怀孕与产检（`pregnancy.twee`、`events.twee`）**：支持人类、狼、鹰及 NPC 怀孕（可使 Robin/Whitney/Sydney 等怀孕或由主角受孕）；提供验孕棒（`pregnancyTest`）、医院 B 超（`Pregnancy ultrasound`，`0.5.13` 调整）、产前讨论及多种特殊分娩（医院、狼洞、森林商店、矿井 `Mine Birth`、与 Bailey 讨租时突然破水分娩 `Pregnant Pause`）。
2. **亲子与育儿互动（`children-events.twee`）**：包含孤儿院育儿室（喂奶/抱抱/玩耍/洗澡/玩具互动）、狼洞幼崽抚养（`Wolf Children`）、鹰巢喂养雏鸟（`bird_hunt_children_events`）、Alex 农庄育儿室夜间事件（`Farm Cottage Nighttime Nursery`）以及卖掉孩子或向孤儿院捐奶。
3. **寄生虫怀孕与培育容器（`containers.twee`、`parasite-removal.twee`）**：被触手/蠕虫/史莱姆/鳗鱼/潜伏者寄生受孕后，可在医院进行公开或私密摘除，或在家中购置容器孵化并完成 `Broodmother Zoologist` 寄生虫图鉴。

### 5.3 睡眠、噩梦、晕厥、自慰与耳史莱姆（Ear Slime）

1. **睡眠与 10 大主题噩梦（`base-system/sleep.twee` & `overworld-town/special-nightmares/`）**：
   - 当 `$nightmares > 0` 时，睡前 `<<nightmareCheck>>` 会拦截跳转至 **10 条独立噩梦剧情线**（共 97 passage）：`Nightmare Eden`、`Nightmare Wraith`、`Nightmare Bird`、`Nightmare Harper`、`Nightmare Corrupt Sydney`、`Nightmare Alex`、`Nightmare Witch`（通关《Hopeless Cycle》后触发）、`Nightmare Gwylan`、`Nightmare Office`（当日加班 ≥3h 后触发）、`Nightmare Mine`（`0.5.13` 新版矿井噩梦）。
2. **耳史莱姆（Ear Slime）寄生与指令系统（`sleep.twee`、`special-masturbation/slime-control.js`、`loc-school/classes/earslime-events.twee`、`loc-tentacle-world/`）**：
   - **睡前强制指令（`setSlimeSleepEvents`）**：每日睡前下达任务（如：*不穿内衣 `go commando`*、*全裸跑步或游泳 1–2 小时*、*全裸在学校图书馆学习 1–2 小时*、*高潮 5/10 次*、*仅穿男/女装*、*将自己或他人的精液注入体内*），玩家可选择服从（`SleepSlimeEventObey`）或抵抗（`SleepSlimeEventDefy` 承受痛楚与腐化惩罚）。
   - **失控与唤醒劫持**：清醒时可能在教室强制当众自慰/遭袭（`School Lesson Slime`）、公园裸奔时强制接管身体、荒原吃草强制进食、睡眠中被操控梦游至小巷或被迫自慰（`slimeWakeAlleyway` / `slimeWakeMasturbation`），乃至触发 **触手平原（Tentacle Plains）**。可前往 Gwylan 处进行深度催眠压制或尝试拔除。
3. **晕厥（Passout）与温度极端（`base-system/weather/passout-scenes.twee`）**：
   - 压力满值（`$stressmax`）、失温（Hypothermia）或中暑（Heatstroke）将触发 **80 个分支的晕厥场景池（`passouttemperature`）** 与各区域专属 Passout（救护车送医、路人捡尸/救援、被送入矿井（`0.5.13` 巴布街晕厥概率醒在矿井）、落入地下妓院/农场/精神病院/怪物塔）。
4. **自慰与公开高潮系统（`special-masturbation/` & `orgasm.twee`）**：
   - 支持卧室、浴室、男女厕所、校园课堂（`classroom-masturbation.twee`）、林间泉水等多环境自慰（56 passage），并带有观众围观与耳史莱姆强迫接管机制（`audience.js` / `slime-control.js`）。

---

## 6. 形态六：时间、天气与季节节日限定事件

### 6.1 年度三大节日事件链

| 节日 | 触发时间与日志标记 | 涉及 NPC / 地点 | 核心可触发事件 |
|---|---|---|---|
| **万圣节（Halloween）** | 10 月末（`$halloween is 1`），10 月 31 日达到高潮 | 公园、Domus 街、湖畔、Eden 木屋、狼穴、Kylar、Robin、Whitney、Gwylan | **公园南瓜种植与雕刻大赛**（`0.5.13` 重磅新增：`Park Pumpkin` 练习 + 10 月 30 日大赛，含 Kylar 协助、圣殿抄经室/图书馆学技巧，解锁 `Pumpkin Master`）；陪 Robin 讨糖（`Robin Trick`）、与 Whitney 恶作剧讨糖（`Whitney Trick`）、Kylar 夜间森林/幽灵之夜（`Kylar Halloween` 85 passage）、湖畔学生万圣派对（遇伤狼引出 `Wolf Halloween`）、孤儿院密室万圣入口、Eden 买糖与雕刻南瓜 |
| **圣诞节（Christmas）** | 12 月 25 日前后（`$christmas is 1`） | 商场、森林商店、孤儿院、Eden 木屋、Kylar | 为孤儿和 Robin 挑选衣服并在卧室包装礼物（`A Festive Home`）；触发首雪院内剧情；Eden 木屋圣诞外套、圣诞大餐与壁炉亲密；Kylar 圣诞拜访（`Kylar Christmas` 11 passage） |
| **情人节（Valentine's Day）** | 2 月 14 日（`$valentines is 1`） | 商场、Domus 街/Avery 豪宅、Eden 木屋、Robin/Kylar/Whitney | 购买并赠送情人节巧克力（`Be My Valentine`）；Avery 情人节特别晚宴（`special-avery/valentines.twee` 61 passage）；Eden 情人节浪漫共浴与读诗共舞（`loc-cabin/valentines.twee`）；Robin/Kylar/Whitney 礼物特殊反应 |

### 6.2 血月（Blood Moon）、天气与环境氛围事件

- **血月（`Time.isBloodMoon()`）**：每逢月末夜晚触发，全游戏 **54 个文件**存在特殊血月逻辑：
  - **超自然增强**：Ivory Wraith 镜面抓捕与拟态率飙升；《Hopeless Cycle》最终高潮在血月之夜结算；血柠檬（Blood Lemons）仅在血月林地盛开可采（`In Red Light`）；
  - **具名角色血月限定**：Avery 摩天大楼开幕仪式（`Skyscraper`）在血月夜进行；狼洞/鹰塔/圣殿/墓地/岛屿/钓鱼与海边（`bloodmoonTouristBeach` 4 项 + `bloodmoonTouristParkWidget`）均触发特殊血月事件与游客对话（`0.5.13` 新增）。
- **四季与天气氛围事件池（`flavour-text-generators/seasonal-events.twee` :: `eventAmbient`）**：
  - 单池内置 **137 个**精细划分季节（春夏秋冬）、天气（雪/雨/晴）与地点（全图/街道/小巷/公园/森林/沼泽/荒原）的环境氛围与互动微事件（含孕妇路人观察、雪天遇狼、雨天对话等）。
- **天气关联事件**：大风掀裙/吹断鱼线（`beachDayWind` / `Fishing Pier Wind`）、雨天滑倒骚扰（`rainyDayHarass`）、极寒/酷暑昏迷池（`passouttemperature` 80 分支）、森林大雪、山洞/湖面结冰等。

---

## 7. 形态七：囚禁循环、软坏结局与正式/特殊结局

### 7.1 囚禁循环与软坏结局（Soft Bad-Endings & Captivity Loops）

《Degrees of Lewdity》的核心设计哲学是“几乎没有永久 Game Over”，失败或触发禁制会把玩家投入自成闭环的**软坏结局 / 囚禁场景**中，玩家必须在循环内劳作、顺从、潜伏、攒积资源或击败看守以逃脱：

| 囚禁循环 / 软坏结局 | 源码目录 | 常见触发条件 | 循环内核心互动 | 逃脱 / 结束路径 |
|---|---|---|---|---|
| **城镇监狱（Prison）** | `overworld-town/loc-prison/`（12 文件 / 389 passage） | 犯罪度过高被捕、欠租被 Bailey 送入或医院逮捕 | 每日早餐/午餐、操场锻炼与淋浴、洗衣/医疗/尖塔/海滩撬鲨鱼牙（5 个工种）、4 名狱警信任度与 2 名囚友互动、夜间违反规则受罚（`Prison Punishment`）或发情地牢（`Rut`）、与 Wren/Kylar 互动 | 1. 服满刑期释放（`Institutionalised`）；<br>2. 挖穿牢房墙壁隧道逃亡；<br>3. 禁用电击项圈（`Breaker`）+ 配合 Kylar 或 Wren 从海滩乘船越狱（`Not Meant to be Caged`） |
| **森林精神病院（Asylum）** | `overworld-forest/loc-asylum/`（4 文件 / 203 passage） | 医院预约或街头/救护车因高意识/高创伤被 Harper 收治 | 牢房作息、社交（`Asylum Socialise` 32 事件池）、电击/药物/心理治疗（10 项治疗池）、深处档案室/花园/镜面疗法探索 | 1. 治疗表现达标（降低怀疑度）获准出院；<br>2. 破坏警报器与配电箱自行越狱；<br>3. 触发 Eden 夜间窗外破笼营救 |
| **地下拍卖妓院（Underground Brothel）** | `overworld-underground/loc-underground/`（4 文件 / 104 passage） | 拒交 Bailey 房租或被地下势力绑架 | 关押单间（含与 Robin 同囚专属分支 `robin.twee`）、被迫参加舞台演出/轮盘/猪/触手/机器秀（`events.twee` 55 passage） | 夜间在牢房挖洞或撬锁潜行穿过地下湖逃出 |
| **Remy 荒原畜牧场（Livestock）** | `overworld-plains/loc-livestock/`（7 文件 / 318 passage） | 荒原战斗战败被 Remy 抓走或进入牛/猪/马惩罚循环 | 挤奶台挤奶、草场吃草、牛棚/猪圈/马厩劳作、每周 Harper 兽医审查、Niki 拍照事件（318 passage） | 偷拿钥匙圈（`livestock.lock.keys`）、赢得马匹好感逃亡（`Equine Rescue`）、Eden 剪断围栏救援、或达成特定产奶/脱离条件（`Runaway Cattle`） |
| **`0.5.13` 重构地下矿井（Mines）** | `overworld-underground/loc-mines/`（11 文件 + `MineMaze.js` / 136 passage） | 欠租或**在巴布街晕厥**后被押入矿井奴役 | 三大奴役劳作（挖矿 `mining.twee`、推矿车 `minecarts.twee`、清理 `cleaning.twee`）、夜间交谈（`night.twee`）、坑洞惩罚（史莱姆/触手/蜘蛛 `punishment.twee`）、矿井分娩与探索挖宝 | 1. 集齐材料制造炸药发动**矿工起义炸毁矿井**（`revolt.twee`，解锁 `The Time is Now`）；<br>2. 穿越大迷宫战斗逃出（`Mine Escape` / `MineMaze.js`，解锁 `Down Below`）；<br>3. 抵达矿井最深处（`Rock Bottom`） |
| **旧下水道与 Morgan（Sewers）** | `overworld-underground/loc-sewers/`（5 文件 / 188 passage） | 排水沟滑落或昏迷被冲入旧下水道 | 与发疯的 Morgan 同居（喂食烤饼/惩罚/探索水渠/寻宝与蜥蜴史莱姆遭遇） | 修复或挣脱镣铐，沿梯子/暗道返回城镇排水系统（`Sewers Escape`） |
| **海盗船（Pirates）** | `overworld-town/loc-pirates/`（7 文件 / 242 passage） | 海上游泳被 Zephyr 海盗船捞起俘获 | 船员日常欺凌（`events_pirate_deck/cabin/bilge`）、拉绳劳作（`rope.twee`）、木桶洞刑罚（`punish.twee`）、海上掠夺战斗（`attack.twee`） | 积累信任获准下船、靠岸/接近海岛时潜逃或完成航行返港 |
| **孤岛流落（Island）** | `overworld-town/loc-island/`（4 文件 / 167 passage） | 海难或特定航线漂流至原始孤岛 | 采集资源、搭建营地与陷阱、对抗岛民与野兽，被岛民捉拿 5 次后会强制押回码头（`0.5.13` 保底机制） | 建造木筏出海返航、乘海盗船离开或被岛民遣返 |
| **Kylar 绑架 / Eden 囚笼 / Avery 地牢** | `special-kylar/abduction.twee`、`loc-cabin/punishment.twee`、`special-avery/dungeon.twee` | 对应 LI 嫉妒/Rage 爆表或违抗规则 | 地下室软禁顺从或反抗（`Kylar Abduction` 136 passage）、Eden 关入铁笼（`Eden Caged`）、Avery 地下囚禁调教 | 顺从转入斯德哥尔摩（`stockholm.twee`）、寻机偷钥匙/撬锁逃脱，或反杀将 Avery 反绑入地牢（`What Goes Around`） |
| **狼洞 / 鹰塔 / 怪物塔 / 触手平原** | `loc-wolfpack/`、`loc-bird/`、`loc-monster-tower/`、`loc-tentacle-world/` | 森林/荒原战败、夜间遭 Night Monster 捕食、异镜/耳史莱姆传送 | 融入狼群育儿、在鹰塔筑巢孵蛋、在怪物塔应付夜魔、在触手森林抵抗高潮 | 找到契机趁夜逃离、飞行离开（鹰身女妖）或穿过裂隙回归 |
| **城镇颈手枷示众（Pillory）** | `loc-police/pillory.twee` & `base-system/widgets.twee` | 累积罪行/社区服务违约被捕示众 | 白天与黑夜共 **52 项**路人/犬类/神父/警员当众羞辱与侵犯事件池（`npc_pillory_abuse`） | 示众时间结束后释放（或由人救走） |

### 7.2 正式结局与特殊剧情结局（Endings）

源码中带有明确 `[ending]` 标签的 passage 共 **27 个**，全部位于 `overworld-town/loc-museum/painting-snake.twee` 中，构成可重复游玩、拥有独立挑战词条与存档快照保护的历史画作线 **《Hopeless Cycle》（绝望循环）**：
- **核心机制**：玩家进入 14 世纪狱卒与女巫（`Glassfingers`）的画中故事，经历审讯室、地牢牢房（`painting-snake-cell.twee` 71 passage）、回廊布道与血月倒计时。
- **7 大等级共 27 个 `[ending]` Passage**：
  - **S 级结局（7 个 passage）**：`Hopeless Cycle Ending S` ~ `S 7`
  - **A 级结局（6 个 passage）**：`Hopeless Cycle Ending A` ~ `A 6`
  - **B 级结局（6 个 passage）**：`Hopeless Cycle Ending B` ~ `B 4`、`B Forest`、`B 5`
  - **C 级结局（3 个 passage）**：`Hopeless Cycle Ending C` ~ `C 3`
  - **D 级结局（2 个 passage）**：`Hopeless Cycle Ending D`、`D 2`
  - **E 级结局（2 个 passage）**：`Hopeless Cycle Ending E`、`E 2`
  - **F 级结局（1 个 passage）**：`Hopeless Cycle Ending F`
- **其它里程碑式终局状态（非 `[ending]` 标签但具终局性质）**：
  - Avery 摩天大楼血月仪式线终点（`$avery_fate = "ascended"` / `"fallen"` / `"kicked"`）；
  - 矿井彻底炸毁封停（`Mine Revolt Bomb` → `The Time is Now`）；
  - Avery/Kylar/Eden/Black Wolf/Great Hawk/Alex/Sydney 等深度绑定/伴侣归宿态。

---

## 8. 源码全覆盖审计附录 & 与当前 CE 目录（`0.5.10.12`）差异对照

### 8.1 DoL `0.5.13.8` 全目录 100% 映射表

为确保无任何可玩目录被遗漏，下表对 `game/special-*`（5 个）与 `game/overworld-*`（80 个子目录 + 2 个三级核心子目录）完成 100% 归类登记：

| 区域根目录 | 包含全部子目录（括号内为本文对应形态分类） |
|---|---|
| **`game/special-*`（5）** | `special-dance`（形态四）、`special-exhibition`（形态二/五）、`special-fishing`（含 `beach`/`coast-path`/`forest-lake`/`moor`/`pier`/`shared` 6 子目录，形态四/二）、`special-masturbation`（形态五）、`special-templates`（含垂钓模板与通用战斗/遭遇模板，形态四/二） |
| **`game/overworld-forest/`（9+1）** | `loc-asylum`（形态三/七）、`loc-bog`（形态二）、`loc-cabin`（形态一/六/七）、`loc-churchyard`（形态二/三）、`loc-forest`（形态二）、`loc-forestshop`（形态一/三/五）、`loc-lake` & `loc-lake/ivory`（形态一/二/三/七）、`loc-tentacle-world`（形态二/五/七）、`loc-wolfpack`（形态一/二/五/七） |
| **`game/overworld-plains/`（9）** | `loc-bird`（形态一/二/七）、`loc-coast`（形态二/四）、`loc-estate`（形态一/三/四）、`loc-farm`（形态一/三/四）、`loc-livestock`（形态一/七）、`loc-manors`（形态二/三）、`loc-maze`（形态二/三）、`loc-moor`（形态二/七）、`loc-riding`（形态一/四） |
| **`game/overworld-underground/`（6）** | `loc-cave`（形态一/二/三）、`loc-mines`（形态三/四/七）、`loc-sewers`（形态一/二/七）、`loc-underground`（形态一/七）、`special-smuggler`（形态三）、`special-wren`（形态一/三） |
| **`game/overworld-town/` — `loc-*` & `skul-*` / `scav-*`（44+1）** | `loc-adultshop`（一/四）、`loc-alley`（二）、`loc-arcade`（二/四）、`loc-baitshop`（四）、`loc-beach`（二）、`loc-brothel`（四）、`loc-bus`（二）、`loc-bus-station`（二/三）、`loc-cafe`（一/四）、`loc-chalets`（四）、`loc-compound`（三）、`loc-dance-studio`（三/四）、`loc-danube-homes`（二/三/四）、`loc-docks`（四）、`loc-domus-homes`（二/四）、`loc-farmers-centre`（四）、`loc-flats`（二/四）、`loc-home`（一/三/五/六）、`loc-hospital`（一/三/五）、`loc-island`（二/三/七）、`loc-landfill`（二/三）、`loc-market`（四）、`loc-monster-tower`（一/七）、`loc-museum`（一/三/七）、`loc-office`（四）、`loc-park`（二/六）、`loc-photography`（一/四）、`loc-pier`（四）、`loc-pirates`（一/七）、`loc-police`（二/三/七）、`loc-pound`（三/四）、`loc-prison`（一/七）、`loc-pub`（一/三）、`loc-school` & `loc-school/classes`（一/二/三/五）、`loc-sea`（二）、`loc-shop`（三/四/六）、`loc-spa`（四）、`loc-street`（二/六）、`loc-strip club`（一/四）、`loc-temple`（一/三/六）、`loc-town-hall`（三）、`scav-residential`（预留空壳，0 passage）、`skul-connudatus`（二/四）、`skul-shops`（二/四） |
| **`game/overworld-town/` — `special-*`（12）** | `special-alex`、`special-avery`、`special-doren`、`special-eden`、`special-internet`（图片/视频收集 widget）、`special-kylar`、`special-leighton`、`special-nightmares`（形态五）、`special-robin`、`special-sam`、`special-sydney`、`special-whitney`（其余 11 个均属形态一/六/七） |

### 8.2 与当前仓库 CE 目录（`story-events.json`，基线 `0.5.10.12`）的差异与缺口

将仓库根目录 [story-events.json](../story-events.json)（共 **453** 个事件节点、**99** 个系列）直接与 DoL `0.5.13.8` 源码 Passage 集合交叉校验，结果如下：

1. **现有 `storyStart` 与 `naturalSource` 兼容度**：
   - `453 / 453` 个 `storyStart` 与 `naturalSource` 在 `0.5.13.8` 中均存在同名 Passage（此前 [2065b57](../scripts/CE_StoryMineAdapter.js) 已将矿井三入口从 `Mines*` 修正为 `Mine*`）。
   - 但需注意：**Passage 标题存在不代表内部逻辑与旧版一致**。例如 `Mine` / `Mine Intro` / `Mine Escape` 在 `0.5.13` 中已完全重写为包含炸药起义与 `MineMaze.js` 的新系统；怀孕、Avery 摩天大楼、Whitney 台词系统等内部变量亦已变更。
2. **`0.5.11`–`0.5.13.8` 尚未收录至 `story-events.json` 的主要新增交互事件**：
   - **钓鱼全系统（`special-fishing/`）**：共 **320 个独立 passage**（5 大钓点 + 76 个等待池子事件 + Whitney 码头赌约等），当前 `story-events.json` 覆盖率为 **0**。
   - **Bailey 打手全城追捕扩展（`loc-bus/thug.twee` & `loc-street/events.twee`）**：30 个公交打手 passage + 12 项街头追捕池事件 + `Thugged It Out` 线，当前覆盖率为 **0**。
   - **万圣节南瓜大赛（`loc-alley/park.twee :: Park Pumpkin*`）**：练习、攻略、竞赛与 Kylar 互动，当前覆盖率为 **0**。
   - **圣殿抄经室与书法（`loc-temple/library.twee :: Temple Scriptorium*`）**：35 个新 passage，当前覆盖率为 **0**。
   - **Kylar 父母调查线（`special-kylar/manor.twee :: Manor Tape*`）**：图书馆→圣殿→庄园录像带，解锁 `Pagan Rite` / `Sancta Vexatio`。
   - **摄影棚高街发传单（`loc-photography/jobs.twee :: Photo High Start`）**：29 项街道传单随机池；巴布街敲门西红柿、星鱼街晴天艺人、街头主动挤奶事件等。
3. **当前 CE 目录在“交互形态”维度上的结构性缺口**：
   - 现有 453 节点高度偏重**地点/单一入口直达（`direct-entry` / `native-link`）**，对**状态驱动触发类事件**（形态五：耳史莱姆每日指令与失控、8 种身体转化专属交互、温度昏迷 80 分支、10 大主题噩梦仅收录部分）以及**多 NPC 交叉冲突条件规划**覆盖极薄，后续扩展剧情适配器时可优先按上述七大形态补齐状态规划器与触发器契约。
