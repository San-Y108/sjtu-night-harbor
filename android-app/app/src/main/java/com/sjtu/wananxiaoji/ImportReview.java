package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;

/**
 * Owner review gate for imported campus items (exams, venue bookings, Chaoxing tasks),
 * bound to a SHA-256 snapshot key of upstream fields.
 * Unreviewed items are blocked from alarms and widget rows; upstream changes re-lock review.
 */
final class ImportReview {

    private static final List<String> PLACEHOLDER_TITLES = Arrays.asList(
            "作业", "考试", "预约", "场馆预约", "名称未读取"
    );

    private ImportReview() {
    }

    static boolean isImported(JSONObject e) {
        if (e == null || EarlyClasses.isCourse(e)) {
            return false;
        }
        String origin = CampusData.safeStr(e, "origin");
        String kind = CampusData.safeStr(e, "kind");
        String source = CampusData.safeStr(e, "source");
        String campusOrigin = CampusData.safeStr(e, "campusOrigin");
        return "study_exams".equals(origin)
                || "exams".equals(origin)
                || "venue".equals(origin)
                || "venues".equals(origin)
                || "chaoxing".equals(origin)
                || "exam".equals(kind)
                || "venue".equals(kind)
                || "reservation".equals(kind)
                || "assignment".equals(kind)
                || "chaoxing".equals(source)
                || "chaoxing".equals(campusOrigin);
    }

    static boolean imported(JSONObject e) {
        return isImported(e);
    }

    static boolean isRanged(JSONObject e) {
        if (e == null) {
            return false;
        }
        String kind = CampusData.safeStr(e, "kind");
        return "exam".equals(kind) || "venue".equals(kind) || "reservation".equals(kind);
    }

    static boolean ranged(JSONObject e) {
        return isRanged(e);
    }

    static boolean isValidTitle(String value) {
        if (value == null) {
            return false;
        }
        String trimmed = value.trim();
        return !trimmed.isEmpty()
                && trimmed.length() <= 200
                && !trimmed.matches("[\\d\\s:年月日./-]+")
                && !PLACEHOLDER_TITLES.contains(trimmed);
    }

    static boolean title(String value) {
        return isValidTitle(value);
    }

    static Instant parseInstant(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return null;
        }
        String trimmed = raw.trim();
        try {
            return Instant.parse(trimmed);
        } catch (Exception ignored) {
            // Try offset timestamp
        }
        try {
            return OffsetDateTime.parse(trimmed).toInstant();
        } catch (Exception ignored) {
            return null;
        }
    }

    static boolean isExact(JSONObject e) {
        if (e == null || !isValidTitle(CampusData.safeStr(e, "title"))) {
            return false;
        }
        if (isRanged(e)) {
            Instant start = parseInstant(CampusData.safeStr(e, "startsAt"));
            Instant end = parseInstant(CampusData.safeStr(e, "endsAt"));
            return start != null && end != null && end.isAfter(start);
        }
        return parseInstant(CampusData.safeStr(e, "dueAt")) != null;
    }

    static boolean exact(JSONObject e) {
        return isExact(e);
    }

    static boolean needsReview(JSONObject e) {
        if (e == null || !isImported(e)) {
            return false;
        }
        if (!isExact(e)) {
            return true;
        }
        String reviewSource = CampusData.safeStr(e, "reviewSource");
        String reviewedSource = CampusData.safeStr(e, "reviewedSource");
        String reviewedAt = CampusData.safeStr(e, "reviewedAt");

        if (!reviewSource.isEmpty() && !reviewedSource.isEmpty() && !reviewSource.equals(reviewedSource)) {
            return true;
        }
        if (e.has("reviewRequired") && !e.optBoolean("reviewRequired", true)) {
            return false;
        }
        if (!reviewedAt.isEmpty() && !reviewSource.isEmpty() && reviewSource.equals(reviewedSource)) {
            return false;
        }
        return true;
    }

    static boolean pending(JSONObject e) {
        return needsReview(e);
    }

    static JSONObject values(JSONObject e) throws JSONException {
        JSONObject v = new JSONObject();
        String[] fields = { "title", "location", "date", "dueAt", "startsAt", "endsAt", "sourceStatus" };
        for (String k : fields) {
            v.put(k, CampusData.safeStr(e, k));
        }
        return v;
    }

    static String version(JSONObject v) {
        JSONArray tuple = new JSONArray();
        tuple.put(CampusData.safeStr(v, "title"));
        tuple.put(CampusData.safeStr(v, "location"));
        tuple.put(CampusData.safeStr(v, "date"));
        tuple.put(CampusData.safeStr(v, "dueAt"));
        tuple.put(CampusData.safeStr(v, "startsAt"));
        tuple.put(CampusData.safeStr(v, "endsAt"));
        tuple.put(CampusData.safeStr(v, "sourceStatus"));
        return CampusData.id(tuple.toString());
    }

    static String snapshotKey(JSONObject e) throws JSONException {
        return version(values(e));
    }

    static void prepare(JSONObject e, JSONObject previous, long now) throws JSONException {
        if (!isImported(e)) {
            return;
        }
        JSONObject raw = values(e);
        String key = version(raw);
        e.put("reviewSource", key)
                .put("sourceValues", raw)
                .put("sourceReadAt", Instant.ofEpochMilli(now).toString());
        e.remove("userMuted");

        boolean preserveReview = false;
        if (previous != null) {
            String prevReviewedSource = CampusData.safeStr(previous, "reviewedSource");
            if (prevReviewedSource.isEmpty() && !previous.optBoolean("reviewRequired", true)) {
                prevReviewedSource = CampusData.safeStr(previous, "reviewSource");
            }
            boolean prevMarkedReviewed = !previous.optBoolean("reviewRequired", true)
                    || !CampusData.safeStr(previous, "reviewedAt").isEmpty();
            preserveReview = prevMarkedReviewed && key.equals(prevReviewedSource);
        }

        if (preserveReview) {
            JSONObject edits = previous.optJSONObject("reviewEdits");
            String[] editFields = { "title", "location", "dueAt", "startsAt", "endsAt", "date" };
            if (edits != null) {
                for (String field : editFields) {
                    if (edits.has(field) && !edits.isNull(field)) {
                        e.put(field, edits.opt(field));
                    }
                }
                e.put("reviewEdits", new JSONObject(edits.toString()));
            } else {
                // Preserve user edits applied directly in web SleepAppState during review
                for (String field : editFields) {
                    String prevVal = CampusData.safeStr(previous, field);
                    if (!prevVal.isEmpty()) {
                        e.put(field, prevVal);
                    }
                }
            }
            String reviewedAt = CampusData.safeStr(previous, "reviewedAt");
            if (reviewedAt.isEmpty()) {
                reviewedAt = Instant.ofEpochMilli(now).toString();
            }
            e.put("reviewRequired", false)
                    .put("reviewedAt", reviewedAt)
                    .put("reviewedSource", key);
            if (isExact(e) && !"cancelled".equals(CampusData.safeStr(e, "status"))) {
                e.put("userConfirmed", true)
                        .put("status", "active")
                        .put("timeConfirmed", true);
            }
        } else {
            e.put("reviewRequired", true);
            e.remove("reviewedAt");
            e.remove("reviewedSource");
            e.remove("reviewEdits");
            e.remove("userConfirmed");
        }
    }

    static boolean normalize(JSONObject root) throws JSONException {
        if (root == null) {
            return false;
        }
        String before = root.toString();
        String[] containers = { "campusEvents", "ddlItems" };
        for (String field : containers) {
            JSONArray list = root.optJSONArray(field);
            if (list == null) {
                continue;
            }
            JSONArray keep = new JSONArray();
            for (int i = 0; i < list.length(); i++) {
                JSONObject e = list.optJSONObject(i);
                if (e == null) {
                    continue;
                }
                if ("ddlItems".equals(field) && EarlyClasses.isCourse(e)) {
                    continue;
                }
                String origin = CampusData.safeStr(e, "origin");
                if ("exams".equals(origin) || "study_exams".equals(origin)) {
                    e.put("origin", CampusData.SOURCE_EXAMS);
                    e.put("kind", "exam");
                } else if ("venues".equals(origin) || "venue".equals(origin)) {
                    e.put("origin", CampusData.SOURCE_VENUE);
                    e.put("kind", "venue");
                    VenueData.classify(e);
                } else if ("chaoxing".equals(origin) || "chaoxing".equals(CampusData.safeStr(e, "source"))) {
                    e.put("origin", CampusData.SOURCE_CHAOXING);
                    if (CampusData.safeStr(e, "kind").isEmpty()) {
                        e.put("kind", "assignment");
                    }
                }
                if (isImported(e)) {
                    e.remove("userMuted");
                    if (CampusData.safeStr(e, "reviewSource").isEmpty()) {
                        JSONObject v = values(e);
                        e.put("sourceValues", v).put("reviewSource", version(v));
                    }
                    if (!e.has("reviewRequired")) {
                        e.put("reviewRequired", needsReview(e));
                    }
                }
                keep.put(e);
            }
            root.put(field, keep);
        }
        return !before.equals(root.toString());
    }

    static JSONObject confirm(JSONObject current, String id, JSONObject edits, long now)
            throws JSONException {
        JSONObject root = new JSONObject(current.toString());
        normalize(root);
        JSONObject found = null;
        String[] containers = { "campusEvents", "ddlItems" };
        for (String field : containers) {
            JSONArray list = root.optJSONArray(field);
            if (list != null) {
                for (int i = 0; i < list.length(); i++) {
                    JSONObject e = list.optJSONObject(i);
                    if (e != null && id.equals(CampusData.safeStr(e, "id"))) {
                        found = e;
                        break;
                    }
                }
            }
            if (found != null) {
                break;
            }
        }
        if (found == null
                || !isImported(found)
                || found.optBoolean("hidden", false)
                || "cancelled".equals(CampusData.safeStr(found, "status"))) {
            throw new IllegalStateException("这条记录已变更，请重新读取来源。");
        }
        String expectedSource = CampusData.safeStr(edits, "reviewSource");
        if (!expectedSource.isEmpty() && !expectedSource.equals(CampusData.safeStr(found, "reviewSource"))) {
            throw new IllegalStateException("来源刚有更新，请重新核对。");
        }
        String name = CampusData.clean(CampusData.safeStr(edits, "title"));
        if (!isValidTitle(name)) {
            throw new IllegalStateException("请填写具体的事项名称。");
        }
        JSONObject patch = new JSONObject()
                .put("title", name)
                .put("location", CampusData.clean(CampusData.safeStr(edits, "location")));
        if (isRanged(found)) {
            Instant a = parseInstant(CampusData.safeStr(edits, "startsAt"));
            Instant z = parseInstant(CampusData.safeStr(edits, "endsAt"));
            if (a == null || z == null || !z.isAfter(a)) {
                throw new IllegalStateException("结束时间需要晚于开始时间。");
            }
            patch.put("startsAt", a.toString())
                    .put("endsAt", z.toString())
                    .put("date", a.atZone(CampusData.CN).toLocalDate().toString());
            found.put("timeConfirmed", true).put("userConfirmed", true).put("status", "active");
        } else {
            Instant due = parseInstant(CampusData.safeStr(edits, "dueAt"));
            if (due == null) {
                throw new IllegalStateException("请填写完整的截止时间。");
            }
            patch.put("dueAt", due.toString());
        }
        Iterator<String> keys = patch.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            found.put(key, patch.get(key));
        }
        found.put("reviewEdits", patch)
                .put("reviewRequired", false)
                .put("reviewedAt", Instant.ofEpochMilli(now).toString())
                .put("reviewedSource", CampusData.safeStr(found, "reviewSource"));
        return root.put("updatedAt", Instant.ofEpochMilli(now).toString());
    }
}
