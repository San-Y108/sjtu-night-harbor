#!/usr/bin/env bash
set -euo pipefail

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  cat <<EOF
用法: $(basename "$0") [BASE_URL]

说明:
  夜泊（Night Harbor）Mac + iPhone 联调前置诊断工具（只读、非侵入式）。
  1. 检查 node / pnpm / curl / python3 版本与 macOS 局域网 IP (en0 / en1)
  2. 对 ios-kit/*.sh 全部脚本执行 bash -n 语法检查，并校验示例 JSON
  3. 以只读方式检测本机 Dela 数据库 (\$DELA_DB_PATH 或默认路径) 是否存在且可读
  4. 可选探测 \${BASE_URL:-http://127.0.0.1:3000}/api/health（服务未启动时仅提示，不影响退出码 0）
EOF
  exit 0
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAW_BASE_URL="${1:-${BASE_URL:-http://127.0.0.1:3000}}"
BASE_URL="${RAW_BASE_URL%/}"
DELA_DB_PATH="${DELA_DB_PATH:-$HOME/Library/Application Support/dela/dela.db}"

ERR_COUNT=0

echo "============================================================"
echo "  🩺 夜泊（Night Harbor）· Mac + iPhone 环境诊断 (doctor.sh)"
echo "============================================================"

# 1. Node & pnpm & 基础 CLI 工具
echo ""
echo "[1/4] 检查本地运行时工具链与 Mac 局域网 IP..."
if command -v node >/dev/null 2>&1; then
  echo "  [OK] node: $(node -v)"
else
  echo "  [ERR] 未找到 node（需要 Node.js）" >&2
  ERR_COUNT=$((ERR_COUNT + 1))
fi

if command -v pnpm >/dev/null 2>&1; then
  echo "  [OK] pnpm: v$(pnpm -v)"
else
  echo "  [ERR] 未找到 pnpm（请安装 pnpm）" >&2
  ERR_COUNT=$((ERR_COUNT + 1))
fi

if command -v python3 >/dev/null 2>&1; then
  echo "  [OK] python3: $(python3 --version 2>&1)"
else
  echo "  [WARN] 未找到 python3（局域网二维码与 Dela 只读脚本需 python3）"
fi

if command -v curl >/dev/null 2>&1; then
  echo "  [OK] curl: 已安装"
else
  echo "  [ERR] 未找到 curl" >&2
  ERR_COUNT=$((ERR_COUNT + 1))
fi

LAN_IP=""
LAN_IFACE=""
if command -v ipconfig >/dev/null 2>&1; then
  LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || true)"
  if [[ -n "$LAN_IP" ]]; then
    LAN_IFACE="en0"
  else
    LAN_IP="$(ipconfig getifaddr en1 2>/dev/null || true)"
    if [[ -n "$LAN_IP" ]]; then
      LAN_IFACE="en1"
    fi
  fi
fi
if [[ -z "$LAN_IP" ]] && command -v ifconfig >/dev/null 2>&1; then
  LAN_IP="$(ifconfig | awk '/inet / && $2 != "127.0.0.1" { print $2; exit }' || true)"
  if [[ -n "$LAN_IP" ]]; then
    LAN_IFACE="ifconfig"
  fi
fi

if [[ -n "$LAN_IP" ]]; then
  echo "  [OK] Mac 局域网 IP (${LAN_IFACE}): ${LAN_IP} -> http://${LAN_IP}:3000"
else
  echo "  [INFO] 未检测到活跃局域网 Wi-Fi IP（仅本机 127.0.0.1 可用；连入 Wi-Fi 或个人热点后可手机扫码）"
fi

# 2. bash -n 校验 ios-kit/*.sh 语法 & 校验示例 JSON
echo ""
echo "[2/4] 检查 ios-kit/*.sh 脚本语法 (bash -n)..."
SH_COUNT=0
for sh_file in "$SCRIPT_DIR"/*.sh; do
  [[ -e "$sh_file" ]] || continue
  SH_COUNT=$((SH_COUNT + 1))
  if bash -n "$sh_file"; then
    if [[ -x "$sh_file" ]]; then
      echo "  [OK] bash -n 通过 (可执行): $(basename "$sh_file")"
    else
      echo "  [OK] bash -n 通过 (提示: 可执行 chmod +x): $(basename "$sh_file")"
    fi
  else
    echo "  [ERR] bash -n 失败: $sh_file" >&2
    ERR_COUNT=$((ERR_COUNT + 1))
  fi
done
if [[ "$SH_COUNT" -eq 0 ]]; then
  echo "  [ERR] ios-kit/ 下未找到任何 .sh 脚本" >&2
  ERR_COUNT=$((ERR_COUNT + 1))
fi

if command -v node >/dev/null 2>&1; then
  for json_file in "$SCRIPT_DIR"/sample-apple-health-*.json; do
    [[ -e "$json_file" ]] || continue
    if node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$json_file" 2>/dev/null; then
      echo "  [OK] JSON 格式有效: $(basename "$json_file")"
    else
      echo "  [ERR] JSON 解析失败: $json_file" >&2
      ERR_COUNT=$((ERR_COUNT + 1))
    fi
  done
fi

# 3. 严格只读检测 Dela SQLite 数据库是否存在
echo ""
echo "[3/4] 只读检测本机 Dela 数据库..."
if [[ -f "$DELA_DB_PATH" && -r "$DELA_DB_PATH" ]]; then
  if command -v python3 >/dev/null 2>&1; then
    DELA_STATUS="$(python3 - "$DELA_DB_PATH" <<'PYEOF' 2>/dev/null || true
import pathlib, sqlite3, sys
p = pathlib.Path(sys.argv[1]).expanduser().resolve()
uri = f"{p.as_uri()}?mode=ro"
conn = sqlite3.connect(uri, uri=True)
try:
    cur = conn.cursor()
    rows = cur.execute(
        "SELECT name FROM sqlite_master WHERE type='table' "
        "AND name IN ('timetable_sync','timetable_lessons','canvas_courses','todo_items')"
    ).fetchall()
    tables = sorted(r[0] for r in rows)
    print(f"OK:{len(tables)}:{','.join(tables)}")
finally:
    conn.close()
PYEOF
)"
    if [[ "$DELA_STATUS" == OK:* ]]; then
      TABLE_COUNT="${DELA_STATUS#OK:}"
      TABLE_COUNT="${TABLE_COUNT%%:*}"
      TABLE_LIST="${DELA_STATUS##*:}"
      echo "  [OK] 检测到本机 Dela 数据库 (只读 ?mode=ro 可访问): $DELA_DB_PATH (核心表 ${TABLE_COUNT}/4: ${TABLE_LIST})"
    else
      echo "  [WARN] 检测到文件但只读探测异常: $DELA_DB_PATH"
    fi
  else
    echo "  [OK] 检测到本机 Dela 数据库文件 (可读): $DELA_DB_PATH"
  fi
else
  echo "  [INFO] 未检测到本机 Dela 数据库 ($DELA_DB_PATH) —— 将使用 Canvas .ics 或内置示例 DDL（完全正常）"
fi

# 4. 可选探测 /api/health
echo ""
echo "[4/4] 可选探测服务端健康检查 (${BASE_URL}/api/health)..."
if command -v curl >/dev/null 2>&1; then
  HEALTH_RESP="$(curl -sS --max-time 3 -w "\n%{http_code}" "${BASE_URL}/api/health" 2>/dev/null || true)"
  HEALTH_CODE="$(echo "$HEALTH_RESP" | tail -n1)"
  HEALTH_BODY="$(echo "$HEALTH_RESP" | sed '$d')"
  if [[ "$HEALTH_CODE" == "200" ]]; then
    if command -v node >/dev/null 2>&1; then
      HEALTH_SUMMARY="$(node -e '
        try {
          const d = JSON.parse(process.argv[1]);
          process.stdout.write(`ok=${d.ok} service=${d.service || "?"} version=${d.version || "?"} runtime=${d.runtime || "?"}`);
        } catch {
          process.stdout.write("200 OK");
        }
      ' "$HEALTH_BODY" 2>/dev/null || echo "200 OK")"
      echo "  [OK] 服务在线: ${HEALTH_SUMMARY}"
    else
      echo "  [OK] 服务在线: HTTP 200"
    fi
  else
    [[ -z "$HEALTH_CODE" || "$HEALTH_CODE" == "000" ]] && HEALTH_STATUS="unreachable" || HEALTH_STATUS="HTTP ${HEALTH_CODE}"
    echo "  [INFO] 服务当前未运行或暂未就绪 (${BASE_URL}/api/health -> ${HEALTH_STATUS})；如需联调可运行 ./ios-kit/start-iphone-preview.sh"
  fi
fi

echo ""
echo "============================================================"
if [[ "$ERR_COUNT" -eq 0 ]]; then
  echo "  ✅ 诊断完成：本地前置环境就绪 (errors=0)"
  echo "============================================================"
  exit 0
else
  echo "  ❌ 诊断发现 ${ERR_COUNT} 项前置问题，请按上方 [ERR] 修复"
  echo "============================================================"
  exit 1
fi
