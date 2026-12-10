package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Parser and order-status classifier for SJTU sports venue reservations (sports.sjtu.edu.cn).
 */
final class VenueData {

    static final String[] LABELS = {
            "待支付", "预订成功", "已取消", "申诉中", "申诉成功", "申诉失败",
            "已爽约", "已使用", "支付超时取消", "已确认待支付", "爽约申诉中", "爽约申诉失败",
            "爽约申诉成功", "取消订单退款中", "申诉成功退款中", "超时取消退款中",
            "预订成功（差额退款中）", "退款失败", "已使用（差额退款中）", "已签退",
            "未签退", "超时签退", "系统取消退款中", "系统取消"
    };

    private VenueData() {
    }

    static void classify(JSONObject e) throws JSONException {
        String s = CampusData.safeStr(e, "sourceStatus");
        String label = s;
        if (s.matches("\\d+")) {
            int n = Integer.parseInt(s);
            label = (n >= 0 && n < LABELS.length) ? LABELS[n] : (n == 99 ? "已过期" : "状态待核对");
        }
        e.put("sourceStatusLabel", label);
        if (s.matches("\\d+") && !"1".equals(s) && !"16".equals(s)) {
            e.put("status", "cancelled");
        } else if (!s.startsWith("预订成功")
                && s.matches(".*(取消|退款|已退|关闭|作废|已签退|已使用|已过期|已爽约).*")) {
            e.put("status", "cancelled");
        }
    }

    static CampusData.Batch parse(JSONArray rows) throws JSONException {
        CampusData.Batch b = new CampusData.Batch(CampusData.SOURCE_VENUE);
        if (rows == null) {
            return b;
        }
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) {
                continue;
            }
            String order = CampusData.text(row, "pOrderid", "id", "orderId");
            String name = CampusData.text(row, "venuename", "venueName", "venName");
            if (order.isEmpty()) {
                b.partial = true;
                b.warnings.add("有预约缺少订单标识");
                continue;
            }
            String status = CampusData.text(
                    row,
                    "orderStateName",
                    "orderstateName",
                    "statusName",
                    "stateName",
                    "orderstateid",
                    "orderStateId");
            JSONArray spaces = row.optJSONArray("spaces");
            if (spaces == null || spaces.length() == 0) {
                spaces = new JSONArray();
                String detail = CampusData.text(row, "spaceInfo");
                Matcher times = Pattern.compile(
                        "(\\d{1,2}:\\d{2})(?::\\d{2})?\\s*[-—~～至]\\s*(\\d{1,2}:\\d{2})(?::\\d{2})?")
                        .matcher(detail);
                while (times.find()) {
                    spaces.put(new JSONObject()
                            .put("scheduleTime", times.group(1) + "-" + times.group(2))
                            .put("scheduleDate", CampusData.text(row, "scDate", "scheduleDate")));
                }
                if (spaces.length() == 0) {
                    spaces.put(row);
                }
            }
            for (int j = 0; j < spaces.length(); j++) {
                JSONObject s = spaces.getJSONObject(j);
                String day = CampusData.text(s, "scheduleDate", "scDate");
                if (day.isEmpty()) {
                    day = CampusData.text(row, "scDate", "scheduleDate");
                }
                String time = CampusData.text(s, "scheduleTime", "time", "timeAppointment");
                if (time.isEmpty()) {
                    String start = CampusData.text(s, "startTime");
                    String end = CampusData.text(s, "endTime");
                    if (!start.isEmpty() && !end.isEmpty()) {
                        time = start + "-" + end;
                    }
                }
                String field = CampusData.text(s, "subSitename", "fieldName");
                String title = field.isEmpty() ? name : (name + " " + field);
                JSONObject e = CampusData.event(
                        "venue-" + CampusData.id(order + "|" + CampusData.text(s, "scheduleId", "subSiteId") + "|" + j),
                        CampusData.SOURCE_VENUE,
                        "venue",
                        title,
                        CampusData.text(row, "venueAddress", "venueAddr", "spaceInfo"));
                e.put("sourceId", order)
                        .put("sourceStatus", status)
                        .put("status", "needs_confirmation");
                CampusData.setTime(e, day + " " + time);
                classify(e);
                b.events.put(e);
            }
        }
        return b;
    }
}
