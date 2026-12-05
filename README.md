# 夜泊 Night Harbor

**面向上海交通大学同学的科学睡眠、24 小时昼夜节律与 DDL 减压伴侣 PWA（完整 25 版本演进归档：`v0.1.0` → `v2.5.0`）**

- **GitHub 公开仓库**：https://github.com/San-Y108/sjtu-night-harbor （全部代码、23 份调研/验收文档与历史标签）
- **最新线上正式版（`v2.5.0`，免登录直开）**：
  - 默认入口（白天探索态 / `22:30` 自动切极简）：https://sjtu-harbor-v25.vercel.app （主域名：https://web-inky-eta-97.vercel.app）
  - 完整探索态：https://sjtu-harbor-v25.vercel.app/?density=studio
  - 深夜 3 步极简态：https://sjtu-harbor-v25.vercel.app/?density=zen
  - 4 周校园科研试点版：https://sjtu-harbor-v25.vercel.app/?pilot=1

---

## 一、 核心产品定位与差异化护城河

针对交大学生熬夜的三类真实诱因（**报复性熬夜**、**DDL 悬而未决不敢睡**、**睡前停不下刷手机**），夜泊避免传统睡眠 App 在第一晚赶 DDL 后即“连续记录清零 / 建筑倒塌”导致的 3–7 天流失悬崖（见 [02-social-competitor-research.md](docs/02-social-competitor-research.md)）：

1. **反内疚昼夜节律引擎**：用 24 小时精力与褪黑素曲线、5 小时咖啡因半衰期衰变预测、7 天习惯实验台、14 天 DDL 风险热力图与考前 Sleep Banking（提前蓄水），取代羞辱式打卡扣分。
2. **校园未竟任务停泊闭环**：支持 SJTU Canvas (`oc.sjtu.edu.cn`) API Token、`.ics` 日历订阅以及 Mac 本机 Dela SQLite 严格只读接入（4 张白名单表），在睡前 15 秒写下明早第一步并匹配次日早八/课间空档，消除夜间任务反刍。
3. **双密度自适配体验（`Full Studio` ↔ `Bedtime Zen`）**：白天展现完整精力曲线、What-If 模拟器、确定性睡眠教练与 7d/14d 对比；夜间 `22:30` 自动（或手动）收敛至最多 3 步的轻柔泊岸流程。
4. **双语、双主题与隐私隔离**：全站支持 **简体中文 / English** 与 **暗夜黑 (`#090B12`) / Claude 暖纸白 (`#FAF9F5`)** SSR Cookie 持久化；Canvas Token 仅存浏览器 `localStorage`（`nh_sjtu_canvas_token`）并通过请求头瞬态转发，不写服务端；`BPS-9 / WSPS-6 / ISI-3` 科研量表严格隔离于 `?pilot=1`。

---

## 二、 7 个免登录在线实测对比入口（可直接发队友投票）

> 已关闭 Vercel SSO 登录保护，以下 7 个不同阶段的在线独立部署全部可直接打开并排对比：

| 对比路线 | 在线体验网址（`200 OK`） | 界面形态与核心看点 | 对应演进阶段 |
|---|---|---|---|
| **1. 终版三层渐进集大成版（主力推荐）** | 完整：https://sjtu-harbor-v25.vercel.app/?density=studio <br> 极简：https://sjtu-harbor-v25.vercel.app/?density=zen <br> 试点：https://sjtu-harbor-v25.vercel.app/?pilot=1 | 白天完整精力曲线 + 14 天热力图 + 午睡倒计时 + 睡眠教练，次要功能收纳进「校园工具箱」抽屉；支持中英与暗夜/暖纸白。 | `#25 v2.5.0` |
| **2. 功能全平铺对照版** | https://sjtu-harbor-v10.vercel.app/?density=studio | 将咖啡因半衰期、What-If 推演、7 天实验台与 Canvas Token 直连卡片直接摊在主屏，未收入抽屉，适合对比“信息密度阈值”。 | `#10 v1.0.0` |
| **3. 清爽双语 + 暖白轻量版** | https://sjtu-harbor-v05.vercel.app | 保留 24h 曲线 + 7 天洞察 + 4 张核心行动卡，刚加入中英切换与暖纸白主题，无额外计算器工具。 | `#05 v0.5.0` |
| **4. 曲线基线起步版** | https://sjtu-harbor-v04.vercel.app | 纯中文暗夜 24h 昼夜精力曲线与 3 枚状态卡（睡眠债 / 建议泊岸 / 待停靠 DDL），无双主题切换。 | `#04 v0.4.0` |
| **5. 呼吸光球极端极简版** | https://sjtu-harbor-minimal.vercel.app | 砍掉全部图表与卡片，全屏只保留居中发光呼吸球、3 项时段文字切换与「开始今夜泊岸」主按钮。 | `#03 v0.3.0` (UI v3) |
| **6. 星空圆环睡眠表盘版** | https://sjtu-harbor-v2.vercel.app | 无精力曲线；主体为 24h 睡眠圆弧表盘 + 15 分钟无负罪倒计时环 + 当晚 DDL 卸载卡片。 | `#02 v0.2.0` (UI v2) |
| **7. 初代单栏清单雏形版** | https://sjtu-harbor-v1.vercel.app | 窄屏单栏直接呈现今夜卡点、15m 计时条与 4 Tab 底部导航，用于对照早期基础形态。 | `#01 v0.1.0` (UI v1) |

---

## 三、 完整 25 个版本全景演进总表（`#01 v0.1.0` → `#25 v2.5.0`）

> `#01`–`#03` 为建库打 Tag 前的三代完整原型（已完整记录于调研/验收报告并保留独立 Vercel 线上预览）；`#04`–`#25` 为独立提交与 Git Tag 归档（`v0.4.0`–`v2.5.0`）。

| 序号 | 版本 | Git Tag / 来源 | 里程碑主题 | 关键功能演进与产品决策说明 | 验收证据与在线预览 / 文档索引 |
|---|---|---|---|---|---|
| **01** | `v0.1.0` | 早期原型 UI v1 | **单栏 MVP 闭环** | 确立核心 4 步闭环：卡点归因、15 分钟无负罪倒计时、DDL 明早第一步停靠、10 秒晨间校准、Canvas `.ics` 与 Apple Health Webhook 入口。 | [docs/09](docs/09-phase2-verification-report.md)（8/8 API 套件）；线上：https://sjtu-harbor-v1.vercel.app |
| **02** | `v0.2.0` | 早期原型 UI v2 | **星空圆环视觉重塑** | 升级暮夜星空渐变背景、玻璃拟态卡片、24h 睡眠圆弧表盘与渐进停靠环，明确去 `#EF4444` 红色零羞辱红线；补齐 Vercel Serverless 多访客 Cookie 隔离与 Dela 只读桥接。 | [docs/10](docs/10-dela-integration-verification.md) · [docs/11](docs/11-ui-v2-and-vercel-verification.md)（9/9 API 套件）；线上：https://sjtu-harbor-v2.vercel.app |
| **03** | `v0.3.0` | 早期原型 UI v3 | **极端组件减法避风港** | 执行 [docs/12](docs/12-ui-minimalism-audit.md) 减法审计：组件代码由 15 文件 3,808 行缩减至 9 文件 2,662 行（-30.1%），改为呼吸光球单屏，验证极简极限。 | [docs/12](docs/12-ui-minimalism-audit.md) · [docs/14](docs/14-ui-v3-verification-report.md)（10/10 API 套件）；线上：https://sjtu-harbor-minimal.vercel.app |
| **04** | `v0.4.0` | `v0.4.0` (`3fc6989`) | **UI v4 精力曲线基线** | 根据“需呈现更多个人数据与精力曲线”反馈重构：恢复 24h 昼夜精力与褪黑素曲线、7 天交大示例数据、3 Tab 悬浮导航、Dela 只读联动与 `?uid=` 快捷指令隔离，15 条路由。 | [docs/15](docs/15-ui-v4-verification-report.md)（10/10 API 套件）；线上：https://sjtu-harbor-v04.vercel.app |
| **05** | `v0.5.0` | `v0.5.0` (`2c488f2`) | **中英双语 & 暗夜/暖纸白双主题** | 实现全站 ZH/EN 切换、Night Obsidian 暗夜 (`#090B12`) 与 Claude 暖纸白 (`#FAF9F5`) CSS 变量主题，接入 `nh_locale` / `nh_theme` SSR Cookie 持久化。 | 11/11 API 套件 + 双主题浏览器 QA；线上：https://sjtu-harbor-v05.vercel.app |
| **06** | `v0.6.0` | `v0.6.0` (`53aefda`) | **Borbély 咖啡因衰变 & What-If 推演** | 上线 `/api/caffeine` 5 小时咖啡因半衰期虚线曲线、就寝/咖啡因 What-If 交互模拟、课间空档智能小睡推荐与 90 分钟恢复周期测算，`notranslate` 水合修复。 | [docs/16](docs/16-deep-exploration-roadmap.md)（12/12 API 套件，16 路由） |
| **07** | `v0.7.0` | `v0.7.0` (`b2b9eb3`) | **学业-睡眠日程桥接 & 助眠声景** | 新增按精力峰值自动排期的明日 DDL 时间块（`/api/planner/blocks`）、4 通道 WebAudio 程序化混音台、2-1-6 生理叹息呼吸引导与 32 张双语睡前思维漫游卡。 | [docs/16](docs/16-deep-exploration-roadmap.md) · [docs/17](docs/17-deep-exploration-wave2.md)（13/13 API 套件） |
| **08** | `v0.8.0` | `v0.8.0` (`c68ef0c`) | **习惯实验室、症状雷达 & 3 类交大画像** | 上线 7 天习惯实验台（`/api/experiments`）、7 种生活习惯标签归因、温和症状雷达、周末作息漂移防护、3 套交大角色预设与 15 秒语音卸载。 | [docs/17](docs/17-deep-exploration-wave2.md)（14/14 API 套件，18 路由） |
| **09** | `v0.9.0` | `v0.9.0` (`2df2da8`) | **探索版 / 极简睡前双密度 & 周报故事** | 引入 `Full Studio` ↔ `Bedtime Zen`（`nh_density` Cookie，`22:30` 自动进入 ≤3 控件极简护航）与支持 SVG / 2× PNG 导出的周报故事卡片。 | [docs/17](docs/17-deep-exploration-wave2.md)（15/15 API 套件，`390×844` 零溢出） |
| **10** | `v1.0.0` | `v1.0.0` (`4826564`) | **SJTU Canvas API Token 直连代理** | 上线锁定 `oc.sjtu.edu.cn` 的无状态 Canvas Bearer Token 同步代理（`Link` 自动分页、单课 `401/403` 跳过、`502` 回退 `.ics`），Token 仅存浏览器 `localStorage`，不落盘。 | [docs/03](docs/03-tech-feasibility-canvas-wearables.md) · [docs/18](docs/18-deep-exploration-wave3.md)（16/16 套件）；线上：https://sjtu-harbor-v10.vercel.app |
| **11** | `v1.1.0` | `v1.1.0` (`ce3b443`) | **期末锚点模式、光照锚点 & 宿舍公约** | 新增期末周锚点模式（`4.5h`/`6.0h` 急救窗口 + 预防性小睡）、早间 10m 日照与睡前 90m 调暗提示、宿舍静音模式与微信友好版交大宿舍作息公约卡。 | [docs/18](docs/18-deep-exploration-wave3.md)（17/17 API 套件） |
| **12** | `v1.2.0` | `v1.2.0` (`ecdec2b`) | **确定性睡眠教练 & 全量数据可迁移** | 上线零外部 LLM Key 的数据引用式睡眠教练（`/api/coach/ask`）、结构校验 JSON 全量备份/恢复与 `ios-kit` 快捷指令 #3/#4。 | [docs/18](docs/18-deep-exploration-wave3.md) · [docs/08](docs/08-iphone-shortcuts-and-canvas-guide.md)（18/18 API 套件，7/7 iOS 冒烟） |
| **13** | `v1.3.0` | `v1.3.0` (`c00abab`) | **`?pilot=1` 科研量表电池 & A11y 加固** | 将 `BPS-9 / WSPS-6 / ISI-3` 验证量表严格隔离于 `?pilot=1`（含 CSV 导出一致性校验）；所有弹窗支持 `Escape` 关闭与 `:focus-visible` 键盘焦点高亮。 | [docs/06](docs/06-pilot-validation-kit.md)（19/19 API 套件，4 矩阵 Playwright QA） |
| **14** | `v1.4.0` | `v1.4.0` (`44334f4`) | **45 秒昼夜节律问卷 & 进食/运动窗** | 新增 5 题快速作息时型测验，动态平移 24h Borbély 精力曲线（`-60m..+75m`），并计算最佳运动窗与晚餐截止线胶囊提示。 | [docs/19](docs/19-deep-exploration-wave4.md)（20/20 API 套件，22 路由） |
| **15** | `v1.5.0` | `v1.5.0` (`2d73b57`) | **14 天 DDL 热力图 & 提前蓄水睡眠** | 聚合未来 14 天 Canvas/Dela DDL 与早八课表负荷生成 `2×7` 睡眠风险雷达，命中高压簇前自动触发 `+30m/+45m` Sleep Banking 建议；修复移动端 Bento 横向溢出。 | [docs/19](docs/19-deep-exploration-wave4.md)（21/21 API 套件） |
| **16** | `v1.6.0` | `v1.6.0` (`a023e63`) | **可定制睡前 3 步流 & `Today` 一键同步** | 支持自选顺序的 3 步顺序执行极简夜泊流、个性化 `winddown.ics` 清单生成，并在今日主页增加一键 `↻ Sync` Canvas 刷新条。 | [docs/19](docs/19-deep-exploration-wave4.md)（22/22 API 套件） |
| **17** | `v1.7.0` | `v1.7.0` (`798b178`) | **7d vs 14d 基线进步对比透镜** | 新增早期基线与近期状态对比卡片（支持 `7D / 14D` 切换），用非羞辱文案呈现入睡提前分钟数、护住睡眠时长与节律稳定度变化。 | [docs/19](docs/19-deep-exploration-wave4.md)（23/23 API 套件） |
| **18** | `v1.8.0` | `v1.8.0` (`0e4ba73`) | **实时 `20m/26m/90m` 小睡与咖啡午睡计时** | 新增带 15:30 防护的 Coffee Nap / NASA Nap / 90m 周期 SVG 倒计时环，完成后自动打标 `"afternoon_nap"` 并实时抬升下午精力曲线恢复值。 | [docs/19b](docs/19b-deep-exploration-wave5.md)（24/24 API 套件，23 路由） |
| **19** | `v1.9.0` | `v1.9.0` (`96e64a7`) | **隐私安全结案海报、PWA v2 & 环境诊断** | 上线不含作业隐私标题的 `"Tonight Docked"` SVG/PNG 打卡海报、不缓存认证 Cookie 的 `sw.js` v2、只读 `/api/health` 探针与 [ios-kit/doctor.sh](ios-kit/doctor.sh)。 | [docs/19b](docs/19b-deep-exploration-wave5.md)（25/25 API 套件，24 路由） |
| **20** | `v2.0.0` | `v2.0.0` (`9b08c3e`) | **收拢减法：三层渐进信息架构终成型** | 引入 Tier-2 [ToolkitSheet.tsx](web/src/components/ToolkitSheet.tsx) 校园工具箱抽屉收敛 What-If、实验台、睡眠银行、宿舍公约等次级工具，大幅释放 `Today` 首屏呼吸感；修复移动端多处视觉拥挤与 `?uid=` 脚本回归。 | [docs/19b](docs/19b-deep-exploration-wave5.md)（25/25 API 套件 + 4 矩阵 Playwright QA） |
| **21** | `v2.1.0` | `v2.1.0` (`b3d8015`) | **30 秒导览 & Obsidian/Notion 周报导出** | 新增用户主动触发的 30 秒新生引导卡片及支持一键复制/下载的脱敏 Markdown 周报导出（`/api/export/weekly-markdown`）。 | 26/26 API 套件（25 路由） |
| **22** | `v2.2.0` | `v2.2.0` (`4d5a55d`) | **零记录空态加固、打印 PDF 样式 & WCAG 审计** | 加固新用户/清空示例后的零日志空态（虚线参考基线、6 类零数据教练问答保护）；新增 `@media print` 与全量双主题对比度审计（主字对比度 `>= 15.96:1`）。 | 27/27 API 套件 |
| **23** | `v2.3.0` | `v2.3.0` (`937d12f`) | **桌面键盘快捷键、打印周报 & 全生命周期 E2E** | 增加桌面快捷键（`1/2/3/Z/T/Esc`）、1 键 `Print / PDF` 周报输出，并用 Suite 28 串测完整学生一天闭环与无损 `replace` 导入往返。 | 28/28 API 套件 + 桌面 `1280×800` QA |
| **24** | `v2.4.0` | `v2.4.0` (`023cbb5`) | **Canvas Token 非破坏性 `dryRun` 测活 & 总编年史** | 支持 `POST /api/canvas/sync` `{ dryRun: true }` 仅测活 `oc.sjtu.edu.cn` 连通性而不覆盖现有数据，完成 [docs/20](docs/20-product-evolution-chronicle.md) 编年史汇总。 | [docs/20](docs/20-product-evolution-chronicle.md)（29/29 API 套件） |
| **25** | `v2.5.0` | `v2.5.0` (`ad69dad`) | **一键同学分享矩阵 & 30/30 全栈终验封版** | 新增 `ShareAppSheet.tsx`（含 Demo / Zen / Pilot 快捷链接与微信邀测话术复制）、`/api/health` 升级 `2.5.0` (`suitesCount: 30`) 与 PWA Manifest SSR 终验。 | 30/30 API + 7/7 iOS + 4 矩阵 Playwright 全绿；线上：https://sjtu-harbor-v25.vercel.app |

---

## 四、 全量文档导航（23 份调研、设计与验收档案）

- **前期调研与产品定义**：[01 学术文献机制综述](docs/01-academic-research.md) · [02 社媒与竞品拆解](docs/02-social-competitor-research.md) · [03 Canvas 与穿戴可行性](docs/03-tech-feasibility-canvas-wearables.md) · [04 需求澄清与路线图](docs/04-requirements-clarification-and-roadmap.md) · [05 锁定版 PRD](docs/05-prd-v1-locked.md) · [06 校园试点验证套件](docs/06-pilot-validation-kit.md) · [07 UI 设计系统](docs/07-ui-design-system.md) · [08 Mac+iPhone 上手指南](docs/08-iphone-shortcuts-and-canvas-guide.md)
- **阶段验收与减法审计**：[00 Phase-1 验收](docs/00-verification-report.md) · [09 Phase-2 验收](docs/09-phase2-verification-report.md) · [10 Dela 只读联动验收](docs/10-dela-integration-verification.md) · [11 UI v2 与 Vercel 验收](docs/11-ui-v2-and-vercel-verification.md) · [12 UI 极简减法审计](docs/12-ui-minimalism-audit.md) · [13 产品留存与可用性审计](docs/13-product-optimization-audit.md) · [14 UI v3 验收](docs/14-ui-v3-verification-report.md) · [15 UI v4 验收](docs/15-ui-v4-verification-report.md)
- **4 小时连续探索演进**：[16 第一波路线图](docs/16-deep-exploration-roadmap.md) · [17 第二波探索](docs/17-deep-exploration-wave2.md) · [18 第三波探索](docs/18-deep-exploration-wave3.md) · [19 第四波探索](docs/19-deep-exploration-wave4.md) · [19b 第五波封装](docs/19b-deep-exploration-wave5.md) · [20 演进总编年史](docs/20-product-evolution-chronicle.md) · [Evolution Log](docs/evolution-log.md)

---

## 五、 仓库结构与本地快速启动

- `web/` — Next.js 16 (App Router + TypeScript + Tailwind CSS v4) Mobile-First PWA（含 `scripts/verify-api.mjs` 30 项全栈集成测试）
- `ios-kit/` — Mac + iPhone 局域网二维码预览（`start-iphone-preview.sh`）、环境体检（`doctor.sh`）、快捷指令冒烟测试（`test-shortcut-webhook.sh`）与只读 Dela 同步脚本（`sync-from-dela.sh`）
- `docs/` — 上述全部 23 份科研依据、设计与验收档案

```bash
# 本地启动 Mac + iPhone 同屏预览（自动打印局域网二维码）
./ios-kit/start-iphone-preview.sh

# 本地运行全量 30 项 API 集成测试
cd web && pnpm lint && pnpm build && node scripts/verify-api.mjs

# 任意切换到历史版本源码对照体验（例如 v0.5.0 / v1.0.0 / v1.8.0）
git checkout v1.8.0 && cd web && pnpm dev
```
