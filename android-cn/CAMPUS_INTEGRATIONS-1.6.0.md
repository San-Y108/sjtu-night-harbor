# 校园连接实现说明 · 1.6.0-cn

核验日期：2026-12-09，北京时间。已实现网页会话读取与本地合并，未获正式第三方应用授权，未使用用户真实账号验收。产品上只有一张待办列表；内部保留起止时间供通知和桌面小部件使用。

| 来源 | 固定读取入口 | 要点 |
| --- | --- | --- |
| 校本部课表 | POST `https://i.sjtu.edu.cn/kbcx/xskbcx_cxXsgrkb.html?gnmkdm=N2151` | xnm、xqm、kzlx=ck；kbList 的课程、星期、周次、节次、教室 |
| 校本部考试 | POST `https://i.sjtu.edu.cn/kwgl/kscx_cxXsksxxIndex.html?doType=query&gnmkdm=N358105` | xnm、xqm、queryModel；items 考试起止时间、地点 |
| 已有场馆预约 | GET `https://sports.sjtu.edu.cn/venue/personal/personalOrderlist?pageNo=1&pageSize=50` | records、pOrderid、spaces、scheduleDate、scheduleTime；数字状态需用户确认 |
| 学习通 | GET `https://sso.chaoxing.com/apis/login/userLogin4Uname.do`，`https://mooc1-api.chaoxing.com/mycourse/backclazzdata?view=json&mcode=&rss=1` | 必须 result=true，再读取本人课程 |
| 学习通作业 | GET `https://mooc1.chaoxing.com/visit/stucoursemiddle` → `/mooc2/work/list`；备用 `https://mooc1-api.chaoxing.com/work/task-list` | 作业页用 workEnc，stuenc 使用课程 enc；按需只读作业详情确认截止时间 |

网页登录使用 `i.sjtu.edu.cn/jaccountlogin`、`sports.sjtu.edu.cn/pc/` 和 `passport2.chaoxing.com/login`。仅允许学校和学习通 HTTPS 域内导航；独立 Activity 不提供 JavascriptInterface。程序没有代答、签到、提交作业、场馆预订、付款或取消请求。

## 规则与边界

- 教学第1周周一必须由用户确认；不从不确定的学年校历猜测日期。内置白天节次来自校本部公开作息资料；晚间提供用户选择18:00或18:30方案。未支持的节次显示待确认，不推算精确时刻。
- 未实现学校临时调课／节假日安排的自动校正。单次事件可本地删除或静音。核心支持用户确认后的 dateOverrides 映射，但尚无编辑该映射的专用界面。
- 登录成功不以 cookie 非空判断，必须解析服务返回。401/403、登录重定向、非预期结构均失败，保留旧数据。空响应不自动清空已有日程。
- 场馆不猜数字状态；明确取消／退款文本的预约隐藏。手动确认只在源状态和起止时刻均未改变时保留。
- 学习通只认稳定 workId/data1 等标识；缺少标识的结构按无法识别处理。只认含完整年月日或明确 epoch 的截止时间，不用剩余时间反推来制造精确时间。
- 学习通按课程容错；某门读取失败不等于该门作业被删除。可确认已读的课程没再返回某旧作业时，只标记来源暂未返回并停止提醒。
- 稳定ID合并保留完成、隐藏、静音、预约确认与当天安排。删除保留内部隐藏标记防止下一次同步重现。本地完成是日程标记，不写回原平台。
- 已结束事件不再当作欠完成任务展示；完成历史留在末尾。普通作业的过期未完成仍可查看。
- 打开/返回App约15分钟节流；可选约每小时系统Job。后台读取不直接发起坚果云上传，返回App后按既有云同步规则核对。
- 手机私有读取会话 Keystore 加密；网页 cookie 使用 WebView 私有存储。会话不进入 records、源代码测试 fixture 或云端日程文件。签名详情URL在存储前移除。
- 停止同步保留记录；不清除官方 WebView cookie。需要退出官方账号时，在官方页面操作退出。停止中的读取使用 generation 防止重新启用该来源。

## 实现位置

`CampusData` 解析、合并、本地动作；`CampusHttp` 固定读取；`CampusSync` 加密会话、前台节流与后台任务；`CampusLoginActivity` 官方网页登录；`CampusConnections` 入口及教学周设置。`campus-todos.ts` 将校园事件映射到原待办视图；`ReminderPlan` 为通知／桌面小部件复用起止时间。

## 公开核验材料

仅参考接口形状与字段；新增 Java/TypeScript 实现独立编写，未复制第三方实现代码。

- SJTUGeek / sjtu-mcp-server，commit `25f6f72a40062ab45bbf5f6f702b8ef9d92702ac`：https://github.com/SJTUGeek/sjtu-mcp-server
- DanMo661 / xuexitong-cli，commit `74b843ad4a3439a6ee5ba33f6a3288d9be6ed990`：https://github.com/DanMo661/xuexitong-cli
- alanmacX / Chaoxing-Assignment-API，commit `e3f2b46b94df6d315c83412e9642a7725127a77f`：https://github.com/alanmacX/Chaoxing-Assignment-API
- 校本部作息资料：https://jwc.sjtu.edu.cn/info/1041/1110.htm ；https://sais.sjtu.edu.cn/yjs_tzgg/382.html
- 教务校历：https://jwc.sjtu.edu.cn/jxxl/bnxlst.htm

真实官方账号读取、学校学期数据差异、验证码、物理手机后台通知和小部件显示均不在这次自动化验收结论内。
