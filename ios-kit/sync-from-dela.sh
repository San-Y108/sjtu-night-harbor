#!/usr/bin/env bash
set -euo pipefail

DRY_RUN=0
ARG_BASE_URL=""

for arg in "$@"; do
  case "$arg" in
    --dry-run)
      DRY_RUN=1
      ;;
    -h|--help)
      cat <<EOF
用法: $(basename "$0") [--dry-run] [BASE_URL]

说明:
  以严格只读模式 (?mode=ro) 从本机 Dela 数据库提取课程、Canvas/待办 DDL 与课表，
  剔除冗余 HTML 后，推送至 夜泊（Night Harbor）的 POST /api/dela/sync 接口。

选项:
  --dry-run       仅在本地读取并打印统计结果，不发送网络请求
  BASE_URL        目标服务地址（默认 http://127.0.0.1:3000，也可用环境变量 BASE_URL）
  SLEEP_TOKEN     个人同步令牌（默认自动读取 /api/profile 或使用 sjtu-sleep-dev-token）
  DELA_DB_PATH    自定义 dela.db 路径（默认 ~/Library/Application Support/dela/dela.db）
EOF
      exit 0
      ;;
    http://*|https://*)
      ARG_BASE_URL="$arg"
      ;;
    *)
      echo "未知参数: $arg (使用 --help 查看说明)" >&2
      exit 1
      ;;
  esac
done

BASE_URL="${ARG_BASE_URL:-${BASE_URL:-http://127.0.0.1:3000}}"
BASE_URL="${BASE_URL%/}"
DELA_DB_PATH="${DELA_DB_PATH:-$HOME/Library/Application Support/dela/dela.db}"

if [[ ! -f "$DELA_DB_PATH" ]]; then
  echo "错误: 未找到 Dela 数据库: $DELA_DB_PATH" >&2
  exit 1
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "错误: 需要 python3 来以只读模式读取 SQLite 数据库" >&2
  exit 1
fi

TMP_JSON="$(mktemp -t dela_push_payload.XXXXXX.json)"
cleanup() {
  rm -f "$TMP_JSON"
}
trap cleanup EXIT

# 严格只读模式 (?mode=ro) 仅查询以下 4 张表:
# timetable_sync, timetable_lessons, canvas_courses, todo_items
python3 - "$DELA_DB_PATH" "$TMP_JSON" "$DRY_RUN" <<'PYEOF'
import json
import pathlib
import sqlite3
import sys

db_path = pathlib.Path(sys.argv[1]).expanduser().resolve()
out_path = pathlib.Path(sys.argv[2])
dry_run = sys.argv[3] == "1"

uri = f"{db_path.as_uri()}?mode=ro"
conn = sqlite3.connect(uri, uri=True)
conn.row_factory = sqlite3.Row

try:
    cur = conn.cursor()

    sync_row = cur.execute(
        "SELECT semester, last_synced_at, semester_start "
        "FROM timetable_sync ORDER BY last_synced_at DESC LIMIT 1"
    ).fetchone()

    lesson_rows = cur.execute(
        "SELECT id, semester, course_code, course_name, classroom, campus, "
        "weekday, start_period, end_period, periods_text, week_numbers "
        "FROM timetable_lessons"
    ).fetchall()

    course_rows = cur.execute(
        "SELECT id, data FROM canvas_courses"
    ).fetchall()

    todo_rows = cur.execute(
        "SELECT id, data FROM todo_items"
    ).fetchall()
finally:
    conn.close()

courses = []
for row in course_rows:
    try:
        d = json.loads(row["data"])
    except Exception:
        d = {}
    courses.append({
        "id": d.get("id", row["id"]),
        "name": d.get("name"),
        "code": d.get("code"),
        "term": d.get("term"),
        "archived": bool(d.get("archived", False)),
    })

todos = []
open_count = 0
done_count = 0
for row in todo_rows:
    try:
        d = json.loads(row["data"])
    except Exception:
        continue
    time_obj = d.get("time") if isinstance(d.get("time"), dict) else None
    due_at = time_obj.get("at") if time_obj else None
    group_obj = d.get("group") if isinstance(d.get("group"), dict) else None
    status = d.get("status") or "open"
    if status == "done":
        done_count += 1
    else:
        open_count += 1
    # 仅保留必要字段，显式丢弃 bodyHtml 等大体积正文
    todos.append({
        "id": d.get("id") or row["id"],
        "title": d.get("title") or "未命名任务",
        "dueAt": due_at,
        "status": status,
        "statusLabel": d.get("statusLabel"),
        "completedAt": d.get("completedAt"),
        "url": d.get("url"),
        "source": d.get("source") or "canvas",
        "groupId": str(group_obj["id"]) if group_obj and group_obj.get("id") is not None else None,
        "groupLabel": group_obj.get("label") if group_obj else None,
    })

lessons = []
early_days = set()
for row in lesson_rows:
    raw_weeks = row["week_numbers"]
    week_numbers = []
    if isinstance(raw_weeks, str):
        try:
            parsed_w = json.loads(raw_weeks)
            if isinstance(parsed_w, list):
                week_numbers = [int(x) for x in parsed_w if isinstance(x, (int, float)) and int(x) > 0]
        except Exception:
            week_numbers = []
    weekday = int(row["weekday"])
    start_period = int(row["start_period"])
    end_period = int(row["end_period"])
    if start_period == 1:
        early_days.add(0 if weekday == 7 else weekday)
    lessons.append({
        "id": row["id"],
        "semester": row["semester"],
        "courseCode": row["course_code"],
        "courseName": row["course_name"],
        "classroom": row["classroom"],
        "campus": row["campus"],
        "weekday": weekday,
        "startPeriod": start_period,
        "endPeriod": end_period,
        "periodsText": row["periods_text"] or f"{start_period}-{end_period}节",
        "weekNumbers": week_numbers,
    })

semester = sync_row["semester"] if sync_row else (lessons[0]["semester"] if lessons else None)

request_body = {
    "mode": "push",
    "payload": {
        "semester": semester,
        "courses": courses,
        "todos": todos,
        "lessons": lessons,
    },
}

out_path.write_text(json.dumps(request_body, ensure_ascii=False), encoding="utf-8")

morning_8am_days = sorted(early_days)
print(
    f"[dela-ro] 读取成功: semester={semester or 'N/A'}, "
    f"courses={len(courses)}, todos={len(todos)} (未完成={open_count}, 已完成={done_count}), "
    f"lessons={len(lessons)}, morning8amDays={morning_8am_days}"
)
if dry_run:
    print(f"[dry-run] 已跳过网络推送，已生成脱敏载荷大小: {out_path.stat().st_size} bytes")
PYEOF

if [[ "$DRY_RUN" -eq 1 ]]; then
  exit 0
fi

resolve_token() {
  if [[ -n "${SLEEP_TOKEN:-}" ]]; then
    echo "$SLEEP_TOKEN"
    return 0
  fi

  local profile_json
  profile_json="$(curl -sS --max-time 5 "${BASE_URL}/api/profile" 2>/dev/null || true)"
  if [[ -n "$profile_json" ]]; then
    local parsed
    parsed="$(python3 - "$profile_json" <<'PYEOF' 2>/dev/null || true
import json, sys
try:
    d = json.loads(sys.argv[1])
    tok = (d.get("profile") or {}).get("shortcutToken")
    if tok:
        print(tok, end="")
except Exception:
    pass
PYEOF
)"
    if [[ -n "$parsed" ]]; then
      echo "$parsed"
      return 0
    fi
  fi

  echo "sjtu-sleep-dev-token"
}

SLEEP_TOKEN="$(resolve_token)"

echo "==> 正在推送至 ${BASE_URL}/api/dela/sync ..."
RESP="$(curl -sS -w "\n%{http_code}" \
  -X POST "${BASE_URL}/api/dela/sync" \
  -H "Content-Type: application/json" \
  -H "x-sleep-token: ${SLEEP_TOKEN}" \
  --data-binary @"$TMP_JSON")"

HTTP_CODE="$(echo "$RESP" | tail -n1)"
RESP_BODY="$(echo "$RESP" | sed '$d')"

if [[ "$HTTP_CODE" != "200" ]]; then
  echo "失败: POST /api/dela/sync 返回 HTTP ${HTTP_CODE}: ${RESP_BODY}" >&2
  exit 1
fi

python3 - "$RESP_BODY" <<'PYEOF'
import json, sys
data = json.loads(sys.argv[1])
if not data.get("ok"):
    raise SystemExit(f"同步失败: {data}")
advice = data.get("tomorrowClassAdvice") or {}
print(
    "✅ 同步成功:",
    json.dumps({
        "mode": data.get("mode"),
        "semester": data.get("semester"),
        "counts": data.get("counts"),
        "morning8amDays": data.get("morning8amDays"),
        "tomorrowHeadline": advice.get("headline"),
    }, ensure_ascii=False)
)
PYEOF
