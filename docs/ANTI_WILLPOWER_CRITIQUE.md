# 晚安小记（/sleep）反意志力深度审计与极简改造规格

> 审计视角：凌晨 00:15，交大宿舍上铺，刚把 `CS3308` 或 `ICE2604` 实验报告交上 Canvas，室友已拉帘熄灯，手里屏幕还亮着 B 站 / 抖音 / 小红书。
> 审计基准源码：`web/src/lib/sleep-app/`（`types.ts`、`seed.ts`、`store.ts`、`copy-engine.ts`、`validation.ts`、`connectors.ts`）、`web/src/components/sleep-app/` 全部组件及 `web/src/app/api/sleep-app/` 接口。

---

## 第一部分：现有 `/sleep` 为什么在 00:15 仍会被直接划掉（四大冷酷断点）

当前 `/sleep` 已经去掉了睡眠评分、深睡警报和连续打卡清零，把界面做成了暖纸白三页单栏，这是正确的减法。但站在 00:15 躺在床上刷手机的真实处境里，这套产品依然默认用户在靠「自觉」和「克制」点下按钮。结果就是：消息弹出来看一眼，直接上滑划掉，继续刷到凌晨 01:40。

问题出在四个直接违背深夜人性的冷酷断点：

### 断点 1：即时快乐断崖 —— 点「完成了，去睡」只意味着快乐立刻终止

1. **源码证据**：
   - `NotificationFlowDrawer.tsx`（第 360-415 行）Stage 4 弹窗展示完今天设定的小动作后，主按钮是 `完成了，去睡`（`complete-winddown-yes-btn`）。
   - 点击后，`web/src/app/api/sleep-app/winddown/route.ts`（第 133-134 行）只返回一句话：`真棒，你已经完成了「...」。放下手机安心睡吧。`；`TonightHomeView.tsx`（第 204 行）变成静态提示：`今晚收尾动作已完成，放心去睡吧`。
   - `seed.ts`（第 11、34、57、80 行）甚至在 `regretHint` 中主动用「后悔感」做夜间提醒：`之前躺着越刷越清醒，闭眼已经凌晨一点多了`、`之前报复性熬夜后第二天早上都会后悔`。
   - `SplashCalendarGate.tsx` 每次跨天首开还要先拦住 5 秒（`durationMs = 5000`），而今早唤醒信息被压在 `TonightHomeView.tsx` 折叠线之下（第 266-271 行 `向下滑动，查看今早起床反馈与昨晚成就`）。
2. **00:15 真实心理坍塌链路**：
   - 刚写完 4 小时实验报告，大脑奖赏回路正处于极度亏空状态。此刻手里刷着的短视频能以 0 成本持续给多巴胺。
   - 在这个瞬间点 `完成了，去睡`，对大脑而言是**纯粹的即时净亏损**：当下的快乐立刻被掐断，换来的只是一句空泛的「放心去睡吧」和明早日历上的一个绿格。
   - 更糟的是，把 `regretHint` 这种「明天会后悔」的话术摆在 00:15 意志力最低谷的弹窗里，只会唤醒愧疚感与防御心理（心理抗拒理论：人面对负面说教时本能倾向于关闭信息源来逃避不适），直接触发左滑关掉弹窗。
   - **缺口结论**：缺「诱惑捆绑（Temptation Bundling）」与**跨夜情绪盼头**。睡前不是把快乐「戒掉」，而是把最想看的那条视频、最想吃的明早热食或想听的一集播客，一键封存进「明早小确幸胶囊」，让闭眼变成「把今晚最好的那口留到明早清醒着拆」。

### 断点 2：自主权饥渴未被正面满足 —— 「给我 10 分钟」仍像向严格闹钟讨宽限

1. **源码证据**：
   - `NotificationFlowDrawer.tsx`（第 417-435 行）第二个按钮文案是 `给我 10 分钟`（`snooze-winddown-btn`）。
   - `winddown/route.ts`（第 55-78 行）执行 `action: "snooze_10m"` 后返回：`好的，先安心收尾手头这 10 分钟，到点再轻轻叫你。`
   - 倒计时横幅（第 389-390 行）写着：`缓冲倒计时 09:59，慢慢把最后一点事收尾就好。`
   - `TonightHomeView.tsx`（第 117 行）写着：`已为你留出 10 分钟缓冲，按自己的节奏收尾就好`。
   - `seed.ts` 第 84-90 行在 `depleted_revenge`（报复性熬夜）下的动作建议是 `给自己留 15 分钟发呆自由` 或 `留床头小灯，翻三页轻松的纸质书`。
2. **00:15 真实心理坍塌链路**：
   - 交大学生深夜刷手机，核心驱动力不是「忘了几点」，而是 **SDT 自主权饥渴（Autonomy Deprivation）**：白天全被课表、Canvas DDL、实验室和群消息占满，只有 00:15 之后的床铺时间，是整天里唯一「没人管我干嘛」的时段。
   - `给我 10 分钟` 这个主谓结构本身就是低姿态讨价还价（「求闹钟再宽限我 10 分钟」），且文案还不断强调 `把最后一点事收尾` —— 把我好不容易抢回来的摸鱼时间重新定义成「收尾任务」。
   - 至于熄灯后在宿舍「翻三页纸质书」或干躺「发呆 15 分钟」，对刚交完代码、肾上腺素还没退的人来说既不现实也无吸引力。
   - **缺口结论**：App 必须主动站在用户这边，先大方给出无负罪感的 **「20 分钟纯玩留白」**（如 `先纯玩 20 分钟，到点我再轻轻问你`），明文允许「这 20 分钟不做事、不收尾、纯粹刷开心，不扣任何分」。当控制权彻底还给本人，深夜靠熬夜向系统抢回主权的动机才会消退。

### 断点 3：缺少生理降频过渡桥 —— 从高刺激短视频直接跳到关灯睡觉刹车太猛

1. **源码证据**：
   - 纵览 `web/src/components/sleep-app/` 全部 8 个组件与 `web/src/lib/sleep-app/` 全部逻辑，除 `snoozeSecondsLeft` 纯数字倒计时外，**没有任何感官呼吸或神经降频交互**。
   - Stage 4 的行为路径是单步跳变：看着手机高亮度信息流 -> 打开弹窗 -> 点 `完成了，去睡` -> 期望用户立刻把手机放去书桌闭眼。
2. **00:15 真实心理坍塌链路**：
   - 刚刷完十几个 15 秒强反转短视频，视觉皮层兴奋、拇指处于自动化上滑惯性（Autopilot Scroll Loop）、交感神经仍处于唤醒态。
   - 在这种生理唤醒态下直接强行息屏闭眼，大脑会在 10 秒内感到焦躁空虚（「根本睡不着」），于是 8 秒后重新解锁屏幕，一刷就到 01:45。
   - 同时，强锁屏（App Blocker）在网页端既做不到真拦截，也会在用户真的需要查明早课表或回消息时引发暴躁卸载。
   - **缺口结论**：需要借鉴 One Sec 的摩擦减速机制，在睡前按钮之后插入 **15 秒无锁死呼吸减速带**（4 秒吸气 + 6 秒慢呼气 + 5 秒落定，仅 15 秒即可完成；右上角或底部始终保留 `跳过，直接去睡` / `先不睡了` 的无惩罚逃生口）。不靠锁屏逼人，而是用 15 秒长呼气打断无意识刷屏惯性、把心率降下来。

### 断点 4：二元晚睡红线与缺个人体感实证 —— 01:20 前移到 00:35 仍被标红，且用户看不到早睡收益

1. **源码证据**：
   - `validation.ts`（第 72-83 行）：`isBedtimeOnTime(bedtimeHHmm, targetBedtimeHHmm, graceMinutes = 15)` 用单一死板阈值判定是否早睡。默认 `profile.targetBedtime` 为 `"23:30"`（`seed.ts` 第 251 行），即只要超过 `23:45`，`isEarlySleep` 一律为 `false`，`sleepQuality` 一律为 `"suboptimal"`（`winddown/route.ts` 第 88、98 行；`connectors.ts` 第 488-496 行）。
   - `SleepCalendarView.tsx`（第 97、173-186、230-241 行）：副标题直白写着 `早睡标绿，晚睡标红，每晚尝试都算数`；日历详情直接打上红底标签 `晚睡 - 入睡 00:35`。`SplashCalendarGate.tsx`（第 127-168 行）同样把 `isEarlySleep === false` 的格子全部染红。
   - `WakeEventSummary`（`types.ts` 第 96-109 行）和 `TonightHomeView.tsx`（第 271-316 行）：晨起卡片只有手环时间和固定夸奖模板（`昨晚睡得很好，给你点个赞`），**完全没有用户的晨起主观体感记录，也没有个人睡眠与精力的因果对比账本**。
2. **00:15 真实心理坍塌链路**：
   - 假设这名同学最近四晚都是 `01:20` 到 `01:40` 才睡（这正是 `seed.ts` 第 125 行写的现实作息 `01:40`）。今晚他克制住了，在 `00:35` 就准备放下手机睡觉 —— 这已经把生物钟硬生生往前拉了 **45 到 65 分钟**，属于生理节律（Forbidden Zone 后的入睡相位前移）上的巨大胜利。
   - 然而现有系统拿 `23:30 + 15 分钟 = 23:45` 一刀切下，在日历上毫不留情地盖上红底标签 `晚睡`！按照连续多晚红格子的反馈，用户只会觉得「反正 23:45 早过了，怎么点都是晚睡红格，不如刷到 1 点半算了」 —— 这叫「破罐破摔效应（What-the-hell effect）」。
   - 更致命的是，第二天早上哪怕他因为 `00:35` 睡而在早八点神清气爽，App 既没有让他 1 秒记录「今早清醒/一般/昏沉」，也从未告诉他「你自己点出来的数据显示：00:45 前睡的那几晚，你早八点清爽的比例是 75%；01:20 后睡只有 17%」。缺乏个人实证，早睡永远停留在「别人说应该早睡」，无法内化为「我亲身验证过早睡真爽」。

---

## 第二部分：防臃肿极简护栏（Anti-Bloat Guardrails）

为了防止 `l1-loop-builder` 在补齐心理闭环时把 `/sleep` 重新做回复杂仪表盘或幼稚打卡软件，以下六条护栏属于硬性封驳边界：

1. **禁止幼稚虚拟宠物与养成系统**：严禁引入会说话的猫头鹰、小鸟、蛋壳孵化、喂食体力条等拟人宠物机制。凌晨 00:15 写完代码的大学生看到卡通宠物卖萌只会觉得低幼出戏。
2. **禁止金币、XP 经验条、等级、盲盒抽奖**：严禁出现虚拟货币、等级徽章墙、连胜冻结卡（Streak Freeze）或任何数值肝度体系。注：未完成睡前小动作时保留的固定温情文案 `我们又积累了一次经验` 是去羞耻的语言安慰，绝不准把它量化成 `+10 XP` 数值条。
3. **禁止宿舍排行榜与社交攀比**：严禁好友早睡榜、宿舍 PK、群组监督或分享打卡海报。校园社交对比只会放大「室友都卷我也得卷」或「全寝室只有我失眠」的焦虑。
4. **禁止强锁屏与惩罚性拦截**：严禁倒计时锁死界面、禁止在呼吸页面隐藏跳过按钮、禁止连胜清零红字弹窗。任何时刻用户都可以 1 秒退回或选无负罪纯玩。
5. **禁止 AI 说教词与黑话**：严禁出现 `作为AI`、`赋能`、`抓手`、`底层逻辑`、`颗粒度`、`睡眠评分`、`深睡比例警报`、`深睡不足警报`、`睡眠不及格`、`连续记录清零`、`打卡清零`、`克服惰性`、`自律是自由的前提` 等任何爹味/AI味/工具黑话；全文及代码响应**严禁出现 `U+00B7` 中点字符**。
6. **严禁超过 3 个主页面**：`SleepAppShell.tsx` 维持 `今晚`、`日历`、`待办` 三个主页面（`activePage: 0 | 1 | 2`），方案 A 底部三圆点与方案 B 左侧边栏不可新增第 4 个导航项。所有新能力必须通过卡片内渐进披露或现有抽屉承接。

---

## 第三部分：给 `l1-loop-builder` 的可执行极简规格与 TypeScript 数据契约

### 3.1 渐进披露 UI 预算与页面改造边界

总原则：**同一屏幕只让用户做 1 个主决策**，用渐进披露把 4 个新机制塞进既有 3 页面架构，视觉复杂度不增反降。

1. **首页首屏（`TonightHomeView.tsx` 折叠线以上）**
   - 预算上限：保留 1 张主卡片（今晚情况 + 小动作 + 1 个主 CTA）+ 仅当存在未排期紧急 DDL 时显示 1 张轻量提示条。
   - **跨夜小确幸胶囊入口（轻量化）**：在主卡片底部动作区上方，仅占 1 行折叠胶囊条（`明早醒来先拆：点此选一件小期待` 或已选状态 `明早小确幸：热豆浆配昨晚存的视频`）。点击展开 3 个免打字预设标签 + 1 个可选短输入框（<=24 字），不抢占首屏空间。
   - **纯玩留白状态条**：若今晚选择了 `先纯玩 20 分钟`，首屏状态条改为温柔的自主授权语：`这 20 分钟纯玩时间归你，放心玩，到点自己决定要不要睡`（替代旧版 `慢慢把最后一点事收尾就好`）。

2. **首页二屏（`TonightHomeView.tsx` 折叠线以下 `morning-feedback-section`）**
   - **晨起 1 秒体感反馈**：在昨晚小动作下方新增一行 3 选 1 无打字胶囊：`精神清爽` / `还算稳` / `有点昏沉`（点一下即提交并高亮当前态，不需要点提交按钮）。
   - **晨起拆封昨日胶囊**：若昨晚存了 `morningCapsule`，今早卡片顶部优先露出 `昨晚存下的小确幸已到账：「...」` + 一键 `现在拆开` 按钮（点完即标为已拆封，不强制跳转外链，把真实愉悦感还给用户）。
   - **个人体感实证账本（最多 2 行）**：当已记录体感的天数 >= 2 时，在晨起卡片底部展开 1 条纯事实对比句（例如：`你自己的记录：比近期提前入睡的早上，「精神清爽」占 3/4；01:15 后入睡占 0/3`）。未满 2 条体感时不展示空图表、不占高度。

3. **睡前陪伴抽屉（`NotificationFlowDrawer.tsx` Stage 4）**
   - **00:15 直入减噪**：从首页 `开始今晚的收尾动作` 打开抽屉时，默认聚焦在 Stage 4 睡前陪伴视图，把 4 阶段模拟切换栏折叠或仅在点击顶部 `消息预览` 时凸显，减少深夜视觉噪音。
   - **Stage 4 内部两步渐进披露（不新增弹窗层级）**：
     - **视图 A（选择态）**：
       1. 删去顶部或段落中引起愧疚的 `regretHint` 训诫语气（或在深夜窗口改用去羞耻共情提示，保留 `regretLine` 字段供兼容但不做负罪施压）。
       2. 内嵌 1 行可选的「明早小确幸胶囊」快选（如果今晚还没选，点 1 个预设如 `明早刷昨晚存的视频` / `热早饭加多躺 10 分钟` / `醒来先听一首喜欢的歌`）。
       3. 按钮区重构为 **1 个主按钮 + 2 个等权次按钮（上下两行，告别 3 列挤窄）**：
          - 主按钮（满宽）：`15 秒呼吸减速，然后去睡`（点击先进入视图 B 的 15 秒无锁死呼吸减速带；若用户想跳过，视图 B 内一键直接完成）。
          - 次按钮左：`先纯玩 20 分钟`（主动授予 20 分钟无负罪纯玩留白，不谈收尾，到点温和提醒）。
          - 次按钮右：`先积累经验`（点击记录 `我们又积累了一次经验`，展开既有的 3 个原因标签）。
     - **视图 B（15 秒无锁死呼吸减速带）**：
       - 仅展示 1 个柔和放缩圆环（最大直径 `144px`）+ 阶段提示（`0-4s 轻吸气` -> `4-10s 慢呼气` -> `10-15s 放肩落定`）+ `15s` 倒数。
       - 底部必须并排提供两个无障碍按钮：`好了，安心去睡`（倒计时结束自动亮起，提前点也立刻生效）与 `跳过呼吸，直接去睡` / `还是想再玩会儿`（1 秒撤退，零锁定、零罚分）。

4. **习惯日历与开屏（`SleepCalendarView.tsx` & `SplashCalendarGate.tsx`）**
   - 取消 `早睡标绿，晚睡标红` 的二元红线文案，改为三档节律反馈：
     - **绿格（`on_target`）**：达到 `targetBedtime`（含 15 分钟宽限）。
     - **浅暖绿 / 琥珀金边（`shifted_earlier`）**：虽然超过了 `targetBedtime`（例如 `00:35`），但比最近 5-7 晚滚动作息基准（例如 `01:20`）提前了 `>= 15` 分钟！日历格子与详情明确显示 `前移 45m` / `生物钟前移进步`，不贴红底 `晚睡` 标签。
     - **柔陶土色（`experience`）**：既未达标也未明显前移；文案仍固定遵守 `我们又积累了一次经验`（当动作未完成时）或 `已完成`。
   - **开屏节奏微调**：`SplashCalendarGate.tsx` 若在深夜（`>= 22:00`）打开且当日已存在 `sleep_app_splash_date` 或点击任意处立即进入；首开倒计时保留但支持单手任意点击跳过，图例同步体现「早睡达标 / 比平时前移 / 积累经验」。

### 3.2 390px 零横向溢出布局与触控硬规范

所有组件改造后必须通过 `390x844`（iPhone 基准视口）及 `360px` 极限窄屏实测，`document.documentElement.scrollWidth <= window.innerWidth`：

1. **容器裁切与弹性收缩**：`SleepAppShell.tsx` 根容器与内层 `max-w-[430px]` 壳体必须加 `w-full overflow-x-clip`；所有 Flex 子项涉及长文案时必须加 `min-w-0`，禁止长胶囊文案或日期标签把卡片撑出右边界。
2. **告别三列按钮挤压**：当前 `NotificationFlowDrawer.tsx` 第 394 行 `grid-cols-3 gap-1.5` 在 360-390px 抽屉内单格宽度仅约 95px，只能塞 5 个汉字。必须改为：主按钮独立一行 `w-full min-h-[44px]` + 两个次按钮 `grid grid-cols-2 gap-2`（每格约 155px，充足容纳 `先纯玩 20 分钟` 与 `先积累经验` 且触控热区 >= 44px）。
3. **芯片流式换行**：所有原因预设、胶囊预设、晨起 3 档体感按钮、blocker 选项统一使用 `flex flex-wrap gap-2` 或 `grid grid-cols-3 gap-2`（短词 <= 4 汉字时用 3 列，超过 4 字一律 `flex-wrap`）。
4. **呼吸圆环尺寸封顶**：呼吸动效区高度限制在 `180px` 以内、圆环 `h-32 w-32`（`128px`），保证在 `390x844` 抽屉内无需上下滚屏即可同时看见呼吸圆环和跳过按钮。

### 3.3 向后兼容 TypeScript 数据契约

以下增量类型可直接合并进 `web/src/lib/sleep-app/types.ts`。**硬约束**：所有新增字段全部设为可选（`?`），已有 `isEarlySleep`、`statusNote`、`snoozedUntil`、`latestWakeEvent` 字段语义与类型保持兼容，确保历史持久化 JSON 与现有 `verify-sleep-app.mjs` 零报错运行。

```ts
export type MorningFeelingLevel = "fresh" | "okay" | "groggy";

export type BedtimeMomentumStatus =
  | "on_target"       // 达到 targetBedtime (+15m 宽限)
  | "shifted_earlier" // 未达死线，但较近 7 天基线提前 >= 15 分钟
  | "experience";     // 其余情况，去羞耻记录经验

export interface MorningCapsule {
  id: string;
  label: string; // 不超过 28 字的明早小期待
  category?: "media" | "food" | "rest" | "custom";
  createdAt: string; // ISO-8601
  unlockedAt?: string | null;
  opened?: boolean;
}

export interface AutonomyPlayWindow {
  durationMin: number; // 默认 20 分钟纯玩留白
  startedAt: string;   // ISO-8601
  endsAt: string;      // ISO-8601
  status: "active" | "finished" | "skipped";
}

export interface PersonalSleepEvidenceSummary {
  baselineBedtimeHHmm: string; // 近 5-7 晚中位/均值入睡时间，如 "01:15"
  adaptiveWindowHHmm: string;  // 今晚顺势前移建议窗（基线前移 20m），如 "00:55"
  totalCheckins: number;
  earlierGroupNights: number;
  earlierFreshCount: number;
  lateGroupNights: number;
  lateFreshCount: number;
  evidenceHeadline: string; // 仅陈列个人体感事实，禁止说教
}

// 1) SleepDayRecord 增量字段（全可选，向后兼容）
export interface SleepDayRecordExtensions {
  morningFeeling?: MorningFeelingLevel | null;
  morningFeelingAt?: string | null;
  shiftedEarlierMin?: number | null; // 正数代表比近期基线早了多少分钟
  momentumStatus?: BedtimeMomentumStatus;
  morningCapsuleLabel?: string | null;
  morningCapsuleOpened?: boolean;
}

// 2) TonightPlan 增量字段（全可选，向后兼容）
export interface TonightPlanExtensions {
  morningCapsule?: MorningCapsule | null;
  playWindow?: AutonomyPlayWindow | null;
  breathCompletedAt?: string | null;
  adaptiveBedtimeTarget?: string | null;
}

// 3) WakeEventSummary 增量字段（全可选，向后兼容）
export interface WakeEventSummaryExtensions {
  morningFeeling?: MorningFeelingLevel | null;
  yesterdayCapsuleLabel?: string | null;
  yesterdayCapsuleOpened?: boolean;
  shiftedEarlierMin?: number | null;
  momentumStatus?: BedtimeMomentumStatus;
}

// 4) SleepAppNotificationsBundle 增量字段
export interface SleepAppNotificationsBundleExtensions {
  personalEvidence?: PersonalSleepEvidenceSummary;
  capsulePresets?: Array<{
    id: string;
    label: string;
    category: "media" | "food" | "rest";
  }>;
}
```

**关键状态迁移防丢坑提醒（`store.ts` 与 `copy-engine.ts`）**：
1. `store.ts` 的 `rollStateToTodayIfNeeded(state, now)` 在跨零点把 `tonightPlan` 翻到新一天时，**必须先把上一晚 `tonightPlan.morningCapsule` 结转到 `latestWakeEvent.yesterdayCapsuleLabel` 与昨日 `calendarDays` 记录中**，再把新一天 `tonightPlan` 的 `playWindow`、`breathCompletedAt`、`morningCapsule` 清空，否则凌晨睡醒打开 `/sleep` 时昨晚存的胶囊会被跨天逻辑直接吞掉。
2. `validation.ts` 的 `isBedtimeOnTime` 建议保留原签名与默认值以兼容既有单测；新增纯函数 `evaluateBedtimeMomentum(bedtimeHHmm, targetBedtimeHHmm, recentCalendarDays)` 计算 `baselineBedtimeHHmm`、`adaptiveWindowHHmm`、`shiftedEarlierMin` 与 `momentumStatus`，把「比近 7 天中位入睡时间提前 >= 15 分钟」定义为 `shifted_earlier`。注意：`isEarlySleep` 继续只在 `on_target` 时为 `true`（或保持 `isBedtimeOnTime` 判定），以确保 `verify-sleep-app.mjs` 全部旧断言稳定通过，而前端日历和文案优先读取 `momentumStatus` 展示「前移进步」。
3. `seed.ts` 在示例数据 `createInitialSleepAppState` 中补齐近 6 天历史里的 `morningFeeling`（早睡/前移夜标记 `"fresh"`，凌晨 `01:40` 夜标记 `"groggy"`）及 `latestDay` 的一条待拆封 `morningCapsuleLabel`，让新访客首屏不用手动模拟就能看到个人实证账本与胶囊的真实工作方式；同时保持 `createFreshSleepAppState`（`startFresh: true`）在清空后 `calendarDays: []`、`ddlItems: []` 不变。

### 3.4 API 端点模式（向后兼容现有 `verify-sleep-app.mjs`）

所有接口继续沿用 `resolveVisitorContext` + `attachVisitorCookie`，返回 `{ ok: true, state, notifications, ... }`。

1. **`POST /api/sleep-app/winddown`**（保留原 `"complete" | "experience" | "snooze_10m"` 全部行为）
   - 新增 `action: "grant_play_20m"`（可选 `durationMin?: number`，默认 `20`，边界 `10-30`）：
     - 写入 `tonightPlan.playWindow = { durationMin, startedAt, endsAt, status: "active" }`，同时写入 `tonightPlan.snoozedUntil = endsAt` 以兼容依赖 `snoozedUntil` 的旧状态判断。
     - 返回 `{ ok: true, playWindow, snoozed: true, snoozedUntil: endsAt, message: "这 20 分钟纯玩时间归你，不赶进度、不扣分，到点再轻轻叫你。", state, notifications }`。
   - 新增 `action: "set_capsule"`（或允许在 `"complete"` / `"grant_play_20m"` 请求体中附带 `capsule?: { id?: string; label: string; category?: "media" | "food" | "rest" | "custom" }`，支持一次请求同时存胶囊 + 推进状态）：
     - 清洗 `label` 长度 `<= 28`，校验 `findSleepAppGuardrailViolations(label)`，拒绝含 `U+00B7` 或违规词。
   - 新增 `action: "complete_breath"`（可选 `durationSec?: number`，默认 `15`）：
     - 写入 `tonightPlan.breathCompletedAt = now.toISOString()`；若同时传 `alsoComplete: true`，直接完成今晚记录。
   - 增强 `"complete"` 与 `"experience"`：
     - 自动调用 `evaluateBedtimeMomentum` 写入 `shiftedEarlierMin` 和 `momentumStatus`。
     - 若 `action === "experience"` 且未选 `blocker`，返回文案必须固定包含 `我们又积累了一次经验`；`statusNote` 继续严格通过 `buildCalendarCellStatus` 生成（`"已完成"` 或 `"我们又积累了一次经验"`）。

2. **`POST /api/sleep-app/morning`**（新端点，专职晨起 1 秒体感与拆封胶囊）
   - `body: { action: "log_feeling", feeling: "fresh" | "okay" | "groggy", date?: string }`：
     - 更新对应日期（默认 `latestWakeEvent.date`）的 `calendarDays` 记录及 `latestWakeEvent.morningFeeling`，并重算 `notifications.personalEvidence`。
   - `body: { action: "open_capsule", date?: string }`：
     - 将昨日 `morningCapsuleOpened` / `yesterdayCapsuleOpened` 设为 `true`，返回轻量确认语（例如 `昨晚存下的快乐已拆封，早安`）。
   - 同时在 `POST /api/sleep-app/wearables/ingest` 中支持可选参数 `morningFeeling`（向后兼容不传时的行为）。

3. **`POST /api/sleep-app/plan`**（现有端点扩展）
   - 允许可选传入 `capsule?: { id?: string; label: string; category?: ... }`，方便用户白天就顺手选好明早想拆的小确幸，不新增多余网络请求。

### 3.5 文案红线与自动校验扩展

1. **铁律保留**：
   - 未完成睡前小动作固定提示：`我们又积累了一次经验`（`buildCalendarCellStatus`、`SplashCalendarGate`、`NotificationFlowDrawer`、`winddown/route.ts` 保持完全一致）。
   - 睡前陪伴主标题保留兼容：`我们一起来完成今晚最后的收尾动作吧`（`buildBedtimeCompanionCopy` 保持 `title` 一致，通过 `verify-sleep-app.mjs` 断言）。
   - 零 `U+00B7` 中点字符。
2. **扩充 `validation.ts` 中 `BANNED_SLEEP_COPY_TERMS`**：
   在现有 11 个禁用词基础上，建议增补以下反自律/反说教/反游戏化红线词：
   - `自律打卡`、`克服惰性`、`惩罚`、`扣分`、`排行榜`、`宠物`、`金币`、`经验值`、`建议您`、`为您推荐`、`帮你优化`。
3. **正向文案腔调标准（写给 `l1-loop-builder` 的直接替换表）**：
   - 替换旧版 `给你留了 10 分钟缓冲，慢慢把最后一点事收尾就好` -> `这 20 分钟纯玩时间归你，不催不扣分，到点再叫你`
   - 替换旧版 `早睡标绿，晚睡标红，每晚尝试都算数` -> `早睡标绿，比平时提前也算赢，每晚尝试都算数`
   - 替换旧版 `晚睡 - 入睡 00:35`（当近期基线为 `01:20` 时）-> `比近期早了 45 分钟 - 入睡 00:35`
   - 呼吸减速带提示：不写 `冥想疗愈助眠`，只写短白话：`先跟着慢呼气 15 秒，让脑子先下班（随时可跳过）`
   - 个人体感账本句式：只列事实数字，不加指导词。例如：`你最近自己点的清醒比例：00:55 前睡 3/4 晚清爽，01:15 后睡 0/3 晚清爽`。
