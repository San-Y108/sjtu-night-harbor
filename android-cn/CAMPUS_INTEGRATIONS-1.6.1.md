# 校园连接修复 · 1.6.1-cn

核验日期：2026-12-09，北京时间。用户报告1.6.0教务网和学习通登录后均被「本次跳转未打开」阻止，并提供学在交大真实页面入口。新版本优先使用学在交大，保留教务备用入口；数据仍只显示在同一张待办列表中。

## 已核对的真实入口与只读请求

| 内容 | 实际入口或请求 |
| --- | --- |
| 学在交大首页 | `https://j.sjtu.edu.cn/app/ui/index` |
| 我的课表 | `https://j.sjtu.edu.cn/app/ui/timetable` |
| 我的考试 | `https://j.sjtu.edu.cn/app/ui/exam` |
| 当前学期 | GET `https://j.sjtu.edu.cn/app/stu/school/calendar/info` |
| 整学期课程 | GET `https://j.sjtu.edu.cn/app/stu/lesson/listBySemester?locale=zh&year=2026-2027&semester=1` |
| 逐日校历 | GET `https://j.sjtu.edu.cn/app/stu/school/semester/calendar` |
| 当前学期考试 | GET `https://j.sjtu.edu.cn/app/stu/exam/semester/list?locale=zh&year=2026-2027&semester=1` |

year、semester每次从学校当前学期接口取得，示例参数不写死为2026。不传其他学生 userId；读取当前本人。响应须有 `errno: "0"` 和正确结构。

在用户安全完成官方登录后，已逐项查看本人考试页面、课表页面及上述只读接口。服务器返回8条考试（1条已过去、7条未来）、23段课程安排、154条校历记录。未向源码包或APK预装这些个人记录、课程标识、会话或登录凭据。测试仅使用合成并匿名化的字段示例。

公开前端代码（只参考接口与字段，不复制实现）：

- `https://j.sjtu.edu.cn/app/static/ui/js/app.226d5420.js`
- `https://j.sjtu.edu.cn/app/static/ui/js/exam.4525bfc6.js`
- `https://j.sjtu.edu.cn/app/static/ui/js/timetable.7588c934.js`

## 数据规则

考试 `data` 按考试类型分组，条目含 name、address、day、startTime、endTime。day包含完整年份，跨到次年1月的考试不按当前年份猜测。课表条目含 name、jxbId、lessonClassCode、day、duration、time、suffix。按 time解析教学周，结合 suffix 的单／双周限制。

校历条目含 day、week、weekDay、year、semester、startDay。startDay可能属于第0周；只用明确的 week=1、weekDay=1 记录确定教学第1周，按逐日返回日期展开。已确认的校历日期映射写入本地，避免猜测调休；具体节次钟点继续使用现有节次设置。前端将14压缩显示为13并不能证明第14节的结束时间，本版不据此制造精确时刻；未知节次只显示日期／节次，精确提醒暂关闭。

导入使用现有稳定ID合并、隐藏标记和本地勾选规则，保留删除、完成、静音及排到今天操作。已结束课程／考试不会当成欠完成的待办；已完成历史在末尾。

## 登录与读取修复

- 只在学校／学习通官方域名内，将HTTP导航升级为HTTPS；保留原始编码的回跳参数，不把 `%` 二次转义。没有开启明文流量或忽略SSL错误。
- 允许 jAccount 官方登录页发起已观察到的 `jaccount://login?uuid=…` 登录确认；只接受该来源和登录路由，不执行任意外部Intent。
- 支持官方页面由用户手势触发的新窗口，将其合法导航导回当前登录页。
- 登录后读取优先在当前官方网页的同一会话发起固定请求，避免Cookie复制、路径作用域或浏览器会话差异导致“网页已登录，读取未登录”。此网页没有 JavascriptInterface。Native用evaluateJavascript拿取固定读取结果，未向网页暴露App能力。
- 成功后导出当前来源的读取会话并用Keystore加密保存，j平台会话从 `/app/` 路径采集；后续前台节流／可选后台任务使用同一组固定GET接口。会话不进入云端日程文件。
- 学习通允许官方HTTP登录回跳先升级HTTPS，也支持官方新窗口；手机上的真实登录／作业导入仍待验收。

## 已完成和未完成的验收

已完成：网页登录后实际课表／考试／校历接口核验、适配器解析测试、原生编译和签名、源数据合并与通知规则测试、手机宽度页面回归、当前页面读取脚本的模拟HTTPS测试、回跳策略测试。

尚未完成：新APK在用户小米17 Pro上的安装后导入、长期会话保持／系统Job、真实学习通作业数据、小米睡眠及坚果云账号验收。网页验证不等于安卓真机验收通过。其余连接规则和1.6.0核验依据见 `CAMPUS_INTEGRATIONS-1.6.0.md`。
