# 晚安小记（`/sleep`）全流程微心理图谱与个性化小模型演进蓝图

> **文档编号**：`docs/22-micro-psychology-and-model-roadmap.md`  
> **面向读者**：上海交通大学睡眠项目小组成员（产品 / 前端 / 后端 / 算法与科研答辩）  
> **前置基线**：`docs/SLEEP_PSYCHOLOGY_LOOP_ATLAS.md`、`docs/LONG_TERM_ACCEPTANCE_PLAYBOOK.md`、`docs/ANTI_WILLPOWER_CRITIQUE.md`，以及 `web/src/lib/sleep-app/*` 现有实现  
> **文档性质**：架构设计、算法路线与开发排期蓝图（可直接按第 4 节拆 PR 开发）

---

## 1. 一句话核心结论

**当前绝对不要去微调一个“深夜劝睡聊天大模型（LLM）”；要把全部工程与科研火力集中在“全流程 7 个心理微切面精准承接 + 零打字个体干预时机小模型（在线 Contextual Bandit 演进到可解释轻量时序模型）”。**

把理由摊开讲透，只有三句大实话：

1. **睡前场景反聊天**：凌晨 00:30 同学刷手机停不下来，不是缺少“有人再跟我讲一遍熬夜伤身”，而是脑子过载、不甘心交出自由时间、或者卡在“滑屏 -> 起身洗漱”的动作切换门槛上。让用户跟大模型多聊 5 轮，等于让他多盯 10 分钟亮屏、多做 5 次语言组织，本质上是在帮他提神。
2. **数据量不支持 LLM 微调，但刚好够跑个体小模型**：校园试用初期是 20 到 50 名同学、每人 14 天到 30 天的数据。这个体量拿去 SFT 微调大模型，只能拿 GPT/DeepSeek 合成语料“自己教自己”，训出一堆好听但深夜没人点开的废话；相反，如果把问题收窄成 **“在什么时间点、推哪张零打字卡片、要不要今晚闭嘴不催”**，每晚 1 条结构化轨迹就能让在线 Bandit 立刻跑起来，攒够 300 到 700 条真实脱敏轨迹就能产出带 SHAP 归因和离线反事实评估的扎实时序小模型。
3. **答辩与落地双赢**：对同学来说，打开 `/sleep` 点 1 到 2 下就能放下手机，不羞辱、不锁屏、不打字；对课程/科创答辩来说，我们交付的是“心理学机制 -> 零打字行为特征 -> 在线策略学习 -> 真实校园队列验证”的完整闭环，而不是又一个套壳聊天框。

### 两条技术路线一眼对比

| 维度 | 路线 A：微调深夜劝睡聊天 LLM（否决） | 路线 B：7 切面微心理承接 + 零打字小模型（采纳） |
| --- | --- | --- |
| 用户交互成本 | 打字 + 读长文（1 - 5 分钟，高认知唤醒） | 点 1 下预设/胶囊/呼吸（1 - 15 秒，低唤醒） |
| 核心优化目标 | 生成“看起来温柔”的对话文本 | 提高收尾采纳率、前移入睡时刻、保住次日清爽率与 D7 留存 |
| 冷启动所需数据 | 千人级多周真实对话 + 人工偏好标注 | 0 样本可启动（群体先验 + 个体 Beta-Bernoulli 在线更新） |
| 推理延迟与成本 | 秒级流式返回 + GPU/API 持续烧钱 | 毫秒级纯 TypeScript 计算，零外部 API 费用，Vercel 直接跑 |
| 失败风险 | AI 塑料感、说教逆反、深夜负面情绪幻觉风险 | 最差情况自动退回静态顺人性规则与静默退避 |
| 科研/答辩含金量 | 易被追问“和直接写 Prompt 有什么区别” | 可给出 Bandit 遗憾曲线、SHAP 归因、HMM 状态转移、IPS/DR 反事实评估 |

### 全文必须守住的产品硬边界

任何心理干预或模型策略都不能突破以下底线（与现有代码及测试护栏一致）：

- **零红格、零断签羞耻**：开屏月历（`SplashCalendarGate.tsx`）与完整月历（`SleepCalendarView.tsx`）全面禁止刺眼红格与连胜清零。
- **固定兜底文案**：未完成睡前小动作统一提示 **`我们又积累了一次经验`**，不扣分、不打分、不贴“懒惰/自控力差”标签。
- **凌晨 05:00 睡眠切日**：跨夜胶囊按 `Asia/Shanghai` 凌晨 05:00 切日结转（`getSleepCycleDateStr(now, 5)`），避免 00:10 存下的胶囊在 00:11 凭空错位。
- **无锁死减速与留白持久化**：15 秒 4-4-7 慢呼吸必须完整无截断且随时允许无惩罚跳过；20 分钟纯玩留白倒计时持久化到服务端状态（`leisureAllowanceUntil`），刷新页面不丢。
- **诚实体感统计门槛**：个人精力对照账本必须满足 **总评分样本 `>= 6` 且早收尾组 `>= 2`、晚睡对照组 `>= 2`** 才出对比百分比，绝不用 1 到 2 天偶然数据编造伪因果。
- **严守三页单栏**：保持 `今晚`、`日历`、`待办` 三个主页面与零打字核心交互，不为了“秀模型”塞复杂仪表盘或聊天 Tab。

---

## 2. 睡前到次日全流程 7 个用户心理微切面图谱

大学生不是在“23:00 突然决定熬夜”的。一次凌晨 01:40 的晚睡，早在傍晚 20:00 的乐观预支里就埋下了伏笔，又会在次日 08:15 的困倦和第 4 天的首次赶工后决定用户是否卸载软件。

```text
傍晚乐观预支        主权争夺        念头反刍        动作瘫痪        破窗逃避          晨起真相          弃用悬崖
19:30-21:30       22:30-23:30    23:30-00:30    00:30-01:30     01:30 之后       07:30-10:00       第 3 - 7 天
     |                 |              |              |              |                 |                 |
[高估效率] -----> [白天太满] ---> [一关屏就慌] -> [刷累了但] ---> [反正毁了] -----> [身体最诚实] ---> [首次晚睡后]
定 23:00 誓言     想夺回时间      DDL/群消息     切不动动作      躲避自律软件       (晚间会遗忘)      会不会回来?
     |                 |              |              |              |                 |                 |
     v                 v              v              v              v                 v                 v
  弹性阶梯窗        20分钟纯玩      挑1件DDL       15秒4-4-7      05:00切日+         1秒体感+          首次失手
  提前排雷DDL       +明早胶囊       挂起明早       无锁死呼吸      零红格经验         拆封胶囊          主动退避
```

### 2.1 七个心理微切面总览对照表

| 编号 | 时段 / 周期 | 微切面名称 | 核心心理机制 | 用户主导状态 | 最致命反人性雷区 | 关键零打字信号 | 核心低阻力承接 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `19:30 - 21:30` | 傍晚乐观预支期 | 乐观偏差 + 规划谬误 | 自信、低估任务耗时 | 放任定死 23:00 硬目标 | `targetBedtime` 与近 7 晚中位数差值、未排期 DDL 数 | `adaptiveWindow` 弹性阶梯窗 + DDL 前置提醒 |
| 2 | `22:30 - 23:30` | 控制感剥夺与自由补偿期 | 自我决定论（自主权饥渴）+ 心理逆反 | 委屈、不甘、想喘口气 | 准点发命令式“该睡了”强推 | 22:30 后打开但点 `snooze_10m` / 领留白 / 选 `depleted_revenge` | `guilt_free_20m` 20 分钟纯玩留白 + 明早小确幸胶囊 |
| 3 | `23:30 - 00:30` | 未竟事务反刍期 | 蔡格尼克效应 + 焦虑麻痹 | 关屏就慌、靠信息流盖住脑内噪音 | 让用户“别想了快闭眼”或写长复盘 | 48h 内未完成 Canvas DDL 密度、深夜切去 `待办` 页 | 挑 1 件 DDL 挂起到明早（外部卸载，写明早第一步） |
| 4 | `00:30 - 01:30` | 刷屏解离与动作切换瘫痪期 | 习惯回路 + 启动阻力（摩擦失衡） | 眼睛已酸但手指停不下 | 给 3 步以上睡前仪式清单 | 多次反复打开/切后台、留白结束未点完成、时段超过近期中位数 | 15 秒无锁死 4-4-7 慢呼吸软着陆 + 单一步骤最小动作 |
| 5 | `01:30` 之后 | 过零点破窗与羞耻逃避期 | 破罐破摔效应（What-the-Hell） | 愧疚、自暴自弃、想躲开 App | 变红叉、断签归零、算“今晚少睡 X 小时” | 01:30-04:59 打开、跳过睡前弹窗、只点 `experience` | 零红格 + “我们又积累了一次经验” + 05:00 睡眠切日保护 |
| 6 | 次日 `07:30 - 10:00` | 晨起 10 秒体感真相窗口 | 双曲贴现反转（此时身体最诚实） | 犯困后悔或清爽庆幸，耐心极短 | 早上弹长问卷、贴昨晚“不及格”分数 | 起床后首次打开时刻、1 秒体感点选、拆胶囊延迟 | 1 秒体感三选一 + 拆封昨晚胶囊 + `>=6` 且双组 `>=2` 账本 |
| 7 | `第 3 - 7 天` | 新鲜感退潮与首次熬夜弃用悬崖 | 习惯断层 + 愧疚驱动卸载 | 觉得“我又坚持不下去了” | 连续两天晚睡后加倍轰炸推送 | 首次 `isEarlySleep=false` 后 24h 是否回访、连续忽略天数 | 首次失手温和回访 + 阻因重排 + 连续忽略主动静默退避 |

---

### 2.2 逐节深度拆解（含 4 栏落地设计）

#### 微切面 1：`19:30 - 21:30` 傍晚乐观预支期

刚从食堂或东川路吃完晚饭回到包图、实验室或宿舍，咖啡余劲还没散，离真正的困倦和崩溃还有三四个小时。人对未来的时间估算天然偏向乐观（Kahneman & Tversky 规划谬误），也往往把晚上想成“精力满格的 3 小时冲刺段”，结果给自己定出脱离近期生理节律的 23:00 硬目标。到了 22:40 发现代码还卡在报错里，第一步挫败感就已经形成。

| 落地栏位 | 具体内容 |
| --- | --- |
| **真实内心独白** | “这道信号与系统习题再做 40 分钟肯定搞定，洗完澡 22:30 上床，今晚 23:00 绝对能睡，顺便把之前欠的觉补回来。” |
| **千万别踩的反人性产品雷区** | 1. 鼓励用户在热情高涨时立“连续早睡 21 天”军令状。<br>2. 明明他过去 5 晚都在 `00:50` 入睡，界面还把 `23:00` 标成唯一合格线，直接把他推进 Lavie 睡眠禁区（习惯入睡前 2 - 3 小时促醒峰值，硬躺只会越躺越精神）。<br>3. 19:30 一口气列出未来两周 12 个 DDL 制造窒息感。 |
| **`/sleep` 里零打字即可观测的行为信号** | **已有信号**：`profile.targetBedtime` 与 `calendarDays` 近期入睡中位数差值（`gapMin`）；`ddlItems` 中 `dueAt` 落在今明 48 小时且 `scheduledToday === false` 的未完成条数；`tonightPlan.updatedAt` 是否在傍晚被修改。<br>**下一步轻量信号**：`evening_open_ts`（傍晚是否主动打开校准）；`ddl_nudge_tap`（是否点“先安排今天做”还是直接划走）。 |
| **具体低阻力承接机制** | **`[已上线]`** `computeAdaptiveSleepWindow()`（`psychology-loop.ts` L133-188）：若近 5 晚入睡中位数晚于 `targetBedtime` 超过 25 分钟，自动给出前移 `15 / 20 / 25` 分钟（单晚封顶 45 分钟）的阶梯窗 `gentleWindowTime`，而不是逼用户一步跳回 23:00。<br>**`[已上线]`** `buildDdlProactivePrompt()`（`copy-engine.ts` L141-176）：只挑最近 1 条未排期紧急 DDL 提醒“先抽出半小时开个头”，不堆长列表。<br>**`[下一步]`** 在傍晚时段把 `gapMin` 和 48h DDL 密度结合：如果今晚 `23:59` 或明早就有硬 DDL，提前在 `adaptiveWindow` 里给出“今晚高压，先保底不硬冲”的一键放宽选项（`+0min` 或 `+30min`），把晚上的挫败感提前泄压。 |

---

#### 微切面 2：`22:30 - 23:30` 控制感剥夺与自由补偿期

白天被早八、实验课、课题组周报、课程微信群和同学进度推着走，连午休刷手机都带着“我是不是该看文献了”的负罪感。到了 22:30，导师不发消息了，群里安静了，这是全天第一段真正不需要向任何人交代的时间。按自我决定论（Ryan & Deci, 2000）与心理抗拒理论（Brehm, 1966），此时任何带命令感的早睡提醒都会被大脑识别为“连我最后一点自由也要没收”，反而激起多刷 40 分钟来证明“我说了算”。

| 落地栏位 | 具体内容 |
| --- | --- |
| **真实内心独白** | “我从早上七点半连轴转到现在，全是在给课表和老师打工。如果现在闭眼，一睁眼又是早八，那今天到底哪一分钟是属于我自己的？” |
| **千万别踩的反人性产品雷区** | 1. 推送“时间到了，立刻放下手机去睡觉！”或倒计时催命红字。<br>2. 在界面上给用户贴“报复性熬夜”“自控力不足”等病态/责备标签（现有 `store.ts` L131 已明确用 `LEGACY_GUILT_COPY_RE` 清洗含“后悔/报复性”的旧文案）。<br>3. 强行锁死 B 站、小红书或抖音，逼得用户一边烦躁一边卸载或关权限。 |
| **`/sleep` 里零打字即可观测的行为信号** | **已有信号**：`tonightPlan.reasonId === "depleted_revenge"`；点击 `guilt_free_20m`（`leisureAllowanceUntil` 持久化时间戳）；点击 `snooze_10m`（`snoozedUntil`）；历史 `experienceBlocker === "revenge_play"`；当晚是否提前存下 `tonightCapsule`。<br>**下一步轻量信号**：`companion_dismiss_count`（22:30-23:30 弹窗被直接关闭次数）；`leisure_used_flag`（当晚是否已领过 20 分钟纯玩额度，避免跨页丢失统计）。 |
| **具体低阻力承接机制** | **`[已上线]`** `POST /api/sleep-app/winddown` 的 `action: "guilt_free_20m"`（`winddown/route.ts` L95-118）：一键领取 20 分钟“纯玩留白”，明确告知“这 20 分钟完全属于你自己，放心玩会儿，不算熬夜违约”，截止时间持久化在 `tonightPlan.leisureAllowanceUntil`，刷新不丢。<br>**`[已上线]`** `MORNING_CAPSULE_PRESETS`（`psychology-loop.ts` L28-57）与 `set_capsule`（`plan/route.ts` L54-95）：把“没刷够的视频配早饭看 / 东川路热早饭 / 醒来先听歌 / 安心赖床 5 分钟”存进明早胶囊——**不是没收快乐，是把快乐存到明早清醒时拆**。<br>**`[下一步]`** 由 Stage 1 Bandit 自动识别“自主权敏感型”同学：在 22:30-23:30 首屏优先把“领 20 分钟纯玩”和“存明早小确幸”置顶，弱化催促完成小动作的权重。 |

---

#### 微切面 3：`23:30 - 00:30` 未竟事务反刍期

宿舍大灯刚关，周围安静下来，人本来准备睡了，结果一息屏，大脑瞬间弹出未完成的实验代码、明天组会可能被问的问题、还没回的微信消息。蔡格尼克效应（Zeigarnik, 1927）指出，大脑对“未完结且没有明确下一步”的任务会保持后台高占用。Scullin et al. (2018) 的睡前实验也证实，花极短时间把明天的具体待办卸载到外部，比单纯回顾已完成的事更能缩短入睡潜伏期。很多同学此时疯狂刷短视频，并不是视频有多好看，而是**用高密度的外部信息流盖住脑子里的焦虑杂音**。

| 落地栏位 | 具体内容 |
| --- | --- |
| **真实内心独白** | “我一闭眼就开始想那个 bug 明天能不能跑通，越想心跳越快。算了，再刷两个搞笑视频把脑子占满，刷到实在困晕过去就不想了。” |
| **千万别踩的反人性产品雷区** | 1. 要求用户在深夜打开空白输入框写“今日情绪日记 / 500 字复盘”。<br>2. 在睡前弹窗里把所有未完成 DDL 按红色倒计时全部摊开，等于当场加压。<br>3. 说空话“放空大脑，什么都不要想”（越要求不想，反刍越剧烈）。 |
| **`/sleep` 里零打字即可观测的行为信号** | **已有信号**：`ddlItems` 中未来 48 小时内 `completed === false` 的数量与最近截止距今小时数；`tonightPlan.reasonId` 为 `"ddl_rush"` 或 `"low_mood"`；历史 `experienceBlocker` 为 `"ddl_sudden"` 或 `"dorm_or_mood"`；是否已选 `ddl_save_mark`（写明早第一步）/ `ddl_dawn_swap`（留明早再做）。<br>**下一步轻量信号**：`night_ddl_tab_visit`（23:00 后切换到 `待办` 页查看 DDL 的次数）；`ddl_parked_id`（今晚是否已一键把 1 条最挂心的 DDL 挂起到明早）。 |
| **具体低阻力承接机制** | **`[已上线]`** Canvas / 手机日历待办导入（`api/sleep-app/ddl/import`）与 `ddl_rush` 预设小动作（“保存文件，便利贴写明早第一步就合电脑”“留一半明早 7:30 做”）。<br>**`[下一步]`** 新增零打字卡片 **`park_one_ddl`（挑 1 件 DDL 挂起到明早）**：自动从 `ddlItems` 取出最近 1 - 2 条未完成项，同学只需点 1 下“交给明早 08:30 的我”，系统把该条目打上 `parkedForMorningDate` 标记并折叠出今晚视线，次日晨起卡片再温和提示，用“确认有地方兜底”关掉脑内后台进程。 |

---

#### 微切面 4：`00:30 - 01:30` 刷屏解离与动作切换瘫痪期

这是最容易被外行误解的一小时：同学其实**已经刷得很无聊、眼睛发酸、脖子发僵**，主观愉悦度早已接近零。但人还是放不下手机，因为“大拇指继续往上滑 1 厘米”的启动能量几乎是 `0`，而“关掉 App -> 插充电线 -> 下床/去卫生间洗漱 -> 关灯躺好”包含一串高摩擦动作。大脑在极度疲惫时处于解离和自动驾驶状态，不是“不想睡”，是**卡在动作切换的门缝里动不了**。

| 落地栏位 | 具体内容 |
| --- | --- |
| **真实内心独白** | “这个视频一点意思都没有，我眼睛都花了……看完这条就去关灯……算了下一条只有 15 秒……怎么又过了半小时。” |
| **千万别踩的反人性产品雷区** | 1. 给出 3 步以上精致睡前仪式（泡脚 + 拉伸 + 冥想 15 分钟 + 写感恩清单），摩擦越大越直接放弃。<br>2. 把呼吸动画做成强锁屏、倒计时卡死、或者做一半截断。<br>3. 高亮度白底弹窗配刺耳提示音，把刚积攒出来的一点睡意全吓跑。 |
| **`/sleep` 里零打字即可观测的行为信号** | **已有信号**：打开时刻落在 `00:30 - 01:30` 或已超过用户近期入睡中位数；`leisureAllowanceUntil` 刚刚到期但 `tonightPlan.completed === false`；连续触发 `snooze_10m`。<br>**下一步轻量信号**：`breathing_started` / `breathing_completed_15s` / `breathing_skipped_ms`（4-4-7 呼吸是否启动、是否走满 15 秒、在第几秒退出）；`night_reopen_count`（单晚 23:00 后打开 `/sleep` 的次数）。 |
| **具体低阻力承接机制** | **`[已上线]`** `NotificationFlowDrawer.tsx`（L18-61, L228-254）内置 **完整 15 秒无截断 4-4-7 慢呼吸**（吸 4 秒、停 4 秒、呼 7 秒），不锁屏、随时允许无惩罚退出；通过拉长 15 秒感官减速带，打断大拇指自动驾驶回路（借鉴 One Sec 实地实验的微暂停原理）。<br>**`[已上线]`** `tactile.css` 与 `night` 深色低刺激主题 + `haptics.ts` 轻触觉反馈，尽量压低深夜视觉和听觉唤醒。<br>**`[下一步]`** 在 20 分钟纯玩倒计时到期或超过 `gentleWindowTime` 后，自动将 15 秒 4-4-7 慢呼吸提升为首屏单主按钮，呼吸完成后只给一个最小动作（“扣下手机，明早见”），把切换成本压到一次点击。 |

---

#### 微切面 5：`01:30` 之后 过零点破窗与羞耻逃避期

心理学里叫“破罐破摔效应（What-the-Hell Effect）”（Polivy & Herman, 1985）：人在节食或作息管理中一旦越过心里那条线，就会把“晚睡了 1 小时”灾难化为“今晚彻底毁了”，紧接着用“干脆刷到三点”来逃避失控感。更致命的是，传统打卡软件在过了 00:00 后立刻给昨天盖红叉、清零连胜，于是用户在 01:30 后**根本不敢打开 App**——躲避羞耻，是睡眠软件流失的头号真凶。

| 落地栏位 | 具体内容 |
| --- | --- |
| **真实内心独白** | “都一点四十了，肯定睡不够 6 小时了，今晚已经废了。别打开那个打卡软件了，看了满屏红叉和断签更心烦，干脆把这集番看完。” |
| **千万别踩的反人性产品雷区** | 1. 过了 00:00 立刻判定“昨日失败”，在开屏弹出红色叉号或“连胜已归零”。<br>2. 凌晨弹出精确算账：“你现在睡只能睡 5 小时 12 分，明天效率将下降 38%”（睡眠焦虑直接导致更睡不着）。<br>3. 凌晨 02:00 还在继续连环发推送催睡。 |
| **`/sleep` 里零打字即可观测的行为信号** | **已有信号**：`Asia/Shanghai` 时刻落在 `01:30 - 04:59`；调用 `winddown` 接口提交 `action: "experience"` 及可选的 1 键 `experienceBlocker`（`ddl_sudden` / `phone_hook` / `dorm_or_mood` / `revenge_play`）。<br>**下一步轻量信号**：`late_night_silent_visit`（01:30 后打开但未点任何按钮即关闭）；次日穿戴设备补录 `bedtime >= 01:30` 且当晚无 App 交互（典型的“羞耻回避”指纹）。 |
| **具体低阻力承接机制** | **`[已上线]`** 开屏日历（`SplashCalendarGate.tsx`）与月历（`SleepCalendarView.tsx`）**全面零红格**：未早睡/未完成日用柔和暖米/深褐底色展示“记 / 经验”，不刺眼。<br>**`[已上线]`** 未完成睡前小动作固定兜底文案 **`我们又积累了一次经验`**（`copy-engine.ts` L59-61, L95-101; `winddown/route.ts` L199），可选 1 键记录阻因并自动把对应动作排到明早最前（`prioritizeReasonForBlocker`）。<br>**`[已上线]`** 跨夜胶囊采用 **凌晨 05:00 睡眠切日**（`getSleepCycleDateStr(effectiveNow, 5)`，`psychology-loop.ts` L18-26; `store.ts` L213-242），凌晨 01:40 存的胶囊不会提前错位消失。<br>**`[下一步 - 重要工程对齐]`** 当前 `store.ts` L212 的 `tonightPlan.date` 和 `winddown/route.ts` L68 的 `todayStr` 仍使用 `00:00` 自然日 `getShanghaiDateStr(now)`。01:40 点“完成了”或“记经验”会记到新一天日历格里，建议下一步统一对齐到 `getSleepCycleDateStr(now, 5)`，让过零点后的收尾动作稳稳落回“今晚这一晚”。同时在 `01:30 - 04:59` 强制关闭一切外部推送，只留“立刻放过自己，现在睡也能多回血”的极简单行界面。 |

---

#### 微切面 6：次日 `07:30 - 10:00` 晨起 10 秒体感真相窗口

闹钟响后去洗漱、买咖啡、走去东中院/上院的这 10 秒，是全天**身体最诚实、双曲贴现暂时反转**的黄金窗口。昨晚熬到 01:40 的脑袋发沉，或者昨晚 23:20 顺利收尾后的神清气爽，此刻都是零延迟的真实体感。可惜如果不在这个瞬间花 1 秒钟锚定下来，到了晚上 23:00，大脑就会因为当下偏误把它忘得一干二净，重新相信“熬一点也没事”。

| 落地栏位 | 具体内容 |
| --- | --- |
| **真实内心独白** | （晚睡后）“头好重，昨晚那两小时刷了啥完全不记得，早知道 12 点就睡了……”<br>（早收尾后）“今天居然没按三次贪睡闹钟，买完早饭脑子还挺清楚。” |
| **千万别踩的反人性产品雷区** | 1. 早上弹出 5 题以上睡眠质量量表（PSQI 搬到手机首屏），急着赶早八的同学第 2 天就不再点开。<br>2. 只有 1 晚早睡、1 晚晚睡，就大字宣布“早睡让你清爽率提升 100%！”——大学生一眼看穿统计学胡扯，信任直接归零。<br>3. 昨晚晚睡但完成了收尾动作，早上却只看入睡时间给差评，抹杀用户的努力。 |
| **`/sleep` 里零打字即可观测的行为信号** | **已有信号**：`record_morning_feel` 提交的 `morningEnergy`（`"fresh" | "okay" | "groggy"`）；`unseal_capsule` 的 `unsealedAt` 与起床时刻差值；手环/手表/快捷指令回传的 `bedtime`、`wakeTime`、`sleepQuality`（`api/sleep-app/wearables/ingest`）。<br>**下一步轻量信号**：`morning_feel_latency_min`（相对 `wakeTimeTarget` 多久后完成 1 秒打分）；`proof_card_viewed`（解锁个人精力账本后是否停留查看）。 |
| **具体低阻力承接机制** | **`[已上线]`** `buildMorningWakeMessage()`（`copy-engine.ts` L69-102）三层解耦反馈：睡得好夸睡眠（`praise_sleep`），睡得偏晚但做了收尾动作单独夸努力（`praise_effort`），都没做到走温和经验（`experience`）。<br>**`[已上线]`** `unseal_capsule`（`plan/route.ts` L97-142）拆封昨晚跨夜结转的小确幸胶囊，兑现“快乐留到明早”的心理契约。<br>**`[已上线]`** `record_morning_feel`（`plan/route.ts` L144-180）1 秒三选一（精神清爽 / 还算平稳 / 有点发沉）+ `computePersonalBodyFeelProof()`（`psychology-loop.ts` L194-258）**诚实体感对照账本**：严格要求 `totalRatedDays >= 6 && goodHabitDays.length >= 2 && baselineDays.length >= 2`，样本不够时老实展示进度 `已记下 X/6 晚`，即使清爽率未拉开也如实提示“也受总睡眠时长影响”。<br>**`[下一步]`** 把本人已解锁的真实清爽率（仅在 `hasEnoughData === true` 时）作为一行轻提示带回晚上 22:30 的卡片底部，用“你自己点出来的数据”对抗晚间时间贴现，取代系统说教。 |

---

#### 微切面 7：`第 3 - 7 天` 新鲜感退潮与首次熬夜弃用悬崖

头两天同学往往靠“帮朋友内测/好奇尝鲜”顺手点开。真正的生死线出现在 **第 3 到 第 7 天第一次遇上硬 DDL、通宵赶 lab、聚餐或宿舍聊嗨** 之后。绝大多数早睡 App 的真实留存都在这一晚断崖式腰斩：同学晚睡了一晚，第二天不好意思打开，App 第三天还发“你已经 2 天没打卡了！”，用户顺手长按卸载或屏蔽通知。

| 落地栏位 | 具体内容 |
| --- | --- |
| **真实内心独白** | “头两天挺好用的，但这周两个实验叠在一起，我已经连续熬了两晚，感觉自己根本不是能早睡的人。算了，先放着不管了，过阵子再说（然后永远不再打开）。” |
| **千万别踩的反人性产品雷区** | 1. 失联 2 天后加大推送频率，用“好久不见，你的早睡计划落后了！”催债。<br>2. 回流开屏弹出“你漏记了 3 天，请补全记录”。<br>3. 在还没攒够个人数据时，反复推同一套已经连续失败 3 晚的睡前动作。 |
| **`/sleep` 里零打字即可观测的行为信号** | **已有信号**：`calendarDays` 中首次出现 `isEarlySleep === false && actionCompleted === false` 的日期；连续晚睡天数 `lateStreak`；连续未完成动作天数；最后一条记录距今天的缺口天数 `daysSinceLastRecord`；`experienceBlocker` 分布。<br>**下一步轻量信号**：`consecutive_ignored_days`（推送发出或日历翻日后连续无任何交互天数）；`returned_after_gap`（缺席 `>= 2` 天后重新打开的回流事件）；`push_opt_out_flag`（用户清空 Bark/ntfy 或关浏览器通知）。 |
| **具体低阻力承接机制** | **`[已上线]`** `prioritizeReasonForBlocker()`（`winddown/route.ts` L36-44）与 `morningPlanPrompt.adaptedFromBlockerLabel`（`copy-engine.ts` L224-239）：记录上次卡点后，次日自动把更顺手的应对动作排到第一位。<br>**`[已上线]`** `computeAdaptiveSleepWindow()` 在连熬两晚后自动随中位数抬高 `gentleWindowTime`，不会让目标越差越远。<br>**`[下一步]`** 加入 **“首次熬夜安全垫 + 静默退避策略”**：<br>- 当 `daysSinceLastRecord >= 2` 回流时，不追问、不让补录，开屏一句平静的“欢迎回来，今晚从这一步重新记就好”。<br>- 当 `consecutive_ignored_days >= 2` 或 48h 内存在高密硬 DDL 时，Stage 1 策略自动切入 **静默退避**（暂停外部 Bark/ntfy 催睡推送，仅保留站内柔和入口），等高压过去或用户主动回来再恢复——**宁可少推 2 晚，也不换来 1 次永久关通知**。 |

---

## 3. 是否需要「训模型」：三阶段务实技术路线

项目讨论里最容易走的两个极端：
- **极端 A（过度大模型化）**：一上来就想拿 LoRA 微调 7B/8B 睡眠伴侣 LLM，甚至想做多模态语音陪聊。
- **极端 B（完全放弃建模）**：觉得规则写死就够了，导致不同作息/不同卡点的同学永远看到同一张静态卡片，答辩时也拿不出个体化学习与数据实证。

正确的中间路线是：**深夜交互极简到“零打字”，把智能藏在“时机、目标窗、卡片路由、静默退避”四个后台决策里。**

### 3.1 为什么不建议微调“深夜劝睡聊天 LLM”

1. **认知唤醒度悖论（Cognitive Arousal Paradox）**  
   入睡需要副交感神经占优、前额叶执行控制下线、感官输入变单调。和 LLM 聊天恰恰在做相反的事：用户需要思考怎么描述烦恼、打字输入、等待生成、阅读几十到几百字回复、判断要不要反驳。临床失眠认知行为治疗（CBT-I）反复强调睡前降低认知努力与屏幕交互深度；一个“特别会聊天”的深夜 AI，KPI 天然和“让用户 15 秒内息屏睡觉”对着干。
2. **心理抗拒与 AI 塑料感**  
   第 1 晚看到“我理解你白天赶实验真的很辛苦，要不要先闭上眼睛休息一下呢？”可能觉得还挺暖；第 3 晚凌晨 00:30 再看到同款三段式共情（先复述情绪 + 再给温和道理 + 再用问句收尾），交大同学秒懂这是大模型模板。**在自主权最敏感的 00:30，包装得再温柔的说教，体感上依然是被管理、被哄骗。**
3. **真实纵向数据门槛与工程/安全成本**  
   - **数据门槛**：微调出一个真正懂高校作息、且能把对话转化成“实际入睡提前”的 LLM，需要的是 **千人级 x 多周的真实对话 + 次日客观睡眠结局（配对 reward）**，而不是几千条 GPT 生成的“模拟劝睡问答”。没有真实睡眠结局回传的 SFT，只能让模型更擅长“说漂亮废话”。
   - **安全与伦理边界**：深夜开放式聊天极易撞上挂科焦虑、情感崩溃甚至极端情绪倾诉。课程/校园试点项目没有 7x24 心理危机人工兜底团队，开放深夜自由对话会引入远超产品定位的安全风险。
   - **运维成本**：当前 `/sleep` 跑在 Next.js + Vercel 轻量架构上，如果把主链路绑死在 GPU 推理或高并发 LLM API 上，延迟、Token 费用和限流都会拖垮内测体验。

---

### 3.2 真正值得建与训的模型：零打字「心理卡点识别与干预时机个性化小模型」

我们把每晚的个体干预问题形式化为一个标准、干净、可评估的 **上下文赌博机 / 序贯决策问题（Contextual Bandit -> Lightweight Sequential Model）**：

- 在每个睡眠周期 `t`（按 `Asia/Shanghai` 05:00 切日），用户进入 `/sleep` 或触发定时推送评估时，系统零打字组装上下文特征向量 `x_t`；
- 策略 `pi(a_t | x_t)` 输出 3 个低侵入决策 `a_t = (delta_w, card_arm, silence_mode)`，并记录选择概率 `p_t = pi(a_t | x_t)`（**Propensity Score，给 Stage 2 离线反事实评估留证据**）；
- 当晚交互结束及次日 1 秒体感/手环回传后，计算延迟复合奖励 `r_t`，更新个体偏好参数。

#### A. 输入特征向量 `x_t`（100% 零打字行为与校园客观信号）

| 特征分组 | 特征名（建议） | 类型 / 单位 | 计算口径 | 现有数据来源 / 待补埋点 | 缺失值兜底 |
| --- | --- | --- | --- | --- | --- |
| **1. 打开时刻与节律位置** | `open_night_min` | float（分钟） | `toNightMinutes(HH:mm)`，18:00 为 1080，次日 01:30 为 1530 | `psychology-loop.ts` `toNightMinutes` | 推送评估用 `windDownTime` |
| | `delta_to_winddown_min` | float（分钟） | `open_night_min - winddown_night_min` | `profile.windDownTime` | `0` |
| | `delta_to_median_bed_min` | float（分钟） | `open_night_min - median_bed_7d_min` | `calendarDays` 近 7 晚 | `open_night_min - target_min` |
| | `is_weekend_night` | 0/1 | 周五晚或周六晚（`Asia/Shanghai` 睡眠周期日） | `getSleepCycleDateStr` | `0` |
| **2. 近期真实入睡基线与波动** | `median_bed_7d_min` | float（分钟） | 近 7 个有记录夜的入睡连续夜分钟中位数（兼容近 5 晚） | `calendarDays[].bedtime` | `toNightMinutes(targetBedtime)` |
| | `iqr_bed_7d_min` | float（分钟） | 近 7 晚入睡时刻四分位距（比标准差更抗单晚通宵离群点） | `calendarDays[].bedtime` | `30`（群体默认波动） |
| | `gap_median_to_target_min` | float（分钟） | `median_bed_7d_min - target_bed_min` | `profile.targetBedtime` | `0` |
| | `late_streak_days` | int（0 - 14） | 连续 `isEarlySleep === false` 的晚数 | `calendarDays` | `0` |
| **3. 校园客观压力（Canvas DDL 与早八）** | `ddl_due_12h_cnt` | int | 未来 12 小时内未完成 DDL 数（今晚硬仗） | `ddlItems` | `0` |
| | `ddl_due_48h_cnt` | int | 未来 48 小时内未完成 DDL 数 | `ddlItems` | `0` |
| | `ddl_urgency_score` | float（0 - 5） | `sum(1 / max(1, hours_left / 12))` 截断到 5.0 | `ddlItems`（Canvas/日历/手动） | `0` |
| | `ddl_unscheduled_48h_cnt` | int | 48h 内 `scheduledToday === false` 的未完成条数 | `ddlItems` | `0` |
| | `has_early_class_tomorrow` | 0/1 | `wakeTimeTarget <= 07:30` 或导入课表存在次日 `08:00` 事件 | `profile.wakeTimeTarget`（待接课表标签） | `0` |
| **4. 今晚已发生微交互** | `used_leisure_20m_tonight` | 0/1 | 今晚是否领过 20 分钟纯玩留白 | `tonightPlan.leisureAllowanceUntil`（需补当晚历史布尔位） | `0` |
| | `leisure_expired_ago_min` | float（分钟） | 距 20 分钟纯玩到期过了多久（未到期为负值） | `tonightPlan.leisureAllowanceUntil` | `999` |
| | `snooze_count_tonight` | int | 今晚点 `snooze_10m` 次数 | 待补轻量计数器 | `0` |
| | `capsule_saved_tonight` | 0/1 | 今晚是否已存下明早小确幸胶囊 | `state.tonightCapsule` | `0` |
| | `last_reason_id` | 4 类 one-hot | `ddl_rush / busy_phone / low_mood / depleted_revenge` | `tonightPlan.reasonId` | 均匀/默认预设 |
| **5. 历史动作与次日 1 秒体感关联** | `last_blocker_id` | 4 类 one-hot + none | 最近 5 晚最近一次 `experienceBlocker` | `calendarDays[].experienceBlocker` | `none` |
| | `personal_fresh_lift` | float（-1 到 1） | `goodHabitFreshPct - baselineFreshPct`（归一化） | `computePersonalBodyFeelProof`（仅 `hasEnoughData=true` 生效） | `0` + 掩码位 `has_proof=0` |
| | `action_accept_rate_14d` | float（0 - 1） | 近 14 晚收尾动作完成率（带 Beta 平滑） | `calendarDays[].actionCompleted` | `0.5` |
| | `morning_feel_rate_7d` | float（0 - 1） | 近 7 晚晨起 1 秒体感填报率 | `calendarDays[].morningEnergy` | `0.5` |
| **6. 抵触、疲劳与留存阶段** | `consecutive_ignored_days` | int | 连续未打开或推送后零响应天数 | 待补轻量时间戳字段 | `0` |
| | `days_since_last_open` | int | 距上次有效交互天数（识别回流） | 待补 `lastActiveCycleDate` | `0` |
| | `cohort_day_bucket` | 3 类 | `d1_d2`（尝鲜）/ `d3_d7`（悬崖）/ `d8_plus`（稳态） | 注册/首次记录日期 | `d1_d2` |

> **隐私最小化原则**：整张特征表里**没有任何聊天文本、任何第三方 App 使用明细、任何定位信息、任何作业正文**。DDL 只用截止时间差与完成状态，导出做 Stage 2 科研分析时连 `title` 都剥离，彻底规避隐私顾虑。

#### B. 三个高杠杆决策输出 `a_t`

1. **今晚目标睡眠窗平移量 `delta_w`（护住睡眠禁区 + 尊重高压 DDL）**
   - `shift_earlier_15`（`-15min`，缺口大时封顶 `-25min`）：近 3 晚稳定且今晚无 12h 内硬 DDL，顺势往前挪一小步。
   - `hold_baseline`（`+0min` 休整）：刚经历 1 晚晚睡、波动率高（`iqr_bed_7d_min > 60`）或处于失联回流第 1 晚，先稳住不加码。
   - `relax_ddl_night`（`+30min` / `+45min` 或暂挂目标）：检测到 `ddl_due_12h_cnt >= 1` 且未完成、或用户刚点 `ddl_sudden`，**主动替用户放宽今晚窗口**，避免“明明在赶实验还被系统判定失败”。
2. **首屏最优低阻力卡片路由 `card_arm`（决定今晚第一眼看到什么）**
   - `guilt_free_20m`：**20 分钟纯玩留白卡**（主攻微切面 2 自主权饥渴）
   - `park_one_ddl`：**挑 1 件 DDL 挂起到明早卡**（主攻微切面 3 蔡格尼克反刍）
   - `breath_447`：**15 秒 4-4-7 慢呼吸软着陆卡**（主攻微切面 4 刷屏解离与动作瘫痪）
   - `morning_capsule`：**明早小确幸胶囊卡**（把深夜快乐合法转移到明早拆封）
   - *说明*：路由只是决定**首屏主推顺序**，其余低阻力入口始终保留在折叠/次级位置，用户永远保有自主选择权。
3. **静默退避决策 `silence_mode`（保住长期信任与留存）**
   - `deliver_normal`：按用户设定的 Bark / ntfy / 浏览器通道发 1 条温和陪伴提醒。
   - `in_app_only`：不发外部弹窗，仅用户主动打开 `/sleep` 时在首屏温柔承接。
   - `silent_backoff`：连续忽略 `>= 2` 天、当晚已过 `01:30`、或处于极限 DDL 赶工夜时，**主动闭嘴不催**，次日早间也只发极简低负担问候或等用户回流，保住通知权限不被一键永久关闭。

#### C. 延迟复合奖励 `r_t`（避免“点得欢但睡更晚”）

如果只拿“用户有没有点卡片”当奖励，Bandit 很快会学会天天只推“20 分钟纯玩留白”，因为点起来最爽，但入睡时间未必改善。因此奖励必须把**即时接受度、当晚睡眠结局、次日体感、留存信号**拼在一起：

```text
r_t = 0.25 * r_accept       (当晚采纳该卡片或完成收尾动作 = 1, 否则 0)
    + 0.35 * r_sleep_shift  (落入弹性窗或较近7晚中位数提前>=10min = 1; 持平 = 0.4; 明显推迟 = 0)
    + 0.25 * r_morning_feel (次日1秒体感: fresh = 1.0, okay = 0.5, groggy = 0.0; 未填时权重重分配)
    + 0.15 * r_retention    (次日或48h内正常回访且未关推送 = 1; 连续忽略/退订 = 0)
```

- 当晚先用 `r_accept` 做**轻量暂存**，**等次日 12:00（或穿戴/体感回传完成）再正式结算 `r_t`**，避免只看即时点击把策略带偏。
- Stage 1 Beta-Bernoulli 更新既可以把连续 `r_t in [0, 1]` 当作分数型成功次数（仅对历史**观测分量** `(s, f)` 做衰减，保留心理学先验 `(alpha_0, beta_0)` 不被衰减到 0：`s <- gamma * s + r_t`、`f <- gamma * f + (1 - r_t)`，后验 `alpha = alpha_0 + s`、`beta = beta_0 + f`），也可以按二值成功 `y_t = 1[r_t >= 0.6]` 更新，工程上极简且数值稳定。

---

### 3.3 三阶段演进路线（兼顾校园试用落地与课程/科研答辩含金量）

| 阶段 | 触发门槛（真实脱敏数据） | 核心模型 / 算法 | 部署与算力 | 冷启动与安全护栏 | 答辩 / 科研产出 |
| --- | --- | --- | --- | --- | --- |
| **Stage 1**<br>冷启动在线学习 | `0 -> 50` 人<br>（上线当天即可跑） | 可解释微心理状态机 + 个体在线 Contextual Bandit（分桶 Beta-Bernoulli Thompson Sampling） | 纯 TypeScript，随 Next.js API 毫秒级运行，零 GPU | 群体心理学先验 + 规则硬护栏（01:30 必静默、硬 DDL 必放宽）+ 10% 保底探索 | 在线学习框架图、分桶策略设计、Propensity 日志规范 |
| **Stage 2**<br>轻量可解释建模 | `20 - 50` 人 x `14` 天<br>（`280 - 700` 条夜间轨迹） | LightGBM（浅树）+ 隐马尔可夫状态转移 HMM + Logistic Contextual Bandit | 离线 Python 脚本（`scikit-learn` / `lightgbm` / `shap`），参数导出 JSON 回灌 TS | 按用户分组交叉验证（GroupKFold）+ 时间前向切分 + 置信区间下界优于基线才上线 | SHAP 归因图、HMM 熬夜转移矩阵、IPS/DR 离线反事实评估表 |
| **Stage 3**<br>远期可选扩展 | 校园稳定运行 + 用户主动提出语音/长句录待办需求 | 白天非睡前场景 `0.5B - 3B` 轻量结构化抽取 / 意图路由 | 仅白天异步调用，可本地量化或轻量 API；失败自动降级手动添加 | **硬隔离**：仅限 `09:00 - 21:00` 日程拆解，深夜主链路永远零打字 | 端侧小模型 JSON 抽取准确率与延迟评测 |

#### Stage 1（`0 -> 50` 人冷启动期，零训练成本）：可解释状态机 + 个体在线 Contextual Bandit

**核心思路**：不要一上来把 20 个连续特征全扔进矩阵求逆（小样本下协方差矩阵极不稳定）。先把 7 个微切面压缩成 **5 个可解释的深夜上下文桶 `context_bucket`**，对每个 `(user, context_bucket, card_arm)` 维护一对 `Beta(alpha, beta)` 参数：

1. `evening_prep`（19:30 - 21:29）：傍晚校准与 DDL 提前排雷
2. `autonomy_window`（21:30 - 23:29，无 12h 硬 DDL）：控制感剥夺与自由补偿高发段
3. `ddl_rumination`（21:30 - 00:29，存在 48h 未完成 DDL 或最近阻因为 `ddl_sudden` / `dorm_or_mood`）：未竟事务反刍高发段
4. `scroll_paralysis`（00:30 - 01:29，或 `leisure_expired_ago_min >= 0`）：刷屏解离与动作切换瘫痪段
5. `post_midnight_safe`（01:30 - 04:59）：过零点破窗保护段（强制退避外部推送，不强推任务）

**说明**：以上 5 个桶里，`evening_prep`（傍晚校准）与 `post_midnight_safe`（01:30 后破窗保护）走**确定性安全规则**，不参与随机探索；真正跑 4 臂 Thompson Sampling 的是中间 3 个核心睡前桶（`autonomy_window` / `ddl_rumination` / `scroll_paralysis`）。

**为什么零冷启动崩溃？**
- 新用户第 1 晚不是从 `Beta(1, 1)` 乱抽，而是继承心理学强先验（伪样本总数 `alpha_0 + beta_0 = 4`，既能让前 3 晚体验靠谱，又不会死板到 10 晚都改不动）：
  - 在 `autonomy_window`：`guilt_free_20m` 先验 `Beta(2.8, 1.2)`、`morning_capsule` `Beta(2.4, 1.6)`、`breath_447` `Beta(1.6, 2.4)`、`park_one_ddl` `Beta(1.2, 2.8)`
  - 在 `ddl_rumination`：`park_one_ddl` 先验 `Beta(3.0, 1.0)`、`morning_capsule` `Beta(2.0, 2.0)`、`breath_447` `Beta(1.8, 2.2)`、`guilt_free_20m` `Beta(1.2, 2.8)`
  - 在 `scroll_paralysis`：`breath_447` 先验 `Beta(3.0, 1.0)`、`morning_capsule` `Beta(2.2, 1.8)`、`guilt_free_20m` `Beta(1.0, 3.0)`、`park_one_ddl` `Beta(1.4, 2.6)`
- **时间衰减 `gamma = 0.92`（向先验回拉）**：交大同学平时周和期中/期末考试周的状态完全不同。每次更新只对历史观测分量 `(obsSuccess, obsFail)` 乘以 `gamma` 后再加本次奖励，再叠回固定先验 `(alpha_0, beta_0)`；即使长时间停用或刚结束考试周，后验也会自然回到稳健先验，不会锁死整个学期。
- **确定性日志与探索下界 `epsilon_floor = 0.10`**：每个合法候选臂至少保留 `0.10 / K` 的选择概率，并把蒙特卡洛（如 64 次采样）或解析近似得到的 `propensity` 写入日志，保证 Stage 2 离线评估权重不爆炸。

#### Stage 2（`20 - 50` 人 x `14` 天真实脱敏日志后）：可解释轻量表格/序列小模型

攒够约 `280 - 700` 条真实脱敏夜间决策轨迹（以及对应的晨起体感和手环/自报入睡时间）后，离线启动 Python 建模。**诚实声明样本上限**：几百条轨迹严禁堆深层 Transformer / LSTM，否则训练集 AUC 0.95、换个新同学直接崩到 0.50。真正稳且答辩硬气的组合是“三件套”：

1. **轻量表格模型（LightGBM 浅树） + SHAP 归因**
   - 预测目标 1：当晚能否实现 `gentle_shift_win`（二分类）
   - 预测目标 2：次日晨起是否 `fresh`（二分类 / 有序三分类）
   - 防过拟合铁律：`max_depth <= 3`、`num_leaves <= 6`、`min_child_samples >= 15`、强 L1/L2 正则；评估采用 **5 折 GroupKFold（按 `user_hash` 切分，测对新同学的泛化）** + **Expanding-Window 时间前向切分（测对未来两周的泛化）**，严禁随机 shuffle 切分！
   - 产出：全局 SHAP Summary Plot（看清到底是“48h DDL 密度”“领过 20 分钟留白”还是“前晚入睡波动率”最影响入睡）+ 个体 SHAP Waterfall（解释某位同学的典型晚睡夜）。
2. **隐马尔可夫心理状态转移模型（HMM, `hmmlearn`）**
   - 用每晚观测序列（相对目标入睡偏移、是否完成收尾、是否领留白、48h DDL 密度、次日体感、是否忽略 App）拟合 **3 到 4 个隐状态**：
     - `S0`：稳态顺轨期（入睡贴近目标、体感平稳/清爽）
     - `S1`：自由补偿拖延期（无硬 DDL 但偏晚、偏好留白与胶囊）
     - `S2`：DDL 应激熬夜期（高 DDL 密度驱动、入睡后移）
     - `S3`：倦怠疏离风险期（连续晚睡后交互骤降、高弃用风险）
   - 产出：状态转移矩阵热力图——实证回答 **“一次熬夜后，学生是直接掉进 S3 卸载，还是在零红格 + 静默退避保护下回到 S0/S1”**。
3. **Logistic Contextual Bandit + 离线反事实评估（OPE）**
   - 对比 3 个策略：静态固定卡片基线 vs Stage 1 分桶 Thompson Sampling vs Stage 2 L2-正则 Logistic Contextual Bandit。
   - 利用 Stage 1 记录的真实 `propensity` `p_t`，计算 **SNIPS（Self-Normalized Inverse Propensity Scoring）** 与 **Doubly Robust (DR)** 策略价值估计，同时报告 **有效样本量（ESS）** 与 **1000 次按用户聚类 Bootstrap 95% 置信区间**，并做权重截断（如 `w_max = 10`）防止方差失控。
   - **上线准入门槛**：只有当新策略的 DR 估计下界高于现有基线、且模拟推送打扰率不上升时，才把权重导出为纯 JSON 参数文件回灌到 TypeScript，避免引入 Python 在线推理服务。

**答辩/论文可直接放进 PPT 的 4 张硬核实证图**：
1. 校园 14 天真实队列的 D1 -> D7 -> D14 留存与“首次晚睡后 48h 回访率”曲线（对照传统断签痛点）。
2. Stage 1 在线 Bandit 在不同微心理时段对 4 张卡片的采纳率/次日清爽率分化柱状图。
3. LightGBM + SHAP 特征重要度 Beeswarm 图（展示 DDL、纯玩留白、跨夜胶囊、昨日波动的真实贡献）。
4. 4 状态 HMM 转移矩阵图 + SNIPS/DR 反事实策略收益对照表（附 95% Bootstrap CI）。

**试点脱敏与伦理边界**：
- 参与试用的交大同学需完成明确知情同意（说明记录哪些字段、何时可一键退出并删除本地/KV 数据）。
- 导出给 Stage 2 的分析表执行字段白名单：仅保留 `user_hash`（加盐 SHA-256）、相对睡眠周期序号、连续夜分钟偏移、离散卡片/阻因/体感枚举、`propensity` 与 `reward`；剔除 `displayName`、`barkUrl`、`ntfyTopic`、DDL 标题与链接。

#### Stage 3（远期可选扩展）：白天轻量日程拆解，深夜坚守零打字

只有当校园试用稳定、且同学明确反馈“手动录非 Canvas 的杂事（社团例会、导师口头任务、组会汇报）太麻烦”时，才在 **白天 `09:00 - 21:00` 的 `待办` 页** 引入可选的 `0.5B - 3B` 轻量模型（例如端侧/轻量服务部署的 1.5B-3B 结构化抽取模型）：
- **唯一职责**：把一句口语或粘贴的群通知（如“周四晚上八点前交大物实验预习报告，顺便周三晚开社团会”）解析为标准 `AppDdlItem[]` JSON（标题、截止 ISO 时间、建议今天/明天排期），由用户点 1 下确认入库。
- **硬隔离红线**：
  1. 绝不做开放式情绪闲聊；
  2. 21:30 之后自动隐藏文本/语音自由输入入口，**深夜主链路永远坚守零打字极简微交互**；
  3. 推理超时或解析失败时静默回退到现有手动添加表单，不影响主功能可用性。

---

## 4. 与现有代码的对接点（方便组员直接排期开发）

为了把改动风险压到最低，Stage 1 完全复用现有的 `SleepAppState`（本地 JSON / Upstash Redis KV 持久化）与 `buildAllDailyNotifications()` 返回结构，**不新建数据库、不新增第 4 个页面、不改现有接口的向后兼容性**（所有新增字段均为 optional）。

### 4.1 四个核心对接模块详表

#### 1. `web/src/lib/sleep-app/types.ts`（数据契约层）

- **现状**：已定义 `StayUpReasonId`、`ExperienceBlockerId`、`MorningEnergyLevel`、`TonightCapsuleState`、`AdaptiveSleepWindow`、`PersonalBodyFeelProof`、`SleepDayRecord`、`AppDdlItem`、`TonightPlan`、`SleepAppState`、`SleepAppNotificationsBundle`（L1-212）。
- **建议新增类型（全部 optional 挂载，零破坏兼容）**：

```ts
export type MicroPsychPhaseId =
  | "evening_optimism"      // 19:30 - 21:29
  | "autonomy_reclaim"      // 21:30 - 23:29 (无硬 DDL)
  | "ddl_rumination"        // 21:30 - 00:29 (高 DDL / 反刍)
  | "scroll_paralysis"      // 00:30 - 01:29 或留白到期未收尾
  | "post_midnight_safe"    // 01:30 - 04:59
  | "morning_truth"         // 05:00 - 11:59
  | "daytime_steady";       // 12:00 - 19:29

export type NightCardArmId =
  | "guilt_free_20m"
  | "park_one_ddl"
  | "breath_447"
  | "morning_capsule";

export type WindowShiftDecision = "shift_earlier_15" | "shift_earlier_25" | "hold_baseline" | "relax_ddl_night";
export type SilenceMode = "deliver_normal" | "in_app_only" | "silent_backoff";

export interface BetaArmPosterior {
  obsSuccess: number; // 衰减后的历史成功观测分量 s（采样时 alpha = priorAlpha + obsSuccess）
  obsFail: number;    // 衰减后的历史失败观测分量 f（采样时 beta = priorBeta + obsFail）
  pulls: number;
  updatedAt: string;
}

export type BanditContextBucket =
  | "autonomy_window"
  | "ddl_rumination"
  | "scroll_paralysis"; // 其余两个时段走确定性安全规则，不参与探索

export interface BanditDecisionLog {
  cycleDate: string; // 05:00 切日 YYYY-MM-DD
  decidedAt: string; // ISO-8601
  phase: MicroPsychPhaseId;
  contextBucket: BanditContextBucket;
  chosenArm: NightCardArmId;
  propensity: number; // 0 < p <= 1, 供 Stage 2 SNIPS/DR 使用
  windowShift: WindowShiftDecision;
  silenceMode: SilenceMode;
  features: {
    openNightMin: number;
    medianBed7dMin: number | null;
    iqrBed7dMin: number | null;
    ddlDue12hCnt: number;
    ddlDue48hCnt: number;
    usedLeisure20m: boolean;
    snoozeCount: number;
    lateStreakDays: number;
    consecutiveIgnoredDays: number;
    hasPersonalProof: boolean;
  };
  rewardSettled: boolean;
  rewardValue?: number | null; // 0..1 延迟复合奖励
}

export interface MicroPsychRoutingRecommendation {
  phase: MicroPsychPhaseId;
  primaryArm: NightCardArmId;
  orderedArms: NightCardArmId[];
  windowShift: WindowShiftDecision;
  silenceMode: SilenceMode;
  propensity: number;
  reasonTag: string; // 简短白话标签，如 "今晚 DDL 较紧，先放宽目标"
}
```

- **挂载位置**：
  - `TonightPlan`（L110-121）：新增 `usedLeisure20mTonight?: boolean`、`snoozeCountTonight?: number`、`parkedDdlId?: string | null`、`breathingCompletedAt?: string | null`。
  - `AppDdlItem`（L97-108）：新增 `parkedForMorningDate?: string | null`（支撑“挑 1 件 DDL 挂起到明早”）。
  - `SleepAppState`（L158-169）：新增 `banditPosteriors?: Record<string, BetaArmPosterior>`、`decisionLogs?: BanditDecisionLog[]`（只保留最近 60 晚，控制 KV 体积）、`lastActiveCycleDate?: string | null`、`consecutiveIgnoredDays?: number`。
  - `SleepAppNotificationsBundle`（L205-212）：新增 `psychRouting?: MicroPsychRoutingRecommendation`。

#### 2. `web/src/lib/sleep-app/psychology-loop.ts`（核心算法与纯函数层）

- **现状**：纯函数模块化程度很好，已包含 `getSleepCycleDateStr`（L18-26）、`MORNING_CAPSULE_PRESETS`（L28-57）、`MORNING_ENERGY_OPTIONS`（L59-67）、`toNightMinutes`（L93-99）、`computeAdaptiveSleepWindow`（L133-188）、`computePersonalBodyFeelProof`（L194-258）。
- **建议新增 5 个纯函数（不依赖 I/O，极易写单元测试）**：
  1. `extractZeroTypingFeatures(state: SleepAppState, now: Date)`：计算近 7 晚中位数与 IQR、12h/48h DDL 计数与紧迫度、连续晚睡天数、是否领过纯玩留白、连续忽略天数。
  2. `classifyMicroPsychPhase(features, now)`：根据 `Asia/Shanghai` 时刻、DDL 压力与留白到期状态，稳定映射到 7 个微切面枚举。
  3. `computeAdaptiveSleepWindowWithDdl(calendarDays, targetBedtime, ddlContext)`：向下兼容现有 `computeAdaptiveSleepWindow`，增加 `relax_ddl_night`（12h 内有硬 DDL 时主动放宽 `+30min`）与 `hold_baseline`（回流第 1 晚或波动 `IQR > 60min` 时保持 `+0min`）。
  4. `selectNightCardWithBandit(state, now, rng?)`：
     - 支持注入确定性伪随机数 `rng`（方便单测复现）；
     - 同一 `cycleDate` + 同一 `contextBucket` 复用当晚已抽中的决策，**防止用户刷新页面看到卡片乱跳**；
     - 用 Marsaglia-Tsang 轻量 Gamma 采样实现 Beta-Bernoulli Thompson Sampling，附 `epsilon_floor = 0.10` 并用 64 次快采样估算 `propensity`。
  5. `settleBanditReward(log, dayRecord, returnedWithin48h)`：按 `0.25 / 0.35 / 0.25 / 0.15` 权重计算 `r_t in [0, 1]`（次日体感未填时自动把 `0.25` 权重按比例重分给其余项），并用 `gamma = 0.92` 向先验衰减更新 `BetaArmPosterior`。
- **绝不改动的护栏**：保留 `computePersonalBodyFeelProof` 的 `totalRatedDays < 6 || goodHabitDays.length < 2 || baselineDays.length < 2` 门槛（L220）与 `getSleepCycleDateStr` 默认 `cutoffHour = 5`（L18）。

#### 3. `web/src/lib/sleep-app/copy-engine.ts`（温和文案与通知组装层）

- **现状**：`buildAllDailyNotifications(state, now)`（L203-274）是所有页面和 API 共享的统一组装入口，已输出 `morningWake`、`morningPlanPrompt`、`ddlNudge`、`bedtimeCompanion`、`adaptiveWindow`、`personalProof`。
- **建议扩展点**：
  - 在 `buildAllDailyNotifications()` 末尾调用 `evaluateMicroPsychRouting(state, now)`（只读推荐，不在此纯函数里写随机状态；真实抽样写盘发生在 API 层），挂载到 `notifications.psychRouting`。
  - 新增 `buildCardArmCopy(arm, context)`：为 4 张卡片提供零说教、零 AI 套话、零 `U+00B7` 中点的直白单行提示。
  - 在 `buildBedtimeCompanionCopy()`（L178-201）中接入两个轻细节：
    - 当 `personalProof.hasEnoughData === true` 且 `goodHabitFreshPct > baselineFreshPct` 时，允许追加 1 句本人数据锚定（例：`你记下的体感里，早收尾次日 ${goodHabitFreshPct}% 清爽，晚睡未收尾 ${baselineFreshPct}%`）；样本不足时绝不展示。
    - 当 `daysSinceLastOpen >= 2` 回流时，晨起/晚间副文案切为“欢迎回来，不用补录，今晚顺手记这一晚就好”。
  - **强护栏**：`buildCalendarCellStatus()`（L59-61）必须继续固定返回 `"我们又积累了一次经验"`。

#### 4. `web/src/app/api/sleep-app/plan/route.ts`（状态写入与事件闭环入口）

- **现状**：已通过 `body.mode` 统一承接 `select | update_preset | set_capsule | unseal_capsule | record_morning_feel`（L24），并内建 `findSleepAppGuardrailViolations` 文本校验、`getSleepCycleDateStr(effectiveNow)` 切日与 `computePersonalBodyFeelProof` 即时返回。
- **建议新增 3 个轻量 `mode`（全部复用现有 `updateSleepAppState` + `attachVisitorCookie` 模式）**：
  1. `mode: "log_micro_signal"`：接收零打字埋点事件（`event: "route_exposure" | "breath_start" | "breath_complete_15s" | "breath_skip" | "card_tap" | "companion_dismiss"`），在首次 `route_exposure` 时写入/锁定当晚 `BanditDecisionLog`（含 `propensity`），刷新 `lastActiveCycleDate` 并将 `consecutiveIgnoredDays` 归零。
  2. `mode: "park_ddl"`：接收 `ddlId`，校验存在且未完成，将 `AppDdlItem.parkedForMorningDate` 设为次日日期并记录 `tonightPlan.parkedDdlId = ddlId`，直接返回“已先交给明早清醒的你，今晚放心收尾”。
  3. 在既有 `mode: "record_morning_feel"`（L144-180）成功写入 `morningEnergy` 后，顺手调用 `settleBanditReward()` 结算该日期对应 `BanditDecisionLog` 的延迟奖励并更新 `banditPosteriors`（幂等保护：`rewardSettled === true` 不重复累加，允许修改体感时按差值重算或仅首次结算）。

### 4.2 三个强关联协同点（避免开发踩坑）

1. **`web/src/app/api/sleep-app/winddown/route.ts`（L68）与 `web/src/lib/sleep-app/store.ts`（L212）的睡眠切日对齐**  
   目前 `tonightCapsule` 已严格按 `05:00` 切日（`getSleepCycleDateStr`），但 `winddown/route.ts` L68 的 `todayStr` 与 `store.ts` L212 的 `tonightPlan.date` 仍用 `00:00` 自然日 `getShanghaiDateStr(now)`。在 `00:00 - 04:59` 提交 `complete / experience` 会落到次日日期，既影响微切面 5 体验，也会让 Bandit 奖励对齐错位 1 天。建议作为 PR 1 的顺手修复项，并同步在 `guilt_free_20m`（L95）置位 `usedLeisure20mTonight = true`、在 `snooze_10m`（L70）递增 `snoozeCountTonight += 1`。
2. **`web/src/lib/sleep-app/store.ts`（状态体积与 KV 稳定性）**  
   `writeToKv()` 将整个 `SleepAppState` JSON 写入单个 Redis Key（L64-81）。`decisionLogs` 必须做 FIFO 截断（建议 `.slice(-60)`，单条约 350 字节，60 条约 21 KB），避免长期试用撑大单 Key 载荷或拖慢 3 秒超时窗口。
3. **`web/src/app/api/sleep-app/push/` 外部推送前检查 `silenceMode`**  
   接入静默退避后，任何外部定时推送（Bark / ntfy / Web Push）发送前统一读取 `notifications.psychRouting.silenceMode`；若为 `in_app_only` 或 `silent_backoff`，直接跳过外推并记录一次静默日志。

---

### 4.3 组员可直接认领的 3 周排期与验收清单

| 周次 / Sprint | 目标 | 拆分子任务与建议 PR | 对应文件 | 硬验收标准（全通过才合入） |
| --- | --- | --- | --- | --- |
| **Week 1**<br>地基与切日对齐 | 把 7 切面信号采齐、补齐 DDL 挂起与 05:00 切日统一 | - PR1：统一 `winddown` / `store` 到 `getSleepCycleDateStr(now, 5)`<br>- PR2：`types.ts` 新增可选字段；`plan/route.ts` 新增 `park_ddl` 与 `log_micro_signal`<br>- PR3：前端 4-4-7 呼吸完成/跳过与 DDL 挂起按钮接上零打字上报 | `types.ts`<br>`store.ts`<br>`winddown/route.ts`<br>`plan/route.ts`<br>`NotificationFlowDrawer.tsx` | 1. 01:40 点“记经验”稳稳记到昨晚周期日，不误开新格<br>2. 15 秒 4-4-7 呼吸仍完整无截断、随时可跳过<br>3. `leisureAllowanceUntil` 刷新不丢且 `usedLeisure20mTonight` 保留 |
| **Week 2**<br>Stage 1 在线 Bandit 上线 | 跑通分桶 Thompson Sampling、DDL 弹性窗与静默退避 | - PR4：`psychology-loop.ts` 实现 5 个纯函数 + 确定性 `rng` 单测<br>- PR5：`copy-engine.ts` 挂入 `psychRouting` 与诚实体感晚间回显<br>- PR6：`TonightHomeView.tsx` 按 `orderedArms` 排序首屏低阻力卡片（其余仍可点） | `psychology-loop.ts`<br>`copy-engine.ts`<br>`TonightHomeView.tsx`<br>`plan/route.ts` | 1. 同一晚同桶刷新页面，`primaryArm` 不随机跳动<br>2. `0 < propensity <= 1` 每次曝光必落盘<br>3. `01:30 - 04:59` 或连续忽略 `>= 2` 天必出 `silent_backoff`<br>4. 个人体感未满 `总>=6 且双组>=2` 绝不回显百分比 |
| **Week 3+**<br>校园 14 天内测与 Stage 2 离线建模 | 招募 20 - 50 名交大同学实测 14 天，产出答辩实证 | - 任务 A：发布 Android APK / PWA 试用包与知情同意说明<br>- 任务 B：写脱敏导出脚本（剥离姓名、Push URL、DDL 标题）<br>- 任务 C：离线 Python 跑 LightGBM + SHAP、4 状态 HMM、SNIPS/DR 反事实评估 | `docs/ANDROID_TRIAL_GUIDE.md`<br>离线分析脚本（另建目录） | 1. 严格按 `user_hash` 做 GroupKFold 与时间前向切分<br>2. 导出表通过零 PII 检查<br>3. 产出 4 张答辩图表及 95% Bootstrap 置信区间 |

#### 每次合入前 10 秒铁律自检

- [ ] 全文/代码/API 响应中 `U+00B7` 中点字符计数为 `0`。
- [ ] 未完成睡前小动作文案仍为 **`我们又积累了一次经验`**。
- [ ] 开屏月历与完整月历零红格、零断签清零、无“报复性熬夜/后悔”等羞耻标签。
- [ ] 深夜流程（`21:30 - 04:59`）全程零强制打字、零强锁屏。
- [ ] `computePersonalBodyFeelProof` 仍坚守 `总样本 >= 6` 且 `goodHabit >= 2`、`baseline >= 2`。
- [ ] 所有新增 `SleepAppState` 字段均兼容旧版 JSON/KV 数据，不报错不丢旧记录。
