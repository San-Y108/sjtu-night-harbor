# 校园连接 · 1.6.2-cn

更新日期：2026-12-10，Asia/Shanghai。

## 早八与数据分工

学在交大固定GET和上一版校历适配保留，详见 `CAMPUS_INTEGRATIONS-1.6.1.md`。`EarlyClasses` 在合并、迁移时只保留上海时区08:00课程及第一节开始的周次规则。非早八课表不持久化。`early-classes.ts` 只向「今晚」提供下一日的早八；`campus-todos.ts` 和 `ReminderPlan.agenda/build` 排除全部课程。早八只补充已启用的睡前通知正文，没有新增课程闹钟。考试、预约、作业仍在原待办页。官方来源错误不清空旧数据；确认完整课表没有早八时可清理对应学期旧早八。

## 学习通已登录但被校验拦住

用户的具体提示来自旧版 `userLogin4Uname.do` 的单一前置门槛。本版将它降为兼容探测：本人网页版课程与签名作业有可识别结果时，不要求该旧探测必须返回true。没有实际课程数据和已验证身份时，仍不会将空cookie或登录HTML作为连接成功。

读取顺序：

1. `https://i.chaoxing.com/base`，识别已登录本人页面及学校fid。
2. GET `https://mooc2-ans.chaoxing.com/mooc2-ans/visit/courselistdata`：courseType=1、courseTeacherid=0、courseOrderBy=0，只有页面提供fid时传courseFid。无课程/结构错误时按身份与返回结果尝试移动版 `https://mooc1-api.chaoxing.com/mycourse/backclazzdata?view=json&mcode=`；旧SSO探测仅辅助判断无课程场景。
3. 逐课GET `https://mooc1.chaoxing.com/visit/stucoursemiddle`，提取workEnc、enc、openc；GET `/mooc2/work/list` 的enc使用workEnc，stuenc使用课程enc。兼容移动列表路径沿用，失败不误报零作业成功。
4. 未完成作业缺截止时间时尝试读取列表返回的详情链接，最多150次；不提交表单或改变作业状态。没有完整年份/时间戳的不猜日期。列表raw签名参数不二次URL解码；完整编码的data链接仅解码一次。保存前移除签名链接。
5. 网页列表备用入口：`https://mooc1-api.chaoxing.com/mooc-ans/mooc2/work/all-task`。用户主动点击读取，且当前URL在固定作业列表白名单时，`ChaoxingPageScript` 只复制已加载的li[data]作业行与文本；不读取登录表单或输入框。当前列表是部分快照，不将未显示条目标记为来源删除。

`CampusCookies` 从同一WebView按固定域名/路径采集读取会话，`CampusHttp` 使用实际User-Agent并处理正常Set-Cookie续期/失效。跨域跳转不转发另一域名会话，原生网络仅限固定来源；人工验证要求不绕过。成功后更新Keystore加密读取会话，不写入记录云备份。

课程识别、动态作业签名流程参考公开客户端自身实现（仅协议和字段，未复制项目代码）：https://github.com/DanMo661/xuexitong-cli 。本次查阅快照commit `74b843ad4a3439a6ee5ba33f6a3288d9be6ed990`。此适配不是学习通正式开放平台授权。

## 验收边界

已测试：真实构建、同发布证书、旧记录整理、早八的前一晚/跨日/关闭提示/隐藏取消、课程不进入待办和小部件、合成HTTPS课程及签名作业读取、旧SSO返回false时有效网页仍可读、真实传输Set-Cookie续期、cookie路径/域名和失效隔离、当前列表导入及签名移除、登录HTML和未知结构不能伪装成功、360/393px纸白/夜间UI、原有待办行为和学校读取脚本。

未测试：本版在用户小米17 Pro安装后的官方登录及真实学习通作业导入、长期后台会话/通知实际送达、真实小米睡眠/坚果云账号。此前2026-12-09学校真实网页核验只作为既有接口依据，本次没有再次读取用户学校账号。
