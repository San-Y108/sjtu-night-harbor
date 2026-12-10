package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Reads owner courses and assignments from authenticated Chaoxing endpoints.
 */
final class ChaoxingReader {

    private ChaoxingReader() {
    }

    static CampusData.Batch read(CampusHttp http) throws Exception {
        CampusData.Batch batch = new CampusData.Batch(CampusData.SOURCE_CHAOXING);
        boolean baseLogged = false;
        boolean ssoLogged = false;
        String fid = "";
        String courseError = "";

        http.stage("学习通: 正在确认网页版登录状态...");
        try {
            String base = http.get("https://i.chaoxing.com/base");
            ChaoxingData.authorizedHtml(base);
            baseLogged = ChaoxingData.baseLogged(base);
            fid = ChaoxingData.fid(base);
        } catch (Exception ignored) {
            // Fall through to course list probe
        }

        List<JSONObject> courses = null;
        http.stage("学习通: 正在读取我的课程...");
        try {
            String query = CampusHttp.query(CampusHttp.fields(
                    "courseType", "1",
                    "courseTeacherid", "0",
                    "courseOrderBy", "0"));
            if (!fid.isEmpty()) {
                query += "&courseFid=" + fid;
            }
            List<JSONObject> web = ChaoxingData.courses(
                    http.get("https://mooc2-ans.chaoxing.com/mooc2-ans/visit/courselistdata?" + query));
            if (!web.isEmpty() || baseLogged) {
                courses = web;
            }
        } catch (Exception error) {
            courseError = readable(error, "网页版课程暂未读到");
        }

        if (courses == null) {
            try {
                ssoLogged = CampusData.object(
                        http.get("https://sso.chaoxing.com/apis/login/userLogin4Uname.do"))
                        .optBoolean("result", false);
            } catch (Exception ignored) {
                // Ignore legacy SSO probe failure
            }
            try {
                List<JSONObject> mobile = CampusData.chaoxingCourses(CampusData.object(
                        http.get("https://mooc1-api.chaoxing.com/mycourse/backclazzdata?view=json&mcode=")));
                if (!mobile.isEmpty() || baseLogged || ssoLogged) {
                    courses = mobile;
                }
            } catch (Exception error) {
                if (courseError.isEmpty()) {
                    courseError = readable(error, "手机版课程暂未读到");
                }
            }
        }

        if (courses == null) {
            throw new IOException(
                    "学习通: 尚未读到已登录的课程列表。请点「我的课程」看到本人课程后再读取；也可点「我的作业」直接导入当前列表。"
                            + (courseError.isEmpty() ? "" : "(" + courseError + ")"));
        }
        if (courses.size() > 200) {
            throw new IOException("学习通课程数量超出本轮读取范围，请使用「我的作业」导入当前列表。");
        }

        int ok = 0;
        int fail = 0;
        int unknown = 0;
        int details = 0;
        String firstError = "";
        Set<String> seen = new HashSet<>();

        for (int n = 0; n < courses.size(); n++) {
            if (Thread.currentThread().isInterrupted()) {
                throw new IOException("已停止读取学习通。");
            }
            JSONObject course = courses.get(n);
            String courseId = CampusData.safeStr(course, "id");
            String classId = CampusData.safeStr(course, "classId");
            String cpi = CampusData.safeStr(course, "cpi");
            String courseKey = courseId + ":" + classId;
            http.stage("学习通: 正在读取第 " + (n + 1) + " / " + courses.size() + " 门课程的作业...");
            try {
                Map<String, String> params = CampusHttp.fields(
                        "courseid", courseId,
                        "clazzid", classId,
                        "cpi", cpi,
                        "ismooc2", "1",
                        "v", "2");
                String middle = http.get(
                        "https://mooc1.chaoxing.com/visit/stucoursemiddle?" + CampusHttp.query(params));
                ChaoxingData.authorizedHtml(middle);
                String workEnc = CampusData.hidden(middle, "workEnc");
                String enc = CampusData.hidden(middle, "enc");
                String openc = CampusData.hidden(middle, "openc");
                JSONArray items;
                if (!workEnc.isEmpty()) {
                    String list = http.get("https://mooc1.chaoxing.com/mooc2/work/list?" + CampusHttp.query(
                            CampusHttp.fields(
                                    "courseId", courseId,
                                    "classId", classId,
                                    "cpi", cpi,
                                    "ut", "s",
                                    "openc", openc,
                                    "enc", workEnc,
                                    "stuenc", enc,
                                    "t", String.valueOf(System.currentTimeMillis()),
                                    "isdisplaytable", "2")));
                    ChaoxingData.authorizedHtml(list);
                    items = CampusData.assignments(list, course);
                } else {
                    String list = http.get("https://mooc1-api.chaoxing.com/mooc-ans/mooc2/work/task-list?"
                            + CampusHttp.query(CampusHttp.fields(
                                    "courseId", courseId,
                                    "classId", classId,
                                    "cpi", cpi)));
                    ChaoxingData.authorizedHtml(list);
                    items = CampusData.assignments(list, course);
                }
                for (int i = 0; i < items.length(); i++) {
                    JSONObject item = items.getJSONObject(i);
                    String url = CampusData.safeStr(item, "readUrl");
                    if (!item.optBoolean("completed", false)
                            && CampusData.safeStr(item, "dueAt").isEmpty()
                            && !url.isEmpty()
                            && details < 150) {
                        details++;
                        try {
                            String detail = http.get(url);
                            ChaoxingData.authorizedHtml(detail);
                            String due = CampusData.absoluteDeadline(detail);
                            if (!due.isEmpty()) {
                                item.put("dueAt", due).put("timeConfirmed", true);
                            }
                        } catch (Exception ignored) {
                            // Keep item with unconfirmed deadline for manual review
                        }
                    }
                    item.remove("readUrl");
                    if (CampusData.safeStr(item, "dueAt").isEmpty() && !item.optBoolean("completed", false)) {
                        unknown++;
                    }
                    if (seen.add(item.getString("id"))) {
                        batch.events.put(item);
                    }
                }
                ok++;
                batch.successfulCourses.add(courseKey);
            } catch (Exception error) {
                fail++;
                if (firstError.isEmpty()) {
                    firstError = readable(error, "课程作业页面未识别");
                }
            }
        }

        if (fail > 0 && ok == 0) {
            throw new IOException("学习通: 已读到 " + courses.size()
                    + " 门课程，但作业读取未完成: " + firstError
                    + "。请点「我的作业」，在官方列表加载完成后再次读取。");
        }
        if (fail > 0) {
            batch.partial = true;
            batch.warnings.add(fail + " 门课程的作业未读完，原有记录保留(" + firstError + ")");
        }
        if (unknown > 0) {
            batch.warnings.add(unknown + " 项未提供完整截止日期，请在核对列表确认时间");
        }
        return batch;
    }

    private static String readable(Exception e, String fallback) {
        String s = e.getMessage();
        return (s != null && s.matches("(?s).*[\\u4e00-\\u9fff].*")) ? s : fallback;
    }
}
