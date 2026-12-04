#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXPLICIT_BASE_URL="${1:-${BASE_URL:-}}"
BASE_URL="${EXPLICIT_BASE_URL:-http://localhost:3000}"
BASE_URL="${BASE_URL%/}"
TEST_UID="${TEST_UID:-shortcut_smoke_test}"

TIER_A_FILE="$SCRIPT_DIR/sample-apple-health-tier-a.json"
TIER_B_FILE="$SCRIPT_DIR/sample-apple-health-tier-b.json"

if [[ ! -f "$TIER_A_FILE" || ! -f "$TIER_B_FILE" ]]; then
  echo "错误: 找不到示例 JSON 文件 ($TIER_A_FILE / $TIER_B_FILE)" >&2
  exit 1
fi

# 始终先在本地校验示例 JSON 载荷格式
node -e '
  const fs = require("fs");
  for (const p of [process.argv[1], process.argv[2]]) {
    const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
    if (!Array.isArray(parsed.sleepSamples) || parsed.sleepSamples.length === 0) {
      throw new Error("Invalid sleepSamples in " + p);
    }
  }
' "$TIER_A_FILE" "$TIER_B_FILE"

# 若未显式传入 BASE_URL / 参数，先探测本地 3000 端口；未运行服务时安全跳过联调
if [[ -z "$EXPLICIT_BASE_URL" ]]; then
  if ! curl -sS --max-time 2 "${BASE_URL}/api/profile" >/dev/null 2>&1; then
    echo "==> 本地 ${BASE_URL} 未检测到运行中的服务，已完成静态载荷与语法校验。"
    echo "==> 如需执行实时接口冒烟测试，请先启动服务或传入 BASE_URL，例如："
    echo "    BASE_URL=http://127.0.0.1:3000 bash ios-kit/test-shortcut-webhook.sh"
    exit 0
  fi
fi

resolve_token() {
  local uid_param="${1:-}"
  if [[ -n "${SLEEP_TOKEN:-}" ]]; then
    echo "$SLEEP_TOKEN"
    return 0
  fi

  local query=""
  if [[ -n "$uid_param" ]]; then
    query="?uid=${uid_param}"
  fi

  local profile_json
  profile_json="$(curl -sS --max-time 5 "${BASE_URL}/api/profile${query}" 2>/dev/null || true)"
  if [[ -n "$profile_json" ]] && command -v node >/dev/null 2>&1; then
    local parsed
    parsed="$(node -e '
      try {
        const d = JSON.parse(process.argv[1]);
        if (d && d.profile && d.profile.shortcutToken) process.stdout.write(d.profile.shortcutToken);
      } catch {}
    ' "$profile_json" 2>/dev/null || true)"
    if [[ -n "$parsed" ]]; then
      echo "$parsed"
      return 0
    fi
  fi

  echo "sjtu-sleep-dev-token"
}

UID_SLEEP_TOKEN="$(resolve_token "$TEST_UID")"

echo "==> 目标服务: ${BASE_URL}"
echo "==> 使用 Token: ${UID_SLEEP_TOKEN} (uid=${TEST_UID})"

# 1. 验证未授权请求会被拒绝 (401)
echo ""
echo "[1/7] 检查认证保护 (错误 Token 应返回 HTTP 401)..."
UNAUTH_CODE="$(curl -s -o /dev/null -w "%{http_code}" \
  -X POST "${BASE_URL}/api/health/apple-shortcut?uid=${TEST_UID}" \
  -H "Content-Type: application/json" \
  -H "x-sleep-token: invalid-token-check" \
  -d @"$TIER_A_FILE")"
if [[ "$UNAUTH_CODE" != "401" ]]; then
  echo "失败: 期望 HTTP 401，实际收到 HTTP ${UNAUTH_CODE}" >&2
  exit 1
fi
echo "通过: 无效令牌返回 HTTP 401"

# 2. 模拟 iPhone 快捷指令 #1 上传 Tier A (Apple Watch 完整分期 + HRV)
echo ""
echo "[2/7] 快捷指令 #1: 上传 Tier A 样本 (Apple Watch, x-sleep-token)..."
RESP_A="$(curl -sS -w "\n%{http_code}" \
  -X POST "${BASE_URL}/api/health/apple-shortcut?uid=${TEST_UID}" \
  -H "Content-Type: application/json" \
  -H "x-sleep-token: ${UID_SLEEP_TOKEN}" \
  -d @"$TIER_A_FILE")"
CODE_A="$(echo "$RESP_A" | tail -n1)"
BODY_A="$(echo "$RESP_A" | sed '$d')"
if [[ "$CODE_A" != "200" ]]; then
  echo "失败: Tier A 返回 HTTP ${CODE_A}: ${BODY_A}" >&2
  exit 1
fi
node -e '
  const data = JSON.parse(process.argv[1]);
  if (!data.ok || !data.session) throw new Error("Missing ok/session");
  const s = data.session;
  if (s.tier !== "tier_a_apple_watch") throw new Error("Expected tier_a_apple_watch, got " + s.tier);
  if (s.totalSleepMin !== 444) throw new Error("Expected deduplicated totalSleepMin=444, got " + s.totalSleepMin);
  if (s.stages.deepMin !== 90 || s.stages.remMin !== 95) throw new Error("Unexpected stage minutes: " + JSON.stringify(s.stages));
  if (s.hrvSdnnMs !== 48.6) throw new Error("Expected hrvSdnnMs=48.6, got " + s.hrvSdnnMs);
  console.log("通过 Tier A:", JSON.stringify({
    sleepDate: s.sleepDate,
    tier: s.tier,
    totalSleepMin: s.totalSleepMin,
    efficiencyPct: s.sleepEfficiencyPct,
    stages: s.stages,
    hrvSdnnMs: s.hrvSdnnMs,
    restingHrBpm: s.restingHrBpm
  }));
' "$BODY_A"

# 3. 模拟 iPhone 快捷指令 #1 上传 Tier B (小米/华为同步至 Apple Health，仅时长)
echo ""
echo "[3/7] 快捷指令 #1: 上传 Tier B 样本 (小米/华为经 Apple 健康, Bearer Token)..."
RESP_B="$(curl -sS -w "\n%{http_code}" \
  -X POST "${BASE_URL}/api/health/apple-shortcut?uid=${TEST_UID}" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${UID_SLEEP_TOKEN}" \
  -d @"$TIER_B_FILE")"
CODE_B="$(echo "$RESP_B" | tail -n1)"
BODY_B="$(echo "$RESP_B" | sed '$d')"
if [[ "$CODE_B" != "200" ]]; then
  echo "失败: Tier B 返回 HTTP ${CODE_B}: ${BODY_B}" >&2
  exit 1
fi
node -e '
  const data = JSON.parse(process.argv[1]);
  if (!data.ok || !data.session) throw new Error("Missing ok/session");
  const s = data.session;
  if (s.tier !== "tier_b_apple_health_sync") throw new Error("Expected tier_b_apple_health_sync, got " + s.tier);
  if (s.totalSleepMin !== 415) throw new Error("Expected totalSleepMin=415, got " + s.totalSleepMin);
  if (s.stages.deepMin !== null || s.hrvSdnnMs !== null) throw new Error("Expected null stages/HRV for Tier B");
  console.log("通过 Tier B:", JSON.stringify({
    sleepDate: s.sleepDate,
    tier: s.tier,
    totalSleepMin: s.totalSleepMin,
    stages: s.stages,
    hrvSdnnMs: s.hrvSdnnMs,
    restingHrBpm: s.restingHrBpm
  }));
' "$BODY_B"

# 4. 查询已入库的睡眠会话列表
echo ""
echo "[4/7] 查询 GET /api/health/apple-shortcut?uid=${TEST_UID}..."
RESP_LIST="$(curl -sS -w "\n%{http_code}" \
  -H "x-sleep-token: ${UID_SLEEP_TOKEN}" \
  "${BASE_URL}/api/health/apple-shortcut?uid=${TEST_UID}")"
CODE_LIST="$(echo "$RESP_LIST" | tail -n1)"
BODY_LIST="$(echo "$RESP_LIST" | sed '$d')"
if [[ "$CODE_LIST" != "200" ]]; then
  echo "失败: GET /api/health/apple-shortcut 返回 HTTP ${CODE_LIST}" >&2
  exit 1
fi
node -e '
  const data = JSON.parse(process.argv[1]);
  if (!Array.isArray(data.sessions) || data.count < 2) {
    throw new Error("Expected at least 2 sessions, got " + data.count);
  }
  console.log("通过: 当前共存储", data.count, "条睡眠同步记录，最新日期:", data.latestSession.sleepDate);
' "$BODY_LIST"

# 5. 检查 Layer-2 睡前缓冲日历订阅 .ics 接口
echo ""
echo "[5/7] 验证 Layer-2 日历订阅 GET /api/calendar/winddown.ics?uid=${TEST_UID}..."
RESP_ICS="$(curl -sS -w "\n%{http_code}" "${BASE_URL}/api/calendar/winddown.ics?uid=${TEST_UID}")"
CODE_ICS="$(echo "$RESP_ICS" | tail -n1)"
BODY_ICS="$(echo "$RESP_ICS" | sed '$d')"
if [[ "$CODE_ICS" != "200" ]]; then
  echo "失败: GET /api/calendar/winddown.ics 返回 HTTP ${CODE_ICS}" >&2
  exit 1
fi
if ! echo "$BODY_ICS" | grep -q "BEGIN:VCALENDAR" || ! echo "$BODY_ICS" | grep -q "RRULE:FREQ=DAILY" || ! echo "$BODY_ICS" | grep -q "BEGIN:VALARM"; then
  echo "失败: winddown.ics 缺少标准 RFC 5545 日历字段" >&2
  exit 1
fi
echo "通过: winddown.ics 返回有效 RFC 5545 日历订阅内容 (含 RRULE:FREQ=DAILY 与 VALARM)"

# 6. 模拟快捷指令 #3 (22:45 自动变暗与 Zen 启动 -> POST /api/evening/shutdown?uid=...)
echo ""
echo "[6/7] 快捷指令 #3: 模拟 22:45 Bedtime Auto-Dim & Zen Launch (/api/evening/shutdown?uid=${TEST_UID})..."
NOW_ISO="$(node -e 'process.stdout.write(new Date().toISOString())')"
RESP_SHD="$(curl -sS -w "\n%{http_code}" \
  -X POST "${BASE_URL}/api/evening/shutdown?uid=${TEST_UID}" \
  -H "Content-Type: application/json" \
  -H "x-sleep-token: ${UID_SLEEP_TOKEN}" \
  -d "{\"meTimeCompleted\":true,\"bedtimeProxyAt\":\"${NOW_ISO}\"}")"
CODE_SHD="$(echo "$RESP_SHD" | tail -n1)"
BODY_SHD="$(echo "$RESP_SHD" | sed '$d')"
if [[ "$CODE_SHD" != "201" ]]; then
  echo "失败: POST /api/evening/shutdown 返回 HTTP ${CODE_SHD}: ${BODY_SHD}" >&2
  exit 1
fi
node -e '
  const data = JSON.parse(process.argv[1]);
  if (!data.shutdown || !data.shutdown.bedtimeProxyAt) {
    throw new Error("Missing shutdown.bedtimeProxyAt");
  }
  console.log("通过 快捷指令 #3:", JSON.stringify({
    id: data.shutdown.id,
    bedtimeProxyAt: data.shutdown.bedtimeProxyAt
  }));
' "$BODY_SHD"

# 7. 模拟快捷指令 #4 (2s 一键记咖啡因 -> POST /api/caffeine?uid=... 支持美式 140mg / 奶茶 65mg / 抹茶 50mg)
echo ""
echo "[7/7] 快捷指令 #4: 模拟 2s 1-Tap Caffeine Quick Log (/api/caffeine?uid=${TEST_UID})..."
NOW_HHMM="$(node -e '
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date());
  process.stdout.write(parts);
')"

post_caffeine_preset() {
  local preset_key="$1"
  local expected_mg="$2"
  local resp code body
  resp="$(curl -sS -w "\n%{http_code}" \
    -X POST "${BASE_URL}/api/caffeine?uid=${TEST_UID}" \
    -H "Content-Type: application/json" \
    -H "x-sleep-token: ${UID_SLEEP_TOKEN}" \
    -d "{\"presetKey\":\"${preset_key}\",\"mg\":${expected_mg},\"timeHHmm\":\"${NOW_HHMM}\"}")"
  code="$(echo "$resp" | tail -n1)"
  body="$(echo "$resp" | sed '$d')"
  if [[ "$code" != "201" ]]; then
    echo "失败: POST /api/caffeine (${preset_key}) 返回 HTTP ${code}: ${body}" >&2
    exit 1
  fi
  node -e '
    const d = JSON.parse(process.argv[1]);
    const expectedMg = Number(process.argv[2]);
    const expectedKey = process.argv[3];
    if (!d.entry || d.entry.mg !== expectedMg || d.entry.presetKey !== expectedKey) {
      throw new Error("Unexpected caffeine entry: " + JSON.stringify(d.entry));
    }
    console.log("  ✓ 咖啡因预设", expectedKey, "入库:", d.entry.mg + "mg", "@", d.entry.timeHHmm);
  ' "$body" "$expected_mg" "$preset_key"
}

post_caffeine_preset "americano" 140
post_caffeine_preset "milk_tea" 65
post_caffeine_preset "matcha" 50

echo ""
echo "✅ 全部 7 项 iPhone 快捷指令 (v2) & 日历桥接冒烟测试通过！"
