#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
WEB_DIR="$PROJECT_ROOT/web"

PORT="${PORT:-3000}"
MODE="dev"
QR_ONLY=0

for arg in "$@"; do
  case "$arg" in
    --prod)
      MODE="prod"
      ;;
    --qr-only)
      QR_ONLY=1
      ;;
    -h|--help)
      cat <<EOF
用法: $(basename "$0") [--prod] [--qr-only]

选项:
  --prod      使用 next start 启动生产构建（需先执行 pnpm build）
  --qr-only   仅打印局域网地址与二维码，不启动服务器
  PORT=3000   指定监听端口（默认 3000）
EOF
      exit 0
      ;;
    *)
      echo "未知参数: $arg (使用 --help 查看说明)" >&2
      exit 1
      ;;
  esac
done

detect_lan_ip() {
  local ip=""
  if command -v ipconfig >/dev/null 2>&1; then
    ip="$(ipconfig getifaddr en0 2>/dev/null || true)"
    if [[ -z "$ip" ]]; then
      ip="$(ipconfig getifaddr en1 2>/dev/null || true)"
    fi
  fi
  if [[ -z "$ip" ]] && command -v ifconfig >/dev/null 2>&1; then
    ip="$(ifconfig | awk '/inet / && $2 != "127.0.0.1" { print $2; exit }')"
  fi
  if [[ -z "$ip" ]]; then
    echo "127.0.0.1"
  else
    echo "$ip"
  fi
}

print_ascii_qr() {
  local target_url="$1"

  if command -v qrencode >/dev/null 2>&1; then
    qrencode -t ANSIUTF8 -m 2 "$target_url"
    return 0
  fi

  if command -v python3 >/dev/null 2>&1; then
    python3 - "$target_url" <<'PYEOF'
import sys

text = sys.argv[1]

# Try installed qrcode module first if present
try:
    import qrcode
    qr = qrcode.QRCode(border=2)
    qr.add_data(text)
    qr.make(fit=True)
    qr.print_ascii(invert=True)
    sys.exit(0)
except Exception:
    pass

# Zero-dependency pure-Python ISO/IEC 18004 QR encoder (Byte mode, EC Level L, Versions 1-4)
VERSIONS = [
    (1, 21, 19, 7, []),
    (2, 25, 34, 10, [6, 18]),
    (3, 29, 55, 15, [6, 22]),
    (4, 33, 80, 20, [6, 26]),
]

data_bytes = text.encode("utf-8")
spec = None
for v in VERSIONS:
    if len(data_bytes) + 2 <= v[2]:
        spec = v
        break

if spec is None:
    print(f"[提示] URL 过长，请直接在 iPhone Safari 打开: {text}")
    sys.exit(0)

ver, size, data_cw, ec_cw, align_pos = spec

# Build bit stream (Mode 0100 Byte + 8-bit length + payload + terminator + padding)
bits = []
def push_bits(val, width):
    for i in range(width - 1, -1, -1):
        bits.append((val >> i) & 1)

push_bits(0b0100, 4)
push_bits(len(data_bytes), 8)
for b in data_bytes:
    push_bits(b, 8)
max_bits = data_cw * 8
for _ in range(min(4, max_bits - len(bits))):
    bits.append(0)
while len(bits) % 8 != 0:
    bits.append(0)
pad_cycle = [0xEC, 0x11]
idx = 0
while len(bits) < max_bits:
    push_bits(pad_cycle[idx % 2], 8)
    idx += 1

codewords = []
for i in range(0, len(bits), 8):
    byte = 0
    for j in range(8):
        byte = (byte << 1) | bits[i + j]
    codewords.append(byte)

# GF(256) Reed-Solomon for 1 block (Versions 1-4 Level L)
EXP = [0] * 512
LOG = [0] * 256
v = 1
for i in range(255):
    EXP[i] = v
    LOG[v] = i
    v = (v << 1) ^ (0x11D if v & 0x80 else 0)
for i in range(255, 512):
    EXP[i] = EXP[i - 255]

def gf_mul(a, b):
    if a == 0 or b == 0:
        return 0
    return EXP[LOG[a] + LOG[b]]

gen = [1]
for i in range(ec_cw):
    nxt = [0] * (len(gen) + 1)
    root = EXP[i]
    for j, g in enumerate(gen):
        nxt[j] ^= g
        nxt[j + 1] ^= gf_mul(g, root)
    gen = nxt

rem = codewords + [0] * ec_cw
for i in range(len(codewords)):
    coef = rem[i]
    if coef != 0:
        for j in range(len(gen)):
            rem[i + j] ^= gf_mul(gen[j], coef)
ec_bytes = rem[len(codewords):]
all_bytes = codewords + ec_bytes

all_bits = []
for b in all_bytes:
    for i in range(7, -1, -1):
        all_bits.append((b >> i) & 1)

# Build matrix (None = unset, 0 = white, 1 = black)
mat = [[None] * size for _ in range(size)]
reserved = [[False] * size for _ in range(size)]

def set_mod(r, c, val, res=True):
    if 0 <= r < size and 0 <= c < size:
        mat[r][c] = val
        if res:
            reserved[r][c] = True

def place_finder(r0, c0):
    for dr in range(-1, 8):
        for dc in range(-1, 8):
            r, c = r0 + dr, c0 + dc
            if not (0 <= r < size and 0 <= c < size):
                continue
            if dr in (-1, 7) or dc in (-1, 7):
                val = 0
            elif dr in (0, 6) or dc in (0, 6) or (2 <= dr <= 4 and 2 <= dc <= 4):
                val = 1
            else:
                val = 0
            set_mod(r, c, val, True)

place_finder(0, 0)
place_finder(0, size - 7)
place_finder(size - 7, 0)

# Alignment patterns (for V2-V4, only non-overlapping center)
if align_pos:
    pos = align_pos[-1]
    for dr in range(-2, 3):
        for dc in range(-2, 3):
            val = 1 if (abs(dr) == 2 or abs(dc) == 2 or (dr == 0 and dc == 0)) else 0
            set_mod(pos + dr, pos + dc, val, True)

# Timing patterns
for i in range(8, size - 8):
    if not reserved[6][i]:
        set_mod(6, i, 1 if i % 2 == 0 else 0, True)
    if not reserved[i][6]:
        set_mod(i, 6, 1 if i % 2 == 0 else 0, True)

# Dark module + reserve format info areas
set_mod(4 * ver + 9, 8, 1, True)
for i in range(9):
    if not reserved[8][i]:
        reserved[8][i] = True
    if not reserved[i][8]:
        reserved[i][8] = True
for i in range(8):
    reserved[8][size - 1 - i] = True
    reserved[size - 1 - i][8] = True

# Place data bits (zig-zag upward/downward right-to-left)
bit_idx = 0
up = True
col = size - 1
while col > 0:
    if col == 6:
        col -= 1
    rows = range(size - 1, -1, -1) if up else range(size)
    for r in rows:
        for dc in (0, -1):
            c = col + dc
            if not reserved[r][c]:
                bit = all_bits[bit_idx] if bit_idx < len(all_bits) else 0
                bit_idx += 1
                mat[r][c] = bit
    up = not up
    col -= 2

def apply_mask_and_format(mask):
    m = [row[:] for row in mat]
    for r in range(size):
        for c in range(size):
            if not reserved[r][c]:
                if (
                    (mask == 0 and (r + c) % 2 == 0)
                    or (mask == 1 and r % 2 == 0)
                    or (mask == 2 and c % 3 == 0)
                    or (mask == 3 and (r + c) % 3 == 0)
                    or (mask == 4 and (r // 2 + c // 3) % 2 == 0)
                    or (mask == 5 and ((r * c) % 2 + (r * c) % 3) == 0)
                    or (mask == 6 and (((r * c) % 2 + (r * c) % 3) % 2) == 0)
                    or (mask == 7 and (((r + c) % 2 + (r * c) % 3) % 2) == 0)
                ):
                    m[r][c] ^= 1
    data = (1 << 3) | mask  # EC Level L = 01
    rem_f = data << 10
    for i in range(4, -1, -1):
        if rem_f & (1 << (i + 10)):
            rem_f ^= 0x537 << i
    fmt = ((data << 10) | rem_f) ^ 0x5412
    f_bits = [(fmt >> i) & 1 for i in range(15)]

    # Top-left around finder
    tl_row = [(8, 0), (8, 1), (8, 2), (8, 3), (8, 4), (8, 5), (8, 7), (8, 8),
              (7, 8), (5, 8), (4, 8), (3, 8), (2, 8), (1, 8), (0, 8)]
    for i, (r, c) in enumerate(tl_row):
        m[r][c] = f_bits[14 - i]
    # Top-right & bottom-left
    for i in range(8):
        m[8][size - 1 - i] = f_bits[i]
    for i in range(7):
        m[size - 7 + i][8] = f_bits[8 + i]
    return m

def penalty(m):
    score = 0
    for r in range(size):
        run = 1
        for c in range(1, size):
            if m[r][c] == m[r][c - 1]:
                run += 1
            else:
                if run >= 5:
                    score += run - 2
                run = 1
        if run >= 5:
            score += run - 2
    for c in range(size):
        run = 1
        for r in range(1, size):
            if m[r][c] == m[r - 1][c]:
                run += 1
            else:
                if run >= 5:
                    score += run - 2
                run = 1
        if run >= 5:
            score += run - 2
    return score

best_m = min((apply_mask_and_format(k) for k in range(8)), key=penalty)

# Render using Unicode half-blocks (quiet zone = 2)
pad = 2
padded = [[0] * (size + 2 * pad) for _ in range(pad)]
for row in best_m:
    padded.append([0] * pad + row + [0] * pad)
for _ in range(pad):
    padded.append([0] * (size + 2 * pad))

use_ansi = sys.stdout.isatty()
for r in range(0, len(padded), 2):
    top = padded[r]
    bot = padded[r + 1] if r + 1 < len(padded) else [0] * len(top)
    line = []
    for t, b in zip(top, bot):
        if use_ansi:
            if t == 1 and b == 1:
                line.append("█")
            elif t == 1 and b == 0:
                line.append("▀")
            elif t == 0 and b == 1:
                line.append("▄")
            else:
                line.append(" ")
        else:
            if t == 0 and b == 0:
                line.append("█")
            elif t == 0 and b == 1:
                line.append("▀")
            elif t == 1 and b == 0:
                line.append("▄")
            else:
                line.append(" ")
    if use_ansi:
        print("  \033[47;30m" + "".join(line) + "\033[0m")
    else:
        print("  " + "".join(line))
PYEOF
    return 0
  fi

  if command -v node >/dev/null 2>&1; then
    echo "  [提示] 请在 iPhone Safari 地址栏直接输入: $target_url"
    return 0
  fi

  echo "  [提示] 请在 iPhone Safari 地址栏直接输入: $target_url"
}

LAN_IP="$(detect_lan_ip)"
URL="http://${LAN_IP}:${PORT}"

echo "============================================================"
echo "  🌙 夜泊（Night Harbor）· iPhone 局域网预览"
echo "============================================================"
echo "  Mac 局域网 IP : ${LAN_IP}"
echo "  iPhone 访问地址: ${URL}"
echo "  快捷指令接口  : ${URL}/api/health/apple-shortcut"
echo "  日历订阅地址  : ${URL}/api/calendar/winddown.ics"
echo ""
echo "  请确保 iPhone 与 Mac 连入同一 Wi-Fi，用 iPhone 相机扫码或在 Safari 打开："
echo ""
print_ascii_qr "$URL"
echo ""
echo "  提示: 在 iPhone Safari 打开后点击「分享 -> 添加到主屏幕」即可启用桌面 PWA 与 Web Push。"
echo "============================================================"

if [[ "$QR_ONLY" -eq 1 ]]; then
  exit 0
fi

if [[ ! -d "$WEB_DIR" ]]; then
  echo "错误: 未找到前端目录 $WEB_DIR" >&2
  exit 1
fi

cd "$WEB_DIR"

if [[ ! -d "$WEB_DIR/node_modules" ]]; then
  echo "正在安装依赖 (pnpm install)..."
  pnpm install
fi

if [[ "$MODE" == "prod" ]]; then
  echo "正在以生产模式启动 Next.js (0.0.0.0:${PORT})..."
  exec pnpm start -- -H 0.0.0.0 -p "$PORT"
else
  echo "正在以开发模式启动 Next.js (0.0.0.0:${PORT})..."
  exec pnpm dev -- -H 0.0.0.0 -p "$PORT"
fi
