#!/usr/bin/env python3
"""
Stage 2 Offline Counterfactual Policy Evaluation (OPE) & Lightweight Modeling Pipeline
for SJTU Wanan Xiaoji (/sleep), aligned with contract `wanan-stage2-anon-v1`.

Pure Python 3 standard library implementation (zero hard third-party dependencies).
Automatically detects optional `numpy` / `lightgbm` / `shap` if installed.

Usage:
  python3 scripts/stage2_offline_eval.py --self-test
  python3 scripts/stage2_offline_eval.py --input-dir ./trial_exports --export-policy ./stage2_policy.json
  python3 scripts/stage2_offline_eval.py --input-file ./export_u1.json --report-json ./report.json
"""

from __future__ import annotations

import argparse
import datetime as dt
import importlib.util
import json
import math
import pathlib
import random
import re
import sys
import unicodedata
from collections import defaultdict
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

SCHEMA_VERSION = "wanan-stage2-anon-v1"
POLICY_SCHEMA_VERSION = "wanan-stage2-policy-v1"
MIDDLE_DOT = "\u00b7"

ARMS: Tuple[str, ...] = (
    "guilt_free_20m",
    "park_one_ddl",
    "breath_447",
    "morning_capsule",
)

BUCKETS: Tuple[str, ...] = (
    "autonomy_window",
    "ddl_rumination",
    "scroll_paralysis",
)

STATE_IDS: Tuple[str, ...] = ("S0", "S1", "S2", "S3")
STATE_LABELS: Dict[str, str] = {
    "S0": "稳态顺轨",
    "S1": "自由补偿拖延",
    "S2": "DDL应激熬夜",
    "S3": "倦怠疏离风险",
}

# Stage 1 psychology Beta(alpha_0, beta_0) priors from docs/22 Section 3.3
STAGE1_PRIORS: Dict[str, Dict[str, Tuple[float, float]]] = {
    "autonomy_window": {
        "guilt_free_20m": (2.8, 1.2),
        "morning_capsule": (2.4, 1.6),
        "breath_447": (1.6, 2.4),
        "park_one_ddl": (1.2, 2.8),
    },
    "ddl_rumination": {
        "park_one_ddl": (3.0, 1.0),
        "morning_capsule": (2.0, 2.0),
        "breath_447": (1.8, 2.2),
        "guilt_free_20m": (1.2, 2.8),
    },
    "scroll_paralysis": {
        "breath_447": (3.0, 1.0),
        "morning_capsule": (2.2, 1.8),
        "guilt_free_20m": (1.0, 3.0),
        "park_one_ddl": (1.4, 2.6),
    },
}
STAGE1_DECAY_GAMMA = 0.92
STAGE1_EPSILON_FLOOR = 0.10

# Core model features (10 contract fields + 1 derived offset)
FEATURE_NAMES: Tuple[str, ...] = (
    "openNightMin",
    "medianBed7dMin",
    "iqrBed7dMin",
    "ddlDue12hCnt",
    "ddlDue48hCnt",
    "usedLeisure20m",
    "snoozeCount",
    "lateStreakDays",
    "consecutiveIgnoredDays",
    "hasPersonalProof",
    "deltaToMedianBedMin",
)

FEATURE_LABELS_ZH: Dict[str, str] = {
    "openNightMin": "夜间打开时刻(夜分钟)",
    "medianBed7dMin": "近7晚入睡中位数",
    "iqrBed7dMin": "近7晚入睡波动IQR",
    "ddlDue12hCnt": "12小时内硬DDL数",
    "ddlDue48hCnt": "48小时内DDL数",
    "usedLeisure20m": "已领20分钟纯玩留白",
    "snoozeCount": "当晚10分钟缓冲次数",
    "lateStreakDays": "连续晚睡天数",
    "consecutiveIgnoredDays": "连续忽略天数",
    "hasPersonalProof": "已解锁6晚体感账本",
    "deltaToMedianBedMin": "打开相对中位数偏移(派生)",
}

BANDIT_FEATURE_NAMES: Tuple[str, ...] = FEATURE_NAMES + (
    "bucket_autonomy_window",
    "bucket_ddl_rumination",
    "bucket_scroll_paralysis",
)

# Strict PII firewall: normalized lowercase key names (underscores/hyphens stripped)
FORBIDDEN_EXACT_KEYS = frozenset(
    {
        "displayname",
        "realname",
        "fullname",
        "username",
        "nickname",
        "name",
        "barkurl",
        "ntfytopic",
        "title",
        "ddltitle",
        "tasktitle",
        "coursetitle",
        "url",
        "link",
        "href",
        "webhook",
        "webhookurl",
        "pushurl",
        "endpoint",
        "email",
        "mail",
        "phone",
        "mobile",
        "telephone",
        "wechat",
        "qq",
        "studentid",
        "jaccount",
        "canvastoken",
        "shortcuttoken",
        "accesstoken",
        "refreshtoken",
        "token",
        "cookie",
        "password",
        "passwd",
        "secret",
        "apikey",
        "ip",
        "ipaddress",
        "address",
        "location",
        "latitude",
        "longitude",
        "gps",
        "rawtext",
        "freetext",
        "note",
        "notes",
        "content",
        "description",
        "memo",
        "uid",
        "nhuid",
        "userid",
        "openid",
        "courseorgroup",
        "actionlabel",
        "statusnote",
    }
)

FORBIDDEN_KEY_SUBSTRINGS: Tuple[str, ...] = (
    "displayname",
    "barkurl",
    "ntfytopic",
    "ntfy",
    "bark",
    "canvastoken",
    "token",
    "secret",
    "password",
    "email",
    "phone",
    "studentid",
    "jaccount",
    "webhook",
    "title",
    "url",
)

URL_VALUE_RE = re.compile(r"(?i)\b(?:https?|bark|ntfy|mailto)://|mailto:")
EMAIL_VALUE_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
BEARER_VALUE_RE = re.compile(r"(?i)\bbearer\s+[A-Za-z0-9._~+/-]{8,}")
SAFE_DISCLAIMER_KEYS = frozenset({"privacyGuarantee"})


class PiiViolationError(ValueError):
    """Raised when an input JSON contains forbidden PII keys or sensitive value patterns."""


class SchemaValidationError(ValueError):
    """Raised when an input JSON violates `wanan-stage2-anon-v1`."""


def detect_optional_backends() -> Dict[str, bool]:
    """Detect optional acceleration libraries without making them hard requirements."""
    return {
        mod: importlib.util.find_spec(mod) is not None
        for mod in ("numpy", "lightgbm", "shap")
    }


def _normalize_key(key: str) -> str:
    return re.sub(r"[^a-z0-9]", "", key.lower())


def scan_for_pii(obj: Any, path: str = "$") -> List[str]:
    """Recursively scan parsed JSON for forbidden PII keys and sensitive string values.

    Returns a list of violation descriptions containing ONLY JSON paths and rule tags
    (never leaking the raw sensitive values into stderr/logs).
    """
    violations: List[str] = []
    if isinstance(obj, dict):
        for raw_key, value in obj.items():
            key_str = str(raw_key)
            child_path = f"{path}.{key_str}"
            norm = _normalize_key(key_str)
            if norm in FORBIDDEN_EXACT_KEYS:
                violations.append(f"forbidden_key@{child_path} (matched exact key rule)")
            else:
                for sub in FORBIDDEN_KEY_SUBSTRINGS:
                    if sub in norm:
                        violations.append(
                            f"forbidden_key_pattern@{child_path} (matched '{sub}')"
                        )
                        break
            if key_str in SAFE_DISCLAIMER_KEYS and isinstance(value, str):
                continue
            violations.extend(scan_for_pii(value, child_path))
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            violations.extend(scan_for_pii(item, f"{path}[{idx}]"))
    elif isinstance(obj, str):
        if URL_VALUE_RE.search(obj):
            violations.append(f"sensitive_url_value@{path}")
        elif EMAIL_VALUE_RE.search(obj):
            violations.append(f"sensitive_email_value@{path}")
        elif BEARER_VALUE_RE.search(obj):
            violations.append(f"sensitive_bearer_value@{path}")
    return violations


def assert_zero_pii(obj: Any, source_label: str = "<memory>") -> None:
    violations = scan_for_pii(obj)
    if violations:
        preview = "; ".join(violations[:6])
        extra = f" (+{len(violations) - 6} more)" if len(violations) > 6 else ""
        raise PiiViolationError(
            f"PII firewall blocked '{source_label}': {preview}{extra}"
        )


def to_night_minutes(hhmm: Optional[str]) -> Optional[float]:
    """Convert HH:mm into continuous night minutes (18:00 -> 1080, 01:30 -> 1530)."""
    if not hhmm or not isinstance(hhmm, str):
        return None
    parts = hhmm.strip().split(":")
    if len(parts) != 2:
        return None
    try:
        hour = int(parts[0])
        minute = int(parts[1])
    except ValueError:
        return None
    if not (0 <= hour <= 23 and 0 <= minute <= 59):
        return None
    base = hour * 60 + minute
    return float(base + 1440 if hour < 12 else base)


def parse_cycle_date(date_str: str) -> dt.date:
    try:
        return dt.date.fromisoformat(date_str)
    except Exception as exc:
        raise SchemaValidationError(f"Invalid cycleDate '{date_str}': {exc}") from exc


def validate_bundle(bundle: Any, source_label: str = "<memory>") -> Dict[str, Any]:
    """Enforce PII firewall first, then validate `wanan-stage2-anon-v1` schema."""
    assert_zero_pii(bundle, source_label)
    if not isinstance(bundle, dict):
        raise SchemaValidationError(f"{source_label}: root must be a JSON object")
    version = bundle.get("schemaVersion")
    if version != SCHEMA_VERSION:
        raise SchemaValidationError(
            f"{source_label}: expected schemaVersion '{SCHEMA_VERSION}', got '{version}'"
        )
    user_hash = bundle.get("userHash")
    if not isinstance(user_hash, str) or not user_hash.strip():
        raise SchemaValidationError(f"{source_label}: missing valid userHash")
    if not re.match(r"^[A-Za-z0-9_-]{4,128}$", user_hash):
        raise SchemaValidationError(
            f"{source_label}: userHash must be an anonymized alphanumeric/underscore hash"
        )
    sleep_rows = bundle.get("sleepTrajectories")
    bandit_rows = bundle.get("banditTrajectories")
    if not isinstance(sleep_rows, list) or not isinstance(bandit_rows, list):
        raise SchemaValidationError(
            f"{source_label}: sleepTrajectories and banditTrajectories must be arrays"
        )
    for idx, row in enumerate(sleep_rows):
        if not isinstance(row, dict) or not isinstance(row.get("cycleDate"), str):
            raise SchemaValidationError(
                f"{source_label}: sleepTrajectories[{idx}] missing cycleDate"
            )
        parse_cycle_date(row["cycleDate"])
    for idx, row in enumerate(bandit_rows):
        if not isinstance(row, dict) or not isinstance(row.get("cycleDate"), str):
            raise SchemaValidationError(
                f"{source_label}: banditTrajectories[{idx}] missing cycleDate"
            )
        parse_cycle_date(row["cycleDate"])
        prop = row.get("propensity")
        if not isinstance(prop, (int, float)) or isinstance(prop, bool):
            raise SchemaValidationError(
                f"{source_label}: banditTrajectories[{idx}] invalid propensity type"
            )
        if not (0.0 < float(prop) <= 1.0) or math.isnan(float(prop)):
            raise SchemaValidationError(
                f"{source_label}: banditTrajectories[{idx}] propensity must be in (0, 1]"
            )
        arm = row.get("chosenArm")
        if arm not in ARMS:
            raise SchemaValidationError(
                f"{source_label}: banditTrajectories[{idx}] unknown chosenArm '{arm}'"
            )
        feats = row.get("features")
        if not isinstance(feats, dict):
            raise SchemaValidationError(
                f"{source_label}: banditTrajectories[{idx}] features must be an object"
            )
        if row.get("rewardSettled") is True:
            rv = row.get("rewardValue")
            if not isinstance(rv, (int, float)) or isinstance(rv, bool):
                raise SchemaValidationError(
                    f"{source_label}: banditTrajectories[{idx}] settled row missing numeric rewardValue"
                )
            if not (0.0 <= float(rv) <= 1.0) or math.isnan(float(rv)):
                raise SchemaValidationError(
                    f"{source_label}: banditTrajectories[{idx}] rewardValue must be in [0, 1]"
                )
    return bundle


def load_bundles(
    input_dir: Optional[str] = None, input_files: Optional[Sequence[str]] = None
) -> List[Dict[str, Any]]:
    paths: List[pathlib.Path] = []
    if input_dir:
        base = pathlib.Path(input_dir)
        if not base.is_dir():
            raise FileNotFoundError(f"Input directory not found: {input_dir}")
        paths.extend(sorted(p for p in base.rglob("*.json") if p.is_file()))
    if input_files:
        for item in input_files:
            p = pathlib.Path(item)
            if not p.is_file():
                raise FileNotFoundError(f"Input file not found: {item}")
            paths.append(p)
    if not paths:
        raise ValueError("No JSON export files found. Provide --input-dir, --input-file, or --self-test.")

    bundles: List[Dict[str, Any]] = []
    seen_paths = set()
    for path in paths:
        resolved = str(path.resolve())
        if resolved in seen_paths:
            continue
        seen_paths.add(resolved)
        raw_text = path.read_text(encoding="utf-8")
        payload = json.loads(raw_text)
        # Scan entire file before unpacking wrappers
        assert_zero_pii(payload, str(path))
        if isinstance(payload, list):
            for idx, sub in enumerate(payload):
                bundles.append(validate_bundle(sub, f"{path}[{idx}]"))
        elif isinstance(payload, dict) and isinstance(payload.get("exports"), list):
            for idx, sub in enumerate(payload["exports"]):
                bundles.append(validate_bundle(sub, f"{path}.exports[{idx}]"))
        else:
            bundles.append(validate_bundle(payload, str(path)))
    return bundles


def _safe_float(val: Any, default: float) -> float:
    if val is None or isinstance(val, bool):
        return float(val) if isinstance(val, bool) else default
    try:
        out = float(val)
        return default if math.isnan(out) or math.isinf(out) else out
    except (TypeError, ValueError):
        return default


def extract_feature_vector(features: Dict[str, Any]) -> List[float]:
    open_min = _safe_float(features.get("openNightMin"), 1410.0)
    med_min = _safe_float(features.get("medianBed7dMin"), 1440.0)
    iqr_min = _safe_float(features.get("iqrBed7dMin"), 30.0)
    ddl12 = _safe_float(features.get("ddlDue12hCnt"), 0.0)
    ddl48 = _safe_float(features.get("ddlDue48hCnt"), 0.0)
    used_leisure = 1.0 if bool(features.get("usedLeisure20m", False)) else 0.0
    snooze = _safe_float(features.get("snoozeCount"), 0.0)
    late_streak = _safe_float(features.get("lateStreakDays"), 0.0)
    ignored = _safe_float(features.get("consecutiveIgnoredDays"), 0.0)
    has_proof = 1.0 if bool(features.get("hasPersonalProof", False)) else 0.0
    delta_med = open_min - med_min
    return [
        open_min,
        med_min,
        iqr_min,
        ddl12,
        ddl48,
        used_leisure,
        snooze,
        late_streak,
        ignored,
        has_proof,
        delta_med,
    ]


def extract_bandit_vector(features: Dict[str, Any], bucket: str) -> List[float]:
    base = extract_feature_vector(features)
    return base + [1.0 if bucket == b else 0.0 for b in BUCKETS]


def flatten_cohort(bundles: Sequence[Dict[str, Any]]) -> Dict[str, Any]:
    """Merge per-user exports (deduplicating repeated exports deterministically).

    Sleep records are keyed by (userHash, cycleDate). Bandit decision records are
    keyed by (userHash, cycleDate, contextBucket) so two distinct late-night buckets
    in one sleep cycle are both preserved while duplicate file exports deduplicate cleanly.
    """
    sleep_by_user: Dict[str, Dict[str, Dict[str, Any]]] = defaultdict(dict)
    bandit_by_user_key: Dict[str, Dict[Tuple[str, str], Dict[str, Any]]] = defaultdict(dict)
    bandit_latest_by_date: Dict[str, Dict[str, Dict[str, Any]]] = defaultdict(dict)

    for b in bundles:
        uid = b["userHash"]
        for s in b["sleepTrajectories"]:
            sleep_by_user[uid][s["cycleDate"]] = dict(s)
        for r in b["banditTrajectories"]:
            cdate = r["cycleDate"]
            bucket = str(r.get("contextBucket", "autonomy_window"))
            bandit_by_user_key[uid][(cdate, bucket)] = dict(r)
            # Keep the latest-in-night bucket for single-night state transition summary
            prev = bandit_latest_by_date[uid].get(cdate)
            cur_open = _safe_float(r.get("features", {}).get("openNightMin"), 0.0)
            prev_open = (
                _safe_float(prev.get("features", {}).get("openNightMin"), -1.0)
                if prev is not None
                else -1.0
            )
            if prev is None or cur_open >= prev_open:
                bandit_latest_by_date[uid][cdate] = dict(r)

    users = sorted(set(sleep_by_user.keys()) | set(bandit_by_user_key.keys()))
    joined_rows: List[Dict[str, Any]] = []
    all_sleep_rows: List[Dict[str, Any]] = []
    all_bandit_rows: List[Dict[str, Any]] = []

    for uid in users:
        s_map = sleep_by_user[uid]
        bk_map = bandit_by_user_key[uid]
        for cdate in sorted(s_map.keys()):
            s_rec = dict(s_map[cdate])
            s_rec["userHash"] = uid
            all_sleep_rows.append(s_rec)
        ordered_keys = sorted(
            bk_map.keys(),
            key=lambda k: (
                k[0],
                _safe_float(bk_map[k].get("features", {}).get("openNightMin"), 0.0),
                k[1],
            ),
        )
        for key in ordered_keys:
            cdate, bucket = key
            b_rec = dict(bk_map[key])
            b_rec["userHash"] = uid
            all_bandit_rows.append(b_rec)
            s_rec = s_map.get(cdate)
            feats = b_rec["features"]
            joined_rows.append(
                {
                    "userHash": uid,
                    "cycleDate": cdate,
                    "dateObj": parse_cycle_date(cdate),
                    "phase": str(b_rec.get("phase", "")),
                    "contextBucket": bucket,
                    "chosenArm": str(b_rec["chosenArm"]),
                    "propensity": float(b_rec["propensity"]),
                    "windowShift": str(b_rec.get("windowShift", "hold_baseline")),
                    "silenceMode": str(b_rec.get("silenceMode", "deliver_normal")),
                    "features": feats,
                    "x": extract_feature_vector(feats),
                    "x_bandit": extract_bandit_vector(feats, bucket),
                    "rewardSettled": bool(b_rec.get("rewardSettled", False)),
                    "rewardValue": (
                        float(b_rec["rewardValue"])
                        if b_rec.get("rewardValue") is not None
                        else None
                    ),
                    "sleep": s_rec,
                }
            )

    return {
        "users": users,
        "sleep_by_user": sleep_by_user,
        "bandit_by_user": bandit_latest_by_date,
        "all_sleep_rows": all_sleep_rows,
        "all_bandit_rows": all_bandit_rows,
        "joined_rows": joined_rows,
    }


# ---------------------------------------------------------------------------
# Pure Python Numerics (Linear Algebra, Scaler, L2 Logistic Regression, AUC)
# ---------------------------------------------------------------------------

def _sigmoid(z: float) -> float:
    if z >= 35.0:
        return 1.0 - 1e-15
    if z <= -35.0:
        return 1e-15
    if z >= 0.0:
        ez = math.exp(-z)
        return 1.0 / (1.0 + ez)
    ez = math.exp(z)
    return ez / (1.0 + ez)


def _logsumexp(values: Sequence[float]) -> float:
    if not values:
        return -math.inf
    m = max(values)
    if math.isinf(m):
        return m
    total = sum(math.exp(v - m) for v in values)
    return m + math.log(total)


def _solve_linear_system(a_in: List[List[float]], b_in: List[float]) -> List[float]:
    """Gaussian elimination with partial pivoting for small dense systems."""
    n = len(b_in)
    a = [row[:] for row in a_in]
    b = b_in[:]
    for col in range(n):
        pivot_row = col
        pivot_abs = abs(a[col][col])
        for r in range(col + 1, n):
            val = abs(a[r][col])
            if val > pivot_abs:
                pivot_abs = val
                pivot_row = r
        if pivot_abs < 1e-12:
            a[pivot_row][col] = 1e-12
        if pivot_row != col:
            a[col], a[pivot_row] = a[pivot_row], a[col]
            b[col], b[pivot_row] = b[pivot_row], b[col]
        pivot = a[col][col]
        for r in range(col + 1, n):
            factor = a[r][col] / pivot
            if factor == 0.0:
                continue
            a[r][col] = 0.0
            for c in range(col + 1, n):
                a[r][c] -= factor * a[col][c]
            b[r] -= factor * b[col]
    x = [0.0] * n
    for r in range(n - 1, -1, -1):
        s = b[r]
        for c in range(r + 1, n):
            s -= a[r][c] * x[c]
        denom = a[r][r] if abs(a[r][r]) > 1e-12 else 1e-12
        x[r] = s / denom
    return x


class StandardScaler:
    def __init__(self, means: List[float], stds: List[float]) -> None:
        self.means = means
        self.stds = stds

    @classmethod
    def fit(cls, matrix: Sequence[Sequence[float]]) -> "StandardScaler":
        if not matrix:
            return cls([], [])
        n = len(matrix)
        d = len(matrix[0])
        means = [sum(row[j] for row in matrix) / n for j in range(d)]
        stds: List[float] = []
        for j in range(d):
            var = sum((row[j] - means[j]) ** 2 for row in matrix) / max(1, n)
            sd = math.sqrt(var)
            stds.append(sd if sd > 1e-8 else 1.0)
        return cls(means, stds)

    def transform_row(self, row: Sequence[float]) -> List[float]:
        return [(row[j] - self.means[j]) / self.stds[j] for j in range(len(self.means))]

    def transform(self, matrix: Sequence[Sequence[float]]) -> List[List[float]]:
        return [self.transform_row(r) for r in matrix]


class L2LogisticModel:
    """L2-regularized (fractional) logistic regression via damped Newton-Raphson."""

    def __init__(self, intercept: float, weights: List[float], l2: float) -> None:
        self.intercept = intercept
        self.weights = weights
        self.l2 = l2

    @classmethod
    def fit(
        cls,
        x_scaled: Sequence[Sequence[float]],
        y: Sequence[float],
        l2: float = 1.0,
        sample_weights: Optional[Sequence[float]] = None,
        max_iter: int = 35,
        tol: float = 1e-7,
    ) -> "L2LogisticModel":
        n = len(x_scaled)
        if n == 0:
            return cls(0.0, [], l2)
        d = len(x_scaled[0])
        sw = [1.0] * n if sample_weights is None else [float(w) for w in sample_weights]
        w_sum = sum(sw)
        if w_sum <= 1e-12:
            return cls(0.0, [0.0] * d, l2)
        y_mean = sum(sw[i] * max(1e-4, min(1.0 - 1e-4, float(y[i]))) for i in range(n)) / w_sum
        theta = [math.log(y_mean / (1.0 - y_mean))] + [0.0] * d

        def objective(th: Sequence[float]) -> float:
            loss = 0.0
            b0 = th[0]
            for i in range(n):
                row = x_scaled[i]
                z = b0
                for j in range(d):
                    z += th[j + 1] * row[j]
                # Numerically stable log(1 + exp(z)) - y * z
                if z >= 0.0:
                    l1p = z + math.log1p(math.exp(-z))
                else:
                    l1p = math.log1p(math.exp(z))
                loss += sw[i] * (l1p - y[i] * z)
            reg = 0.5 * l2 * sum(th[j + 1] ** 2 for j in range(d))
            return loss + reg

        cur_obj = objective(theta)
        p_dim = d + 1
        for _ in range(max_iter):
            grad = [0.0] * p_dim
            hess = [[0.0] * p_dim for _ in range(p_dim)]
            b0 = theta[0]
            for i in range(n):
                row = x_scaled[i]
                z = b0
                for j in range(d):
                    z += theta[j + 1] * row[j]
                prob = _sigmoid(z)
                diff = sw[i] * (prob - y[i])
                wt = sw[i] * max(prob * (1.0 - prob), 1e-6)
                grad[0] += diff
                hess[0][0] += wt
                for j in range(d):
                    xj = row[j]
                    grad[j + 1] += diff * xj
                    wxj = wt * xj
                    hess[0][j + 1] += wxj
                    hess[j + 1][0] += wxj
                    for k in range(j, d):
                        val = wxj * row[k]
                        hess[j + 1][k + 1] += val
                        if k != j:
                            hess[k + 1][j + 1] += val
            hess[0][0] += 1e-6
            for j in range(d):
                grad[j + 1] += l2 * theta[j + 1]
                hess[j + 1][j + 1] += l2 + 1e-6
            step = _solve_linear_system(hess, [-g for g in grad])
            step_norm = math.sqrt(sum(s * s for s in step))
            if step_norm < tol:
                break
            alpha = 1.0
            improved = False
            while alpha >= 1e-4:
                cand = [theta[idx] + alpha * step[idx] for idx in range(p_dim)]
                cand_obj = objective(cand)
                if cand_obj <= cur_obj + 1e-10:
                    theta = cand
                    cur_obj = cand_obj
                    improved = True
                    break
                alpha *= 0.5
            if not improved:
                break
        return cls(theta[0], theta[1:], l2)

    def predict_proba_row(self, z_row: Sequence[float]) -> float:
        z = self.intercept
        for w, xj in zip(self.weights, z_row):
            z += w * xj
        return _sigmoid(z)

    def predict_proba(self, z_matrix: Sequence[Sequence[float]]) -> List[float]:
        return [self.predict_proba_row(r) for r in z_matrix]


def compute_roc_auc(y_true: Sequence[int], y_score: Sequence[float]) -> Optional[float]:
    """Exact ROC-AUC via Mann-Whitney U with average rank handling for ties."""
    n = len(y_true)
    n_pos = sum(1 for y in y_true if y == 1)
    n_neg = n - n_pos
    if n_pos == 0 or n_neg == 0:
        return None
    indexed = sorted(range(n), key=lambda i: y_score[i])
    ranks = [0.0] * n
    i = 0
    while i < n:
        j = i
        score_i = y_score[indexed[i]]
        while j + 1 < n and y_score[indexed[j + 1]] == score_i:
            j += 1
        avg_rank = 0.5 * (i + j) + 1.0
        for k in range(i, j + 1):
            ranks[indexed[k]] = avg_rank
        i = j + 1
    pos_rank_sum = sum(ranks[idx] for idx in range(n) if y_true[idx] == 1)
    return (pos_rank_sum - n_pos * (n_pos + 1) / 2.0) / (n_pos * n_neg)


def compute_binary_metrics(y_true: Sequence[int], y_prob: Sequence[float]) -> Dict[str, Any]:
    n = len(y_true)
    if n == 0:
        return {"n": 0, "posRate": None, "rocAuc": None, "logLoss": None, "brier": None, "balancedAcc": None}
    eps = 1e-12
    log_loss = 0.0
    brier = 0.0
    tp = tn = fp = fn = 0
    for yt, yp in zip(y_true, y_prob):
        p = max(eps, min(1.0 - eps, yp))
        log_loss += -(yt * math.log(p) + (1 - yt) * math.log(1.0 - p))
        brier += (yp - yt) ** 2
        pred = 1 if yp >= 0.5 else 0
        if yt == 1 and pred == 1:
            tp += 1
        elif yt == 0 and pred == 0:
            tn += 1
        elif yt == 0 and pred == 1:
            fp += 1
        else:
            fn += 1
    tpr = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    tnr = tn / (tn + fp) if (tn + fp) > 0 else 0.0
    return {
        "n": n,
        "posRate": sum(y_true) / n,
        "rocAuc": compute_roc_auc(y_true, y_prob),
        "logLoss": log_loss / n,
        "brier": brier / n,
        "balancedAcc": 0.5 * (tpr + tnr),
    }


def make_group_kfold(groups: Sequence[str], n_splits: int = 5) -> List[Tuple[List[int], List[int]]]:
    """Deterministic balanced GroupKFold splitting strictly by `userHash`."""
    by_group: Dict[str, List[int]] = defaultdict(list)
    for idx, g in enumerate(groups):
        by_group[g].append(idx)
    unique_groups = sorted(by_group.keys(), key=lambda g: (-len(by_group[g]), g))
    k = max(2, min(n_splits, len(unique_groups)))
    if len(unique_groups) < 2:
        raise ValueError("GroupKFold requires at least 2 distinct userHash values.")
    fold_bins: List[List[str]] = [[] for _ in range(k)]
    fold_sizes = [0] * k
    for g in unique_groups:
        target_fold = min(range(k), key=lambda f: (fold_sizes[f], f))
        fold_bins[target_fold].append(g)
        fold_sizes[target_fold] += len(by_group[g])
    splits: List[Tuple[List[int], List[int]]] = []
    for f in range(k):
        test_set = set(fold_bins[f])
        train_idx: List[int] = []
        test_idx: List[int] = []
        for idx, g in enumerate(groups):
            if g in test_set:
                test_idx.append(idx)
            else:
                train_idx.append(idx)
        splits.append((train_idx, test_idx))
    return splits


def percentile_linear(values: Sequence[float], q: float) -> float:
    """Linear-interpolated percentile with q in [0, 100]."""
    if not values:
        return 0.0
    s = sorted(values)
    if len(s) == 1:
        return s[0]
    pos = (q / 100.0) * (len(s) - 1)
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    frac = pos - lo
    return s[lo] * (1.0 - frac) + s[hi] * frac


# ---------------------------------------------------------------------------
# Stage 1 Bucketed Thompson Sampling Probability Estimator (Causal, No Leakage)
# ---------------------------------------------------------------------------

def _ts_action_probs(
    bucket: str,
    obs_state: Dict[str, Tuple[float, float]],
    rng: random.Random,
    mc_draws: int = 256,
    epsilon_floor: float = STAGE1_EPSILON_FLOOR,
) -> Dict[str, float]:
    priors = STAGE1_PRIORS.get(bucket, STAGE1_PRIORS["autonomy_window"])
    params = {}
    for arm in ARMS:
        a0, b0 = priors[arm]
        s, f = obs_state.get(arm, (0.0, 0.0))
        params[arm] = (max(0.05, a0 + s), max(0.05, b0 + f))
    wins = {arm: 0 for arm in ARMS}
    for _ in range(mc_draws):
        best_arm = ARMS[0]
        best_val = -1.0
        for arm in ARMS:
            a, b = params[arm]
            ga = rng.gammavariate(a, 1.0)
            gb = rng.gammavariate(b, 1.0)
            sample = ga / (ga + gb) if (ga + gb) > 0.0 else 0.5
            if sample > best_val:
                best_val = sample
                best_arm = arm
        wins[best_arm] += 1
    k = len(ARMS)
    floor_each = epsilon_floor / k
    scale = 1.0 - epsilon_floor
    return {arm: floor_each + scale * (wins[arm] / mc_draws) for arm in ARMS}


def compute_stage1_causal_probs(
    rows: Sequence[Dict[str, Any]], seed: int = 20261208, mc_draws: int = 256
) -> List[Dict[str, float]]:
    """Compute causal Stage 1 Thompson Sampling pi(a | bucket_t, H_{u, t-1}) per row."""
    rng = random.Random(seed + 101)
    by_user: Dict[str, List[int]] = defaultdict(list)
    for idx, row in enumerate(rows):
        by_user[row["userHash"]].append(idx)
    probs: List[Dict[str, float]] = [{} for _ in rows]
    for uid in sorted(by_user.keys()):
        order = sorted(by_user[uid], key=lambda i: rows[i]["cycleDate"])
        obs: Dict[str, Dict[str, Tuple[float, float]]] = {
            b: {arm: (0.0, 0.0) for arm in ARMS} for b in BUCKETS
        }
        for idx in order:
            row = rows[idx]
            bucket = row["contextBucket"]
            if bucket not in BUCKETS:
                probs[idx] = {arm: 1.0 / len(ARMS) for arm in ARMS}
                continue
            probs[idx] = _ts_action_probs(bucket, obs[bucket], rng, mc_draws=mc_draws)
            if row["rewardSettled"] and row["rewardValue"] is not None:
                arm = row["chosenArm"]
                r = float(row["rewardValue"])
                prev_s, prev_f = obs[bucket][arm]
                obs[bucket][arm] = (
                    STAGE1_DECAY_GAMMA * prev_s + r,
                    STAGE1_DECAY_GAMMA * prev_f + (1.0 - r),
                )
    return probs


# ---------------------------------------------------------------------------
# Offline Counterfactual Policy Evaluation (IPS, SNIPS, Truncated DR, ESS, CI)
# ---------------------------------------------------------------------------

def _fit_per_arm_reward_models(
    rows: Sequence[Dict[str, Any]],
    indices: Sequence[int],
    l2: float,
) -> Tuple[StandardScaler, Dict[str, L2LogisticModel]]:
    x_mat = [rows[i]["x_bandit"] for i in indices]
    scaler = StandardScaler.fit(x_mat)
    z_mat = scaler.transform(x_mat)
    y_all = [float(rows[i]["rewardValue"]) for i in indices]
    global_mean = sum(y_all) / len(y_all) if y_all else 0.5
    models: Dict[str, L2LogisticModel] = {}
    for arm in ARMS:
        arm_z: List[List[float]] = []
        arm_y: List[float] = []
        for pos, row_idx in enumerate(indices):
            if rows[row_idx]["chosenArm"] == arm:
                arm_z.append(z_mat[pos])
                arm_y.append(float(rows[row_idx]["rewardValue"]))
        if len(arm_z) >= 6:
            models[arm] = L2LogisticModel.fit(arm_z, arm_y, l2=l2)
        else:
            p0 = max(0.05, min(0.95, sum(arm_y) / len(arm_y) if arm_y else global_mean))
            models[arm] = L2LogisticModel(
                math.log(p0 / (1.0 - p0)), [0.0] * len(BANDIT_FEATURE_NAMES), l2=l2
            )
    return scaler, models


def _softmax_with_floor(
    scores: Dict[str, float], temperature: float = 0.08, epsilon_floor: float = 0.10
) -> Dict[str, float]:
    scaled = {arm: scores[arm] / temperature for arm in ARMS}
    m = max(scaled.values())
    exps = {arm: math.exp(scaled[arm] - m) for arm in ARMS}
    total = sum(exps.values())
    k = len(ARMS)
    floor_each = epsilon_floor / k
    keep = 1.0 - epsilon_floor
    return {arm: floor_each + keep * (exps[arm] / total) for arm in ARMS}


def _compute_ope_point(
    indices: Sequence[int],
    rewards: Sequence[float],
    propensities: Sequence[float],
    chosen_arms: Sequence[str],
    policy_probs: Sequence[Dict[str, float]],
    q_hats: Sequence[Dict[str, float]],
    w_max: float,
) -> Dict[str, float]:
    n = len(indices)
    if n == 0:
        return {
            "ips": 0.0,
            "ipsClipped": 0.0,
            "snips": 0.0,
            "dr": 0.0,
            "dm": 0.0,
            "ess": 0.0,
            "essClipped": 0.0,
            "clipRate": 0.0,
        }
    sum_w = 0.0
    sum_w2 = 0.0
    sum_wr = 0.0
    sum_wc = 0.0
    sum_wc2 = 0.0
    sum_wcr = 0.0
    sum_dr = 0.0
    sum_dm = 0.0
    clipped_cnt = 0
    for i in indices:
        arm = chosen_arms[i]
        p = propensities[i]
        r = rewards[i]
        pi_i = policy_probs[i]
        q_i = q_hats[i]
        w = pi_i[arm] / p
        wc = w if w <= w_max else w_max
        if w > w_max:
            clipped_cnt += 1
        dm_i = sum(pi_i[a] * q_i[a] for a in ARMS)
        dr_i = dm_i + wc * (r - q_i[arm])
        sum_w += w
        sum_w2 += w * w
        sum_wr += w * r
        sum_wc += wc
        sum_wc2 += wc * wc
        sum_wcr += wc * r
        sum_dr += dr_i
        sum_dm += dm_i
    ess = (sum_w * sum_w / sum_w2) if sum_w2 > 1e-12 else 0.0
    ess_c = (sum_wc * sum_wc / sum_wc2) if sum_wc2 > 1e-12 else 0.0
    return {
        "ips": sum_wr / n,
        "ipsClipped": sum_wcr / n,
        "snips": (sum_wr / sum_w) if sum_w > 1e-12 else 0.0,
        "dr": sum_dr / n,
        "dm": sum_dm / n,
        "ess": ess,
        "essClipped": ess_c,
        "clipRate": clipped_cnt / n,
    }


def run_ope_evaluation(
    joined_rows: Sequence[Dict[str, Any]],
    n_folds: int = 5,
    l2: float = 1.5,
    w_max: float = 10.0,
    n_bootstrap: int = 500,
    seed: int = 20261208,
    static_arm: str = "breath_447",
) -> Dict[str, Any]:
    settled = [
        r for r in joined_rows if r["rewardSettled"] and r["rewardValue"] is not None
    ]
    n = len(settled)
    if n < 8:
        raise ValueError(f"Need at least 8 settled bandit rows for OPE, found {n}.")
    groups = [r["userHash"] for r in settled]
    splits = make_group_kfold(groups, n_splits=n_folds)

    # Cross-fitted per-arm reward model q_hat(x, a) and L2 Logistic Contextual Bandit
    q_hats: List[Dict[str, float]] = [{} for _ in range(n)]
    logreg_probs: List[Dict[str, float]] = [{} for _ in range(n)]
    for train_idx, test_idx in splits:
        # Slightly stronger L2 for outcome model stability on small cohorts
        scaler_q, models_q = _fit_per_arm_reward_models(settled, train_idx, l2=max(l2, 2.0))
        scaler_p, models_p = _fit_per_arm_reward_models(settled, train_idx, l2=l2)
        for idx in test_idx:
            zq = scaler_q.transform_row(settled[idx]["x_bandit"])
            zp = scaler_p.transform_row(settled[idx]["x_bandit"])
            q_hats[idx] = {arm: models_q[arm].predict_proba_row(zq) for arm in ARMS}
            scores = {arm: models_p[arm].predict_proba_row(zp) for arm in ARMS}
            logreg_probs[idx] = _softmax_with_floor(
                scores, temperature=0.07, epsilon_floor=STAGE1_EPSILON_FLOOR
            )

    # Static baseline policy
    static_probs = [{arm: (1.0 if arm == static_arm else 0.0) for arm in ARMS} for _ in range(n)]
    # Causal Stage 1 bucketed Thompson Sampling policy
    stage1_probs = compute_stage1_causal_probs(settled, seed=seed, mc_draws=256)

    policy_map: Dict[str, Tuple[str, List[Dict[str, float]]]] = {
        "static_fixed_baseline": (f"静态固定卡片基线({static_arm})", static_probs),
        "stage1_bucket_ts": ("Stage 1 分桶 Thompson Sampling", stage1_probs),
        "logreg_contextual_bandit": ("Stage 2 L2逻辑回归 Contextual Bandit", logreg_probs),
    }

    rewards = [float(r["rewardValue"]) for r in settled]
    propensities = [float(r["propensity"]) for r in settled]
    chosen_arms = [str(r["chosenArm"]) for r in settled]
    all_idx = list(range(n))

    # Build user clusters for cluster bootstrap
    user_to_indices: Dict[str, List[int]] = defaultdict(list)
    for idx, r in enumerate(settled):
        user_to_indices[r["userHash"]].append(idx)
    user_list = sorted(user_to_indices.keys())
    n_users = len(user_list)

    rng = random.Random(seed + 777)
    boot_samples: Dict[str, Dict[str, List[float]]] = {
        pid: {"ips": [], "snips": [], "dr": [], "ess": []} for pid in policy_map
    }
    diff_samples = {
        "logreg_vs_static_dr": [],
        "logreg_vs_stage1_dr": [],
        "stage1_vs_static_dr": [],
    }
    for _ in range(n_bootstrap):
        sampled_idx: List[int] = []
        for _u in range(n_users):
            u = user_list[rng.randrange(n_users)]
            sampled_idx.extend(user_to_indices[u])
        dr_round: Dict[str, float] = {}
        for pid, (_, p_probs) in policy_map.items():
            pt = _compute_ope_point(
                sampled_idx, rewards, propensities, chosen_arms, p_probs, q_hats, w_max
            )
            boot_samples[pid]["ips"].append(pt["ips"])
            boot_samples[pid]["snips"].append(pt["snips"])
            boot_samples[pid]["dr"].append(pt["dr"])
            boot_samples[pid]["ess"].append(pt["ess"])
            dr_round[pid] = pt["dr"]
        diff_samples["logreg_vs_static_dr"].append(
            dr_round["logreg_contextual_bandit"] - dr_round["static_fixed_baseline"]
        )
        diff_samples["logreg_vs_stage1_dr"].append(
            dr_round["logreg_contextual_bandit"] - dr_round["stage1_bucket_ts"]
        )
        diff_samples["stage1_vs_static_dr"].append(
            dr_round["stage1_bucket_ts"] - dr_round["static_fixed_baseline"]
        )

    policies_summary: Dict[str, Any] = {}
    for pid, (label, p_probs) in policy_map.items():
        pt = _compute_ope_point(
            all_idx, rewards, propensities, chosen_arms, p_probs, q_hats, w_max
        )
        arm_mix = {
            arm: sum(p_probs[i][arm] for i in range(n)) / n for arm in ARMS
        }
        policies_summary[pid] = {
            "label": label,
            "ips": pt["ips"],
            "ipsCi95": [
                percentile_linear(boot_samples[pid]["ips"], 2.5),
                percentile_linear(boot_samples[pid]["ips"], 97.5),
            ],
            "ipsClipped": pt["ipsClipped"],
            "snips": pt["snips"],
            "snipsCi95": [
                percentile_linear(boot_samples[pid]["snips"], 2.5),
                percentile_linear(boot_samples[pid]["snips"], 97.5),
            ],
            "dr": pt["dr"],
            "drCi95": [
                percentile_linear(boot_samples[pid]["dr"], 2.5),
                percentile_linear(boot_samples[pid]["dr"], 97.5),
            ],
            "dm": pt["dm"],
            "ess": pt["ess"],
            "essRatio": pt["ess"] / n,
            "essClipped": pt["essClipped"],
            "clipRate": pt["clipRate"],
            "armAllocation": arm_mix,
        }

    # Empirical reference: observed per-arm stats and best single static arm
    arm_stats: Dict[str, Any] = {}
    for arm in ARMS:
        vals = [rewards[i] for i in range(n) if chosen_arms[i] == arm]
        arm_stats[arm] = {
            "count": len(vals),
            "meanReward": (sum(vals) / len(vals)) if vals else None,
        }

    def _diff_summary(key: str, pt_diff: float) -> Dict[str, Any]:
        vals = diff_samples[key]
        lo = percentile_linear(vals, 2.5)
        hi = percentile_linear(vals, 97.5)
        win_prob = sum(1 for v in vals if v > 0.0) / len(vals) if vals else 0.0
        return {"diff": pt_diff, "ci95": [lo, hi], "pPositive": win_prob}

    paired_dr = {
        "logreg_vs_static": _diff_summary(
            "logreg_vs_static_dr",
            policies_summary["logreg_contextual_bandit"]["dr"]
            - policies_summary["static_fixed_baseline"]["dr"],
        ),
        "logreg_vs_stage1": _diff_summary(
            "logreg_vs_stage1_dr",
            policies_summary["logreg_contextual_bandit"]["dr"]
            - policies_summary["stage1_bucket_ts"]["dr"],
        ),
        "stage1_vs_static": _diff_summary(
            "stage1_vs_static_dr",
            policies_summary["stage1_bucket_ts"]["dr"]
            - policies_summary["static_fixed_baseline"]["dr"],
        ),
    }

    deliver_normal_rate = (
        sum(1 for r in settled if r["silenceMode"] == "deliver_normal") / n
    )
    promote_vs_static = paired_dr["logreg_vs_static"]["ci95"][0] > 0.0
    promote_vs_stage1 = paired_dr["logreg_vs_stage1"]["ci95"][0] > 0.0

    # Fit full-cohort exportable contextual bandit weights
    full_scaler, full_models = _fit_per_arm_reward_models(settled, all_idx, l2=l2)
    full_weights = {
        arm: {
            "intercept": round(full_models[arm].intercept, 6),
            "weights": {
                fname: round(w, 6)
                for fname, w in zip(BANDIT_FEATURE_NAMES, full_models[arm].weights)
            },
        }
        for arm in ARMS
    }

    return {
        "nSettled": n,
        "nUsers": n_users,
        "nFolds": len(splits),
        "nBootstrap": n_bootstrap,
        "wMax": w_max,
        "l2": l2,
        "staticArm": static_arm,
        "loggingMeanReward": sum(rewards) / n,
        "loggingDeliverNormalRate": deliver_normal_rate,
        "empiricalArmStats": arm_stats,
        "policies": policies_summary,
        "pairedDrDiffs": paired_dr,
        "promotionGate": {
            "beatsStaticDrLower95": promote_vs_static,
            "beatsStage1DrLower95": promote_vs_stage1,
            "recommendedRollout": (
                "promote_stage2_weights"
                if (promote_vs_static and promote_vs_stage1)
                else "keep_stage1_and_collect_more_data"
            ),
        },
        "exportedBanditModel": {
            "featureOrder": list(BANDIT_FEATURE_NAMES),
            "temperature": 0.07,
            "epsilonFloor": STAGE1_EPSILON_FLOOR,
            "scaler": {
                "means": {
                    fname: round(m, 6)
                    for fname, m in zip(BANDIT_FEATURE_NAMES, full_scaler.means)
                },
                "stds": {
                    fname: round(s, 6)
                    for fname, s in zip(BANDIT_FEATURE_NAMES, full_scaler.stds)
                },
            },
            "arms": full_weights,
        },
    }


# ---------------------------------------------------------------------------
# 4-State Sleep Psychology Transition Model (Markov + Lightweight EM HMM)
# ---------------------------------------------------------------------------

def classify_observable_state(
    sleep_row: Optional[Dict[str, Any]], bandit_row: Optional[Dict[str, Any]]
) -> int:
    """Map one night observation to interpretable psychological state index 0..3."""
    feats = bandit_row["features"] if bandit_row else {}
    ignored = _safe_float(feats.get("consecutiveIgnoredDays"), 0.0)
    late_streak = _safe_float(feats.get("lateStreakDays"), 0.0)
    ddl12 = _safe_float(feats.get("ddlDue12hCnt"), 0.0)
    ddl48 = _safe_float(feats.get("ddlDue48hCnt"), 0.0)
    used_leisure = bool(feats.get("usedLeisure20m", False))
    snooze = _safe_float(feats.get("snoozeCount"), 0.0)
    phase = str(bandit_row.get("phase", "")) if bandit_row else ""

    is_early = bool(sleep_row.get("isEarlySleep", False)) if sleep_row else False
    is_gentle = bool(sleep_row.get("isGentleShiftWin", False)) if sleep_row else False
    action_done = bool(sleep_row.get("actionCompleted", False)) if sleep_row else False
    reason = str(sleep_row.get("reasonId") or "") if sleep_row else ""
    blocker = str(sleep_row.get("experienceBlocker") or "") if sleep_row else ""
    energy = str(sleep_row.get("morningEnergy") or "") if sleep_row else ""

    # S3: Burnout / disengagement risk
    if (
        ignored >= 2
        or (late_streak >= 3 and not action_done and not is_early and not is_gentle)
        or (energy == "groggy" and late_streak >= 3 and not action_done)
    ):
        return 3
    # S0: Steady on-track (achieved early sleep or gentle shift win without heavy urgent DDL)
    if (is_early or (is_gentle and action_done)) and ddl12 == 0 and ignored == 0:
        return 0
    # S2: DDL stress late-night
    if (
        ddl12 >= 1
        or (ddl48 >= 2 and not is_early)
        or reason == "ddl_rush"
        or blocker == "ddl_sudden"
    ):
        return 2
    # S1: Autonomy reclaim / leisure procrastination
    if not is_early and (
        used_leisure
        or snooze >= 1
        or reason in ("depleted_revenge", "busy_phone")
        or blocker in ("revenge_play", "phone_hook")
        or phase == "scroll_paralysis"
        or not is_gentle
    ):
        return 1
    # S0: Steady on-track fallback
    return 0


def _normalize_row(counts: Sequence[float], prior: float = 0.0) -> List[float]:
    adjusted = [float(c) + prior for c in counts]
    total = sum(adjusted)
    if total <= 0.0:
        return [1.0 / len(counts) for _ in counts]
    return [v / total for v in adjusted]


def _stationary_distribution(trans: Sequence[Sequence[float]], steps: int = 200) -> List[float]:
    k = len(trans)
    dist = [1.0 / k] * k
    for _ in range(steps):
        nxt = [0.0] * k
        for i in range(k):
            di = dist[i]
            row = trans[i]
            for j in range(k):
                nxt[j] += di * row[j]
        s = sum(nxt)
        if s > 0.0:
            dist = [v / s for v in nxt]
    return dist


def _extract_hmm_obs(
    sleep_row: Optional[Dict[str, Any]], bandit_row: Optional[Dict[str, Any]]
) -> Dict[str, Any]:
    feats = bandit_row["features"] if bandit_row else {}
    med = _safe_float(feats.get("medianBed7dMin"), 1440.0)
    open_min = _safe_float(feats.get("openNightMin"), med - 30.0)
    bed_min = to_night_minutes(sleep_row.get("bedtime") if sleep_row else None)
    offset = (bed_min - med) if bed_min is not None else (open_min - med)
    is_early_or_win = (
        1.0
        if (
            sleep_row
            and (sleep_row.get("isEarlySleep") or sleep_row.get("isGentleShiftWin"))
        )
        else 0.0
    )
    action_done = 1.0 if (sleep_row and sleep_row.get("actionCompleted")) else 0.0
    used_leisure = 1.0 if bool(feats.get("usedLeisure20m", False)) else 0.0
    ddl12 = _safe_float(feats.get("ddlDue12hCnt"), 0.0)
    ddl48 = _safe_float(feats.get("ddlDue48hCnt"), 0.0)
    high_ddl = 1.0 if (ddl12 >= 1 or ddl48 >= 2) else 0.0
    ignored = _safe_float(feats.get("consecutiveIgnoredDays"), 0.0)
    late_streak = _safe_float(feats.get("lateStreakDays"), 0.0)
    disengaged = 1.0 if (ignored >= 2 or late_streak >= 3) else 0.0
    energy = sleep_row.get("morningEnergy") if sleep_row else None
    fresh_obs: Optional[float] = None
    if energy in ("fresh", "okay", "groggy"):
        fresh_obs = 1.0 if energy == "fresh" else 0.0
    return {
        "bern": [is_early_or_win, action_done, used_leisure, high_ddl, disengaged],
        "fresh": fresh_obs,
        "offset": max(-180.0, min(240.0, float(offset))),
    }


def fit_em_hmm_4state(
    sequences: Sequence[Sequence[Dict[str, Any]]],
    max_iter: int = 25,
    tol: float = 1e-4,
) -> Dict[str, Any]:
    """Lightweight Baum-Welch EM estimation for 4-state sleep psychology HMM (log-space)."""
    k = 4
    n_bern = 5  # [early_or_win, action_done, used_leisure, high_ddl, disengaged]
    # Psychology-anchored initialization prevents arbitrary state permutation
    pi = [0.40, 0.30, 0.20, 0.10]
    trans = [
        [0.62, 0.20, 0.14, 0.04],  # S0 steady
        [0.32, 0.44, 0.14, 0.10],  # S1 autonomy reclaim
        [0.25, 0.20, 0.43, 0.12],  # S2 DDL stress
        [0.20, 0.22, 0.18, 0.40],  # S3 burnout/disengagement
    ]
    bern_p = [
        [0.82, 0.80, 0.28, 0.10, 0.04],  # S0
        [0.38, 0.56, 0.72, 0.12, 0.12],  # S1
        [0.22, 0.44, 0.24, 0.86, 0.18],  # S2
        [0.10, 0.16, 0.30, 0.32, 0.82],  # S3
    ]
    fresh_p = [0.76, 0.46, 0.28, 0.14]
    mu_off = [-20.0, 12.0, 35.0, 55.0]
    var_off = [625.0, 720.0, 900.0, 1100.0]

    def log_emit(state: int, obs: Dict[str, Any]) -> float:
        lp = 0.0
        bvec = obs["bern"]
        pvec = bern_p[state]
        for j in range(n_bern):
            p = max(1e-4, min(1.0 - 1e-4, pvec[j]))
            lp += math.log(p) if bvec[j] >= 0.5 else math.log(1.0 - p)
        if obs["fresh"] is not None:
            pf = max(1e-4, min(1.0 - 1e-4, fresh_p[state]))
            lp += math.log(pf) if obs["fresh"] >= 0.5 else math.log(1.0 - pf)
        v = max(100.0, var_off[state])
        diff = obs["offset"] - mu_off[state]
        lp += -0.5 * (math.log(2.0 * math.pi * v) + (diff * diff) / v)
        return lp

    ll_history: List[float] = []
    prior_trans = 0.15
    prior_bern = 0.25
    prior_init = 0.10

    gamma_totals = [0.0] * k
    for _it in range(max_iter):
        log_pi = [math.log(max(1e-8, p)) for p in pi]
        log_a = [[math.log(max(1e-8, trans[i][j])) for j in range(k)] for i in range(k)]

        init_acc = [prior_init] * k
        trans_acc = [[prior_trans] * k for _ in range(k)]
        bern_num = [[prior_bern * bern_p[s][j] for j in range(n_bern)] for s in range(k)]
        bern_den = [prior_bern for _ in range(k)]
        fresh_num = [prior_bern * fresh_p[s] for s in range(k)]
        fresh_den = [prior_bern for _ in range(k)]
        off_num = [0.0] * k
        off_sq = [0.0] * k
        state_den = [0.0] * k
        total_ll = 0.0

        for seq in sequences:
            t_len = len(seq)
            if t_len == 0:
                continue
            emit = [[log_emit(s, seq[t]) for s in range(k)] for t in range(t_len)]
            # Forward
            alpha = [[0.0] * k for _ in range(t_len)]
            for s in range(k):
                alpha[0][s] = log_pi[s] + emit[0][s]
            for t in range(1, t_len):
                for s in range(k):
                    alpha[t][s] = emit[t][s] + _logsumexp(
                        [alpha[t - 1][prev] + log_a[prev][s] for prev in range(k)]
                    )
            seq_ll = _logsumexp(alpha[t_len - 1])
            total_ll += seq_ll

            # Backward
            beta = [[0.0] * k for _ in range(t_len)]
            for t in range(t_len - 2, -1, -1):
                for s in range(k):
                    beta[t][s] = _logsumexp(
                        [log_a[s][nxt] + emit[t + 1][nxt] + beta[t + 1][nxt] for nxt in range(k)]
                    )

            # Accumulate expectations
            for t in range(t_len):
                g_log = [alpha[t][s] + beta[t][s] - seq_ll for s in range(k)]
                g_norm = _logsumexp(g_log)
                g = [math.exp(v - g_norm) for v in g_log]
                obs = seq[t]
                if t == 0:
                    for s in range(k):
                        init_acc[s] += g[s]
                for s in range(k):
                    gs = g[s]
                    state_den[s] += gs
                    bern_den[s] += gs
                    for j in range(n_bern):
                        bern_num[s][j] += gs * obs["bern"][j]
                    if obs["fresh"] is not None:
                        fresh_den[s] += gs
                        fresh_num[s] += gs * obs["fresh"]
                    off_num[s] += gs * obs["offset"]
                    off_sq[s] += gs * (obs["offset"] ** 2)
                if t + 1 < t_len:
                    for i in range(k):
                        for j in range(k):
                            xi_log = (
                                alpha[t][i]
                                + log_a[i][j]
                                + emit[t + 1][j]
                                + beta[t + 1][j]
                                - seq_ll
                            )
                            trans_acc[i][j] += math.exp(xi_log)

        ll_history.append(total_ll)
        gamma_totals = state_den[:]

        # M-step (MAP regularized with tiny Dirichlet/Gaussian shrinkage)
        pi = _normalize_row(init_acc)
        trans = [_normalize_row(trans_acc[i]) for i in range(k)]
        for s in range(k):
            for j in range(n_bern):
                bern_p[s][j] = max(0.01, min(0.99, bern_num[s][j] / max(1e-8, bern_den[s])))
            fresh_p[s] = max(0.01, min(0.99, fresh_num[s] / max(1e-8, fresh_den[s])))
            if state_den[s] > 1.0:
                new_mu = off_num[s] / state_den[s]
                new_var = (off_sq[s] / state_den[s]) - (new_mu * new_mu)
                mu_off[s] = new_mu
                var_off[s] = max(144.0, new_var + 25.0)

        if len(ll_history) >= 2 and abs(ll_history[-1] - ll_history[-2]) < tol:
            break

    occ_sum = sum(gamma_totals)
    occupancy = [v / occ_sum if occ_sum > 0 else 0.25 for v in gamma_totals]
    return {
        "iterations": len(ll_history),
        "initialLogLikelihood": ll_history[0] if ll_history else 0.0,
        "finalLogLikelihood": ll_history[-1] if ll_history else 0.0,
        "logLikelihoodGain": (ll_history[-1] - ll_history[0]) if len(ll_history) >= 2 else 0.0,
        "initialStateDist": pi,
        "transitionMatrix": trans,
        "stationaryDist": _stationary_distribution(trans),
        "posteriorOccupancy": occupancy,
        "emissionSummary": {
            STATE_IDS[s]: {
                "label": STATE_LABELS[STATE_IDS[s]],
                "pEarlyOrGentleWin": bern_p[s][0],
                "pActionCompleted": bern_p[s][1],
                "pUsedLeisure20m": bern_p[s][2],
                "pHighDdl": bern_p[s][3],
                "pDisengagedSignal": bern_p[s][4],
                "pFreshMorning": fresh_p[s],
                "meanBedOffsetMin": mu_off[s],
            }
            for s in range(k)
        },
    }


def run_state_transition_analysis(cohort: Dict[str, Any]) -> Dict[str, Any]:
    sleep_by_user = cohort["sleep_by_user"]
    bandit_by_user = cohort["bandit_by_user"]
    users = cohort["users"]

    counts = [[0] * 4 for _ in range(4)]
    state_counts = [0] * 4
    total_transitions = 0
    hmm_sequences: List[List[Dict[str, Any]]] = []

    first_late_users = 0
    returned_48h = 0
    recovered_48h = 0
    stayed_out_of_s3_48h = 0

    for uid in users:
        s_map = sleep_by_user[uid]
        b_map = bandit_by_user[uid]
        dates = sorted(set(s_map.keys()) | set(b_map.keys()))
        if not dates:
            continue
        states_seq: List[Tuple[dt.date, int, Optional[Dict[str, Any]], Optional[Dict[str, Any]]]] = []
        obs_seq: List[Dict[str, Any]] = []
        for cdate in dates:
            sr = s_map.get(cdate)
            br = b_map.get(cdate)
            st = classify_observable_state(sr, br)
            state_counts[st] += 1
            d_obj = parse_cycle_date(cdate)
            states_seq.append((d_obj, st, sr, br))
            obs_seq.append(_extract_hmm_obs(sr, br))
        hmm_sequences.append(obs_seq)

        for i in range(len(states_seq) - 1):
            d_cur, st_cur, _, _ = states_seq[i]
            d_nxt, st_nxt, _, _ = states_seq[i + 1]
            # Consecutive sleep cycle transition (gap == 1 day; tolerate up to 2 if gap logged)
            if 1 <= (d_nxt - d_cur).days <= 2:
                counts[st_cur][st_nxt] += 1
                total_transitions += 1

        # First late night -> 48h gentle return & recovery check
        first_late_idx: Optional[int] = None
        for idx, (_d, _st, sr, _br) in enumerate(states_seq):
            if sr is not None and sr.get("isEarlySleep") is False:
                first_late_idx = idx
                break
        if first_late_idx is not None:
            first_late_date = states_seq[first_late_idx][0]
            # Only evaluate users who have at least 1 calendar opportunity or count all users honestly
            followup = [
                item
                for item in states_seq[first_late_idx + 1 :]
                if 1 <= (item[0] - first_late_date).days <= 2
            ]
            # Exclude edge case where first late night is literally the last recorded cycle only if needed;
            # here include all users with a first late night and report cohort coverage transparently.
            first_late_users += 1
            has_return = any(
                (br is None or _safe_float(br["features"].get("consecutiveIgnoredDays"), 0.0) == 0.0)
                for (_d, _st, _sr, br) in followup
            )
            has_recovery = any(
                (
                    st == 0
                    or (
                        sr is not None
                        and (
                            bool(sr.get("isEarlySleep"))
                            or bool(sr.get("isGentleShiftWin"))
                            or bool(sr.get("actionCompleted"))
                        )
                    )
                )
                for (_d, st, sr, _br) in followup
            )
            entered_s3 = any(st == 3 for (_d, st, _sr, _br) in followup)
            if has_return:
                returned_48h += 1
            if has_recovery:
                recovered_48h += 1
            if followup and not entered_s3:
                stayed_out_of_s3_48h += 1

    # Empirical MLE matrix (with fallback to uniform if a state had 0 outgoing transitions)
    markov_mle = [
        _normalize_row(counts[i], prior=0.0 if sum(counts[i]) > 0 else 1.0)
        for i in range(4)
    ]
    markov_laplace = [_normalize_row(counts[i], prior=0.25) for i in range(4)]
    em_hmm = fit_em_hmm_4state(hmm_sequences)

    return {
        "states": [
            {"id": sid, "label": STATE_LABELS[sid], "observedNights": state_counts[i]}
            for i, sid in enumerate(STATE_IDS)
        ],
        "totalTransitions": total_transitions,
        "markovCounts": counts,
        "markovTransitionMatrix": markov_mle,
        "markovLaplaceMatrix": markov_laplace,
        "markovStationaryDist": _stationary_distribution(markov_mle),
        "emHmm": em_hmm,
        "firstLateNight48h": {
            "usersWithFirstLateNight": first_late_users,
            "totalUsers": len(users),
            "gentleReturnCount": returned_48h,
            "gentleReturnRate": (returned_48h / first_late_users) if first_late_users else None,
            "recoveryCount": recovered_48h,
            "recoveryRate": (recovered_48h / first_late_users) if first_late_users else None,
            "avoidedS3Count": stayed_out_of_s3_48h,
            "avoidedS3Rate": (
                (stayed_out_of_s3_48h / first_late_users) if first_late_users else None
            ),
        },
    }


# ---------------------------------------------------------------------------
# GroupKFold Cross-Validation + Feature Attribution (fresh & gentle_shift_win)
# ---------------------------------------------------------------------------

def evaluate_outcome_target(
    joined_rows: Sequence[Dict[str, Any]],
    target_name: str,
    n_folds: int = 5,
    l2: float = 1.5,
    backends: Optional[Dict[str, bool]] = None,
) -> Dict[str, Any]:
    usable: List[Tuple[str, List[float], int]] = []
    for row in joined_rows:
        sr = row["sleep"]
        if sr is None:
            continue
        if target_name == "fresh":
            energy = sr.get("morningEnergy")
            if energy not in ("fresh", "okay", "groggy"):
                continue
            y_val = 1 if energy == "fresh" else 0
        elif target_name == "gentle_shift_win":
            gsw = sr.get("isGentleShiftWin")
            if not isinstance(gsw, bool):
                continue
            y_val = 1 if gsw else 0
        else:
            raise ValueError(f"Unsupported target: {target_name}")
        usable.append((row["userHash"], row["x"], y_val))

    if len(usable) < 8:
        return {"target": target_name, "error": f"Insufficient rows ({len(usable)})"}

    groups = [u[0] for u in usable]
    x_all = [u[1] for u in usable]
    y_all = [u[2] for u in usable]
    splits = make_group_kfold(groups, n_splits=n_folds)

    oof_prob = [0.0] * len(usable)
    seen_test_count = [0] * len(usable)
    fold_weights: List[List[float]] = []
    fold_metrics: List[Dict[str, Any]] = []
    max_user_overlap = 0

    for f_idx, (tr, te) in enumerate(splits):
        tr_users = {groups[i] for i in tr}
        te_users = {groups[i] for i in te}
        overlap = len(tr_users & te_users)
        if overlap > max_user_overlap:
            max_user_overlap = overlap
        scaler = StandardScaler.fit([x_all[i] for i in tr])
        z_tr = scaler.transform([x_all[i] for i in tr])
        z_te = scaler.transform([x_all[i] for i in te])
        model = L2LogisticModel.fit(z_tr, [y_all[i] for i in tr], l2=l2)
        fold_weights.append(model.weights[:])
        preds = model.predict_proba(z_te)
        for pos, row_idx in enumerate(te):
            oof_prob[row_idx] = preds[pos]
            seen_test_count[row_idx] += 1
        fm = compute_binary_metrics([y_all[i] for i in te], preds)
        fm["fold"] = f_idx + 1
        fm["nUsers"] = len(te_users)
        fold_metrics.append(fm)

    oof_summary = compute_binary_metrics(y_all, oof_prob)

    # Full-cohort standardized fit for clean attribution table
    full_scaler = StandardScaler.fit(x_all)
    z_full = full_scaler.transform(x_all)
    full_model = L2LogisticModel.fit(z_full, y_all, l2=l2)

    attributions: List[Dict[str, Any]] = []
    n_f = len(fold_weights)
    for j, fname in enumerate(FEATURE_NAMES):
        beta = full_model.weights[j]
        fw = [fold_weights[f][j] for f in range(n_f)]
        fw_mean = sum(fw) / n_f
        fw_std = math.sqrt(sum((v - fw_mean) ** 2 for v in fw) / max(1, n_f))
        mean_abs_linear_contrib = sum(abs(beta * z_full[i][j]) for i in range(len(z_full))) / len(z_full)
        attributions.append(
            {
                "feature": fname,
                "labelZh": FEATURE_LABELS_ZH.get(fname, fname),
                "stdWeight": beta,
                "foldStd": fw_std,
                "oddsRatioPerSd": math.exp(max(-10.0, min(10.0, beta))),
                "meanAbsContrib": mean_abs_linear_contrib,
                "direction": "+" if beta >= 0 else "-",
            }
        )
    attributions.sort(key=lambda item: abs(item["stdWeight"]), reverse=True)

    optional_lgb: Optional[Dict[str, Any]] = None
    if backends and backends.get("numpy") and backends.get("lightgbm"):
        try:
            import lightgbm as lgb  # type: ignore
            import numpy as np  # type: ignore

            x_np = np.asarray(x_all, dtype=float)
            y_np = np.asarray(y_all, dtype=int)
            oof_lgb = np.zeros(len(usable), dtype=float)
            for tr, te in splits:
                clf = lgb.LGBMClassifier(
                    max_depth=3,
                    num_leaves=6,
                    min_child_samples=15,
                    n_estimators=60,
                    learning_rate=0.05,
                    reg_alpha=1.0,
                    reg_lambda=2.0,
                    random_state=42,
                    verbose=-1,
                )
                clf.fit(x_np[tr], y_np[tr])
                oof_lgb[te] = clf.predict_proba(x_np[te])[:, 1]
            optional_lgb = compute_binary_metrics(y_all, oof_lgb.tolist())
            optional_lgb["backend"] = "lightgbm_shallow_tree"
            if backends.get("shap"):
                import shap  # type: ignore

                clf_full = lgb.LGBMClassifier(
                    max_depth=3,
                    num_leaves=6,
                    min_child_samples=15,
                    n_estimators=60,
                    learning_rate=0.05,
                    reg_alpha=1.0,
                    reg_lambda=2.0,
                    random_state=42,
                    verbose=-1,
                )
                clf_full.fit(x_np, y_np)
                explainer = shap.TreeExplainer(clf_full)
                sv = explainer.shap_values(x_np)
                if isinstance(sv, list):
                    sv = sv[1]
                mean_shap = np.mean(np.abs(sv), axis=0).tolist()
                optional_lgb["meanAbsShap"] = {
                    fname: round(float(val), 6)
                    for fname, val in zip(FEATURE_NAMES, mean_shap)
                }
        except Exception as exc:
            optional_lgb = {"backend": "lightgbm_fallback", "note": str(exc)}

    return {
        "target": target_name,
        "nRows": len(usable),
        "nUsers": len(set(groups)),
        "nFolds": len(splits),
        "zeroUserLeakageVerified": (
            max_user_overlap == 0 and all(c == 1 for c in seen_test_count)
        ),
        "oofMetrics": oof_summary,
        "foldMetrics": fold_metrics,
        "intercept": full_model.intercept,
        "attributions": attributions,
        "optionalLightgbm": optional_lgb,
    }


# ---------------------------------------------------------------------------
# Realistic Synthetic Campus Cohort Generator (24 SJTU students x 14 nights)
# ---------------------------------------------------------------------------

def generate_synthetic_cohort(
    n_users: int = 24, n_nights: int = 14, seed: int = 20261208
) -> List[Dict[str, Any]]:
    """Generate a realistic 24 x 14 = 336-night anonymized SJTU student cohort."""
    rng = random.Random(seed)
    start_date = dt.date(2026, 11, 24)
    archetypes = ("autonomy", "ddl_crunch", "scroll_hook", "burnout_mixed")
    bundles: List[Dict[str, Any]] = []

    for u in range(n_users):
        arch = archetypes[u % len(archetypes)]
        user_hash = f"anon_{u + 1:02d}{seed + u * 7919:010x}"[:17]
        base_bed = {
            "autonomy": 1435.0,
            "ddl_crunch": 1445.0,
            "scroll_hook": 1470.0,
            "burnout_mixed": 1455.0,
        }[arch] + rng.gauss(0.0, 18.0)
        target_bed = 1415.0  # 23:35
        user_intercept = rng.gauss(0.0, 0.20)
        bed_history: List[float] = [base_bed + rng.gauss(0.0, 22.0) for _ in range(5)]

        late_streak = 0
        ignored_days = 0
        rated_good = 0
        rated_base = 0
        rated_total = 0

        # Online Stage 1 posterior state for logging policy (with 0.24 exploration floor)
        obs_post: Dict[str, Dict[str, Tuple[float, float]]] = {
            b: {arm: (0.0, 0.0) for arm in ARMS} for b in BUCKETS
        }
        arm_pulls: Dict[str, Dict[str, int]] = {
            b: {arm: 0 for arm in ARMS} for b in BUCKETS
        }

        sleep_rows: List[Dict[str, Any]] = []
        bandit_rows: List[Dict[str, Any]] = []

        for d in range(n_nights):
            cdate = start_date + dt.timedelta(days=d)
            cdate_str = cdate.isoformat()
            weekday = cdate.weekday()  # 0=Mon..6=Sun

            recent7 = sorted(bed_history[-7:])
            med_bed = recent7[len(recent7) // 2]
            q1 = percentile_linear(recent7, 25.0)
            q3 = percentile_linear(recent7, 75.0)
            iqr_bed = max(10.0, q3 - q1)

            # Campus DDL wave (heavier Tue-Thu and week 2 midterms)
            ddl_base = 0.55 if arch == "ddl_crunch" else (0.30 if arch == "burnout_mixed" else 0.18)
            if weekday in (1, 2, 3):
                ddl_base += 0.20
            if d in (5, 6, 10, 11):
                ddl_base += 0.15
            ddl48 = 0
            for _ in range(4):
                if rng.random() < min(0.85, ddl_base):
                    ddl48 += 1
            ddl12 = 1 if (ddl48 >= 1 and rng.random() < (0.45 if arch == "ddl_crunch" else 0.22)) else 0
            if ddl48 >= 3 and rng.random() < 0.35:
                ddl12 = 2

            # Decide openNightMin & micro-psych bucket
            if arch == "scroll_hook":
                open_min = rng.gauss(1475.0, 32.0)
            elif arch == "ddl_crunch":
                open_min = rng.gauss(1425.0 + 18.0 * ddl12, 30.0)
            elif arch == "autonomy":
                open_min = rng.gauss(1390.0, 28.0)
            else:
                open_min = rng.gauss(1440.0 + 10.0 * min(late_streak, 3), 38.0)
            open_min = max(1290.0, min(1560.0, round(open_min)))

            used_leisure = rng.random() < (
                0.62 if arch == "autonomy" else (0.42 if open_min < 1455 else 0.25)
            )
            snooze_cnt = (
                2
                if rng.random() < (0.18 if arch == "scroll_hook" else 0.08)
                else (1 if rng.random() < 0.28 else 0)
            )
            has_proof = rated_total >= 6 and rated_good >= 2 and rated_base >= 2

            if open_min >= 1470 or (used_leisure and open_min >= 1445):
                bucket = "scroll_paralysis"
                phase = "scroll_paralysis"
            elif ddl12 >= 1 or ddl48 >= 2:
                bucket = "ddl_rumination"
                phase = "ddl_rumination"
            else:
                bucket = "autonomy_window"
                phase = "autonomy_reclaim"

            # Silence mode (Stage 1 safety rules)
            if open_min >= 1530 or ignored_days >= 2:
                silence_mode = "silent_backoff"
            elif ddl12 >= 2:
                silence_mode = "in_app_only"
            else:
                silence_mode = "deliver_normal"

            # Window shift decision
            if ddl12 >= 1:
                window_shift = "relax_ddl_night"
            elif late_streak >= 1 or iqr_bed > 60:
                window_shift = "hold_baseline"
            else:
                window_shift = "shift_earlier_15"

            # Logging policy: Stage 1 TS with realistic exploration floor (0.24 for healthy ESS)
            log_probs = _ts_action_probs(
                bucket, obs_post[bucket], rng, mc_draws=128, epsilon_floor=0.24
            )
            draw = rng.random()
            cum = 0.0
            chosen_arm = ARMS[-1]
            for arm in ARMS:
                cum += log_probs[arm]
                if draw <= cum:
                    chosen_arm = arm
                    break
            propensity = round(log_probs[chosen_arm], 4)

            # True heterogeneous treatment effect (depends on bucket + continuous context)
            # Clear within-bucket feature interactions distinguish Contextual Bandit from coarse buckets
            arm_lift = 0.0
            if chosen_arm == "guilt_free_20m":
                arm_lift += 0.95 if (not used_leisure and open_min < 1445) else -0.55
                arm_lift -= 0.70 * ddl12
                arm_lift += 0.35 if bucket == "autonomy_window" else -0.25
            elif chosen_arm == "park_one_ddl":
                arm_lift += 1.05 * min(ddl12, 1) + 0.55 * (1.0 if ddl48 >= 2 else 0.0)
                arm_lift -= 0.65 if ddl48 == 0 else 0.0
                arm_lift += 0.25 if open_min <= 1455 and ddl48 >= 1 else 0.0
            elif chosen_arm == "breath_447":
                arm_lift += 0.85 if open_min >= 1455 else -0.40
                arm_lift += 0.65 if used_leisure else -0.20
                arm_lift += 0.45 * min(snooze_cnt, 2)
                arm_lift -= 0.50 if (ddl12 >= 1 and open_min < 1455) else 0.0
            elif chosen_arm == "morning_capsule":
                arm_lift += 1.05 if has_proof else -0.15
                arm_lift += 0.75 if (bucket == "autonomy_window" and used_leisure) else 0.0
                arm_lift += 0.45 if late_streak >= 2 else 0.0
                arm_lift -= 0.45 * ddl12

            # Action acceptance probability
            z_accept = (
                0.45
                + user_intercept
                + 1.05 * arm_lift
                - 0.26 * ddl12
                - 0.22 * snooze_cnt
                - 0.18 * min(late_streak, 4)
                + 0.35 * (1.0 if has_proof else 0.0)
                - 0.28 * ignored_days
            )
            action_done = rng.random() < _sigmoid(z_accept)

            # Bedtime shift relative to recent 7-night median
            shift_min = (
                -22.0 * (1.0 if action_done else 0.0)
                - 16.0 * arm_lift
                + 26.0 * ddl12
                + 7.0 * ddl48
                + 10.0 * snooze_cnt
                + 0.20 * (open_min - med_bed)
                + 0.10 * (iqr_bed - 30.0)
                + 5.0 * min(late_streak, 4)
                - 9.0 * (1.0 if has_proof else 0.0)
                + rng.gauss(0.0, 16.0)
            )
            bedtime_min = max(1320.0, min(1680.0, med_bed + shift_min))
            gentle_threshold = med_bed - 10.0 if med_bed > target_bed + 25 else target_bed + 5.0
            is_early = bedtime_min <= target_bed + 10.0
            is_gentle_win = is_early or (bedtime_min <= gentle_threshold)

            wake_min = max(
                410.0,
                min(585.0, 455.0 + 0.18 * (bedtime_min - 1440.0) + rng.gauss(0.0, 18.0)),
            )

            def _fmt_hhmm(total_min: float) -> str:
                m_int = int(round(total_min)) % 1440
                return f"{m_int // 60:02d}:{m_int % 60:02d}"

            # Morning energy (about 12% unrated to test missing-value robustness)
            z_fresh = (
                0.10
                + user_intercept
                + 0.85 * (1.0 if is_early else 0.0)
                + 0.70 * (1.0 if is_gentle_win else 0.0)
                + 0.55 * (1.0 if action_done else 0.0)
                - 0.48 * ddl12
                - 0.18 * ddl48
                - 0.015 * (iqr_bed - 30.0)
                - 0.26 * min(late_streak, 4)
                - 0.25 * snooze_cnt
                + 0.30 * (1.0 if used_leisure and action_done else 0.0)
                - 0.010 * (open_min - 1420.0)
                - 0.25 * ignored_days
                + rng.gauss(0.0, 0.35)
            )
            is_rated = rng.random() < 0.88
            morning_energy: Optional[str] = None
            if is_rated:
                p_fresh = _sigmoid(z_fresh)
                u_e = rng.random()
                if u_e < p_fresh:
                    morning_energy = "fresh"
                elif u_e < p_fresh + (1.0 - p_fresh) * 0.58:
                    morning_energy = "okay"
                else:
                    morning_energy = "groggy"

            # Reason & blocker labels
            if ddl12 >= 1 or ddl48 >= 2:
                reason_id = "ddl_rush"
            elif bucket == "scroll_paralysis":
                reason_id = "busy_phone"
            elif arch == "burnout_mixed" and late_streak >= 2:
                reason_id = "low_mood"
            else:
                reason_id = "depleted_revenge"

            blocker: Optional[str] = None
            if not action_done:
                if ddl12 >= 1 or ddl48 >= 2:
                    blocker = "ddl_sudden"
                elif bucket == "scroll_paralysis":
                    blocker = "phone_hook"
                elif reason_id == "low_mood":
                    blocker = "dorm_or_mood"
                else:
                    blocker = "revenge_play"

            # Retention / non-disengagement probability (includes realistic occasional 2-day silence)
            p_ret = _sigmoid(
                1.35
                - 0.55 * max(0, late_streak)
                - (0.85 if ignored_days >= 1 else 0.0)
                + (0.95 if silence_mode == "silent_backoff" else 0.0)
                + (0.55 if action_done else -0.25)
                + (-0.45 if arch == "burnout_mixed" else 0.0)
            )
            retained = rng.random() < p_ret

            # Composite delayed reward r_t matching docs/22 Section 3.2 C
            r_accept = 1.0 if action_done else 0.0
            if is_gentle_win:
                r_sleep = 1.0
            elif bedtime_min <= med_bed + 12.0:
                r_sleep = 0.4
            else:
                r_sleep = 0.0
            r_ret = 1.0 if retained else 0.0
            if morning_energy is not None:
                r_feel = {"fresh": 1.0, "okay": 0.5, "groggy": 0.0}[morning_energy]
                reward = 0.25 * r_accept + 0.35 * r_sleep + 0.25 * r_feel + 0.15 * r_ret
            else:
                # Redistribute 0.25 proportionally across 0.25 / 0.35 / 0.15 (sum 0.75)
                reward = (0.25 * r_accept + 0.35 * r_sleep + 0.15 * r_ret) / 0.75
            reward = round(max(0.0, min(1.0, reward)), 4)

            # Keep last night occasionally unsettled? Leave ~96% settled (all except very few last nights)
            reward_settled = not (d == n_nights - 1 and u % 8 == 7)

            sleep_rows.append(
                {
                    "cycleDate": cdate_str,
                    "dayIndex": d + 1,
                    "bedtime": _fmt_hhmm(bedtime_min),
                    "wakeTime": _fmt_hhmm(wake_min),
                    "isEarlySleep": is_early,
                    "isGentleShiftWin": is_gentle_win,
                    "actionCompleted": action_done,
                    "reasonId": reason_id,
                    "experienceBlocker": blocker,
                    "morningEnergy": morning_energy,
                }
            )
            bandit_rows.append(
                {
                    "cycleDate": cdate_str,
                    "phase": phase,
                    "contextBucket": bucket,
                    "chosenArm": chosen_arm,
                    "propensity": propensity,
                    "windowShift": window_shift,
                    "silenceMode": silence_mode,
                    "features": {
                        "openNightMin": int(open_min),
                        "medianBed7dMin": int(round(med_bed)),
                        "iqrBed7dMin": int(round(iqr_bed)),
                        "ddlDue12hCnt": int(ddl12),
                        "ddlDue48hCnt": int(ddl48),
                        "usedLeisure20m": bool(used_leisure),
                        "snoozeCount": int(snooze_cnt),
                        "lateStreakDays": int(late_streak),
                        "consecutiveIgnoredDays": int(ignored_days),
                        "hasPersonalProof": bool(has_proof),
                    },
                    "rewardSettled": reward_settled,
                    "rewardValue": reward if reward_settled else None,
                }
            )

            # Update online state for next night
            bed_history.append(bedtime_min)
            if is_early or (is_gentle_win and action_done):
                late_streak = 0
            else:
                late_streak = min(14, late_streak + 1)
            if retained:
                ignored_days = 0
            else:
                ignored_days = min(7, ignored_days + 1)
            if morning_energy is not None:
                rated_total += 1
                if is_early or action_done:
                    rated_good += 1
                else:
                    rated_base += 1
            if reward_settled:
                ps, pf = obs_post[bucket][chosen_arm]
                obs_post[bucket][chosen_arm] = (
                    STAGE1_DECAY_GAMMA * ps + reward,
                    STAGE1_DECAY_GAMMA * pf + (1.0 - reward),
                )
                arm_pulls[bucket][chosen_arm] += 1

        bundles.append(
            {
                "ok": True,
                "schemaVersion": SCHEMA_VERSION,
                "userHash": user_hash,
                "exportedAt": "2026-12-08T10:00:00.000Z",
                "privacyGuarantee": (
                    "Only anonymized sleep cycle indices, timing features, discrete enums, "
                    "propensity, and composite reward. Zero names, push endpoints, or DDL titles."
                ),
                "summary": {
                    "totalRecordedNights": len(sleep_rows),
                    "ratedMorningNights": sum(
                        1 for r in sleep_rows if r["morningEnergy"] is not None
                    ),
                    "decisionLogCount": len(bandit_rows),
                    "settledBanditCount": sum(
                        1 for r in bandit_rows if r["rewardSettled"]
                    ),
                },
                "sleepTrajectories": sleep_rows,
                "banditTrajectories": bandit_rows,
                "banditPosteriors": {
                    f"{b}:{arm}": {
                        "obsSuccess": round(obs_post[b][arm][0], 4),
                        "obsFail": round(obs_post[b][arm][1], 4),
                        "pulls": arm_pulls[b][arm],
                        "updatedAt": "2026-12-08T10:00:00.000Z",
                    }
                    for b in BUCKETS
                    for arm in ARMS
                },
            }
        )
    return bundles


# ---------------------------------------------------------------------------
# Report Building & Policy Export
# ---------------------------------------------------------------------------

def build_policy_payload(result: Dict[str, Any]) -> Dict[str, Any]:
    ope = result["ope"]
    trans = result["stateTransition"]
    return {
        "schemaVersion": POLICY_SCHEMA_VERSION,
        "sourceDataSchema": SCHEMA_VERSION,
        "generatedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "cohortSummary": result["cohortSummary"],
        "promotionGate": ope["promotionGate"],
        "opeSnapshot": {
            pid: {
                "ips": round(pdata["ips"], 5),
                "snips": round(pdata["snips"], 5),
                "dr": round(pdata["dr"], 5),
                "drCi95": [round(pdata["drCi95"][0], 5), round(pdata["drCi95"][1], 5)],
                "ess": round(pdata["ess"], 2),
                "clipRate": round(pdata["clipRate"], 4),
            }
            for pid, pdata in ope["policies"].items()
        },
        "pairedDrDiffs": {
            k: {
                "diff": round(v["diff"], 5),
                "ci95": [round(v["ci95"][0], 5), round(v["ci95"][1], 5)],
                "pPositive": round(v["pPositive"], 4),
            }
            for k, v in ope["pairedDrDiffs"].items()
        },
        "contextualBandit": ope["exportedBanditModel"],
        "outcomeAttributions": {
            tgt: [
                {
                    "feature": a["feature"],
                    "stdWeight": round(a["stdWeight"], 6),
                    "foldStd": round(a["foldStd"], 6),
                    "oddsRatioPerSd": round(a["oddsRatioPerSd"], 5),
                    "meanAbsContrib": round(a["meanAbsContrib"], 6),
                }
                for a in result["outcomes"][tgt].get("attributions", [])
            ]
            for tgt in ("fresh", "gentle_shift_win")
            if "attributions" in result["outcomes"][tgt]
        },
        "stateTransition4x4": {
            "stateIds": list(STATE_IDS),
            "markovMle": [
                [round(v, 5) for v in row] for row in trans["markovTransitionMatrix"]
            ],
            "emHmm": [
                [round(v, 5) for v in row] for row in trans["emHmm"]["transitionMatrix"]
            ],
            "firstLateNight48h": trans["firstLateNight48h"],
        },
    }


def _display_width(text: str) -> int:
    return sum(2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1 for ch in text)


def _pad_right(text: str, width: int) -> str:
    return text + " " * max(0, width - _display_width(text))


def _pad_left(text: str, width: int) -> str:
    return " " * max(0, width - _display_width(text)) + text


def format_report_text(result: Dict[str, Any], is_self_test: bool = False) -> str:
    cs = result["cohortSummary"]
    be = result["backends"]
    ope = result["ope"]
    trans = result["stateTransition"]
    lines: List[str] = []

    title = (
        "=== 晚安小记 Stage 2 离线反事实评估报告 (Self-Test 合成队列) ==="
        if is_self_test
        else "=== 晚安小记 Stage 2 离线反事实评估报告 ==="
    )
    lines.append(title)
    lines.append(
        f"数据契约: {SCHEMA_VERSION} | PII 防火墙: PASS (0 敏感键) | "
        f"可选加速库: numpy={be['numpy']}, lightgbm={be['lightgbm']}, shap={be['shap']}"
    )
    lines.append(
        f"队列规模: {cs['nUsers']} 名匿名同学 | 睡眠轨迹 {cs['nSleepRows']} 条 | "
        f"决策轨迹 {cs['nBanditRows']} 条 | 已结算 {cs['nSettledRows']} 条 | "
        f"有晨起体感 {cs['nRatedMorningRows']} 条"
    )
    lines.append("")

    # 1. OPE Table
    lines.append(
        f"[1] 离线反事实策略评估 (OPE, w_max={ope['wMax']:.1f}, "
        f"按 userHash 聚类 Bootstrap={ope['nBootstrap']} 次, 95% CI)"
    )
    lines.append(f"    日志实际平均奖励: {ope['loggingMeanReward']:.4f} | 外推触发率(deliver_normal): {ope['loggingDeliverNormalRate']*100:.1f}%")
    lines.append(
        "    "
        + _pad_right("策略", 26)
        + " "
        + _pad_left("IPS", 7)
        + " "
        + _pad_left("SNIPS", 7)
        + " "
        + _pad_left("SNIPS 95% CI", 18)
        + " "
        + _pad_left("DR(截断)", 9)
        + " "
        + _pad_left("DR 95% CI", 18)
        + " "
        + _pad_left("ESS", 6)
        + " "
        + _pad_left("截断率", 7)
    )
    for pid in ("static_fixed_baseline", "stage1_bucket_ts", "logreg_contextual_bandit"):
        p = ope["policies"][pid]
        snips_ci = f"[{p['snipsCi95'][0]:.4f}, {p['snipsCi95'][1]:.4f}]"
        dr_ci = f"[{p['drCi95'][0]:.4f}, {p['drCi95'][1]:.4f}]"
        lines.append(
            "    "
            + _pad_right(pid, 26)
            + f" {p['ips']:>7.4f} {p['snips']:>7.4f} {snips_ci:>18} "
            + f"{p['dr']:>9.4f} {dr_ci:>18} {p['ess']:>6.1f} {p['clipRate']*100:>6.1f}%"
        )
    lines.append("    配对 DR 差值 (聚类 Bootstrap 95% CI):")
    for key, label in (
        ("stage1_vs_static", "Stage1 TS - 静态基线"),
        ("logreg_vs_static", "L2 Bandit - 静态基线"),
        ("logreg_vs_stage1", "L2 Bandit - Stage1 TS"),
    ):
        d = ope["pairedDrDiffs"][key]
        lines.append(
            f"      - {_pad_right(label, 24)}: {d['diff']:+.4f}  "
            f"95% CI [{d['ci95'][0]:+.4f}, {d['ci95'][1]:+.4f}]  "
            f"(P(>0)={d['pPositive']*100:.1f}%)"
        )
    gate = ope["promotionGate"]
    lines.append(f"    上线闸门建议: {gate['recommendedRollout']}")
    lines.append("")

    # 2. 4-State Markov & EM HMM
    lines.append("[2] 4 状态睡眠心理转移模型 (S0稳态顺轨 / S1自由补偿 / S2 DDL应激 / S3倦怠疏离)")
    occ_str = " | ".join(
        f"{s['id']}({s['label']}): {s['observedNights']}晚" for s in trans["states"]
    )
    lines.append(f"    观测夜数分布: {occ_str} (有效相邻转移 {trans['totalTransitions']} 次)")
    lines.append("    (a) 经验 4x4 Markov 转移概率矩阵 (行 -> 列, 每行和=1.0000):")
    lines.append("          " + " ".join(f"{sid:>8}" for sid in STATE_IDS) + "    行和")
    for i, sid in enumerate(STATE_IDS):
        row = trans["markovTransitionMatrix"][i]
        lines.append(
            f"      {sid}  " + " ".join(f"{v:>8.4f}" for v in row) + f"  {sum(row):.4f}"
        )
    hmm = trans["emHmm"]
    lines.append(
        f"    (b) 轻量 EM 隐状态 HMM 4x4 转移矩阵 (迭代 {hmm['iterations']} 轮, "
        f"LL: {hmm['initialLogLikelihood']:.2f} -> {hmm['finalLogLikelihood']:.2f}):"
    )
    lines.append("          " + " ".join(f"{sid:>8}" for sid in STATE_IDS) + "    行和")
    for i, sid in enumerate(STATE_IDS):
        row = hmm["transitionMatrix"][i]
        lines.append(
            f"      {sid}  " + " ".join(f"{v:>8.4f}" for v in row) + f"  {sum(row):.4f}"
        )
    fl = trans["firstLateNight48h"]
    if fl["usersWithFirstLateNight"] > 0:
        lines.append(
            f"    首次晚睡后 48 小时关键指标 (触发人数 {fl['usersWithFirstLateNight']}/{fl['totalUsers']}):"
        )
        lines.append(
            f"      - 48h 温和回访率 (至少1晚主动交互, 连续忽略=0): "
            f"{fl['gentleReturnCount']}/{fl['usersWithFirstLateNight']} "
            f"({fl['gentleReturnRate']*100:.1f}%)"
        )
        lines.append(
            f"      - 48h 睡眠/动作恢复率 (回S0或完成动作/早睡/阶梯窗): "
            f"{fl['recoveryCount']}/{fl['usersWithFirstLateNight']} "
            f"({fl['recoveryRate']*100:.1f}%)"
        )
        lines.append(
            f"      - 48h 未滑入 S3 倦怠风险比例: "
            f"{fl['avoidedS3Count']}/{fl['usersWithFirstLateNight']} "
            f"({fl['avoidedS3Rate']*100:.1f}%)"
        )
    lines.append("")

    # 3. GroupKFold CV & Feature Attribution
    lines.append("[3] 按 userHash 分组交叉验证 (GroupKFold) 与标准化特征归因表")
    for tgt, title_zh in (
        ("fresh", "次日晨起清爽 (morningEnergy == 'fresh')"),
        ("gentle_shift_win", "当晚阶梯窗胜利 (isGentleShiftWin == True)"),
    ):
        o = result["outcomes"][tgt]
        if "error" in o:
            lines.append(f"    目标 {tgt}: {o['error']}")
            continue
        m = o["oofMetrics"]
        auc_txt = f"{m['rocAuc']:.4f}" if m["rocAuc"] is not None else "N/A"
        lines.append(
            f"    目标: {title_zh} | 样本={o['nRows']} ({o['nUsers']}人, {o['nFolds']}折) | "
            f"零用户泄漏={o['zeroUserLeakageVerified']}"
        )
        lines.append(
            f"      OOF 正例率={m['posRate']*100:.1f}% | ROC-AUC={auc_txt} | "
            f"LogLoss={m['logLoss']:.4f} | Brier={m['brier']:.4f} | BalAcc={m['balancedAcc']:.4f}"
        )
        if o.get("optionalLightgbm") and o["optionalLightgbm"].get("rocAuc") is not None:
            lm = o["optionalLightgbm"]
            lines.append(
                f"      [可选加速 LightGBM 浅树] OOF ROC-AUC={lm['rocAuc']:.4f} | LogLoss={lm['logLoss']:.4f}"
            )
        lines.append(
            "      "
            + _pad_right("特征名", 24)
            + " "
            + _pad_left("标准化权重", 10)
            + " "
            + _pad_left("折间Std", 8)
            + " "
            + _pad_left("OR/1SD", 8)
            + " "
            + _pad_left("平均|贡献|", 10)
            + "  说明"
        )
        for a in o["attributions"]:
            lines.append(
                f"      {a['feature']:<24} {a['stdWeight']:>+10.4f} {a['foldStd']:>8.4f} "
                f"{a['oddsRatioPerSd']:>8.3f} {a['meanAbsContrib']:>10.4f}  {a['labelZh']}"
            )
        lines.append("")

    text = "\n".join(lines).rstrip() + "\n"
    if MIDDLE_DOT in text:
        raise RuntimeError("Guardrail violation: U+00B7 detected in generated report text")
    return text


def evaluate_bundles(
    bundles: Sequence[Dict[str, Any]],
    n_folds: int = 5,
    l2: float = 1.5,
    w_max: float = 10.0,
    n_bootstrap: int = 500,
    seed: int = 20261208,
    static_arm: str = "breath_447",
) -> Dict[str, Any]:
    validated = [validate_bundle(b, f"bundle[{i}]") for i, b in enumerate(bundles)]
    backends = detect_optional_backends()
    cohort = flatten_cohort(validated)
    ope = run_ope_evaluation(
        cohort["joined_rows"],
        n_folds=n_folds,
        l2=l2,
        w_max=w_max,
        n_bootstrap=n_bootstrap,
        seed=seed,
        static_arm=static_arm,
    )
    trans = run_state_transition_analysis(cohort)
    outcomes = {
        "fresh": evaluate_outcome_target(
            cohort["joined_rows"], "fresh", n_folds=n_folds, l2=l2, backends=backends
        ),
        "gentle_shift_win": evaluate_outcome_target(
            cohort["joined_rows"],
            "gentle_shift_win",
            n_folds=n_folds,
            l2=l2,
            backends=backends,
        ),
    }
    return {
        "schemaVersion": SCHEMA_VERSION,
        "backends": backends,
        "cohortSummary": {
            "nUsers": len(cohort["users"]),
            "nSleepRows": len(cohort["all_sleep_rows"]),
            "nBanditRows": len(cohort["all_bandit_rows"]),
            "nJoinedRows": len(cohort["joined_rows"]),
            "nSettledRows": ope["nSettled"],
            "nRatedMorningRows": sum(
                1
                for r in cohort["all_sleep_rows"]
                if r.get("morningEnergy") in ("fresh", "okay", "groggy")
            ),
        },
        "ope": ope,
        "stateTransition": trans,
        "outcomes": outcomes,
    }


# ---------------------------------------------------------------------------
# Comprehensive Self-Test Mode (24 students x 14 nights = 336 trajectories)
# ---------------------------------------------------------------------------

def run_self_test(
    n_bootstrap: int = 500,
    w_max: float = 10.0,
    n_folds: int = 5,
    l2: float = 1.5,
    seed: int = 20261208,
    export_policy_path: Optional[str] = None,
    report_json_path: Optional[str] = None,
    quiet: bool = False,
) -> int:
    checks: List[Tuple[str, bool, str]] = []

    def record(name: str, ok: bool, detail: str) -> None:
        checks.append((name, ok, detail))

    # 1. Construct 24 x 14 = 336 cohort
    bundles = generate_synthetic_cohort(n_users=24, n_nights=14, seed=seed)
    total_sleep = sum(len(b["sleepTrajectories"]) for b in bundles)
    total_bandit = sum(len(b["banditTrajectories"]) for b in bundles)
    record(
        "synthetic_cohort_shape",
        len(bundles) == 24 and total_sleep == 336 and total_bandit == 336,
        f"users={len(bundles)}, sleep={total_sleep}, bandit={total_bandit}",
    )

    # 2. PII Firewall negative tests (must reject every sensitive payload)
    poison_cases = [
        ("displayName", {"schemaVersion": SCHEMA_VERSION, "displayName": "Alice"}),
        ("barkUrl", {"schemaVersion": SCHEMA_VERSION, "barkUrl": "secret"}),
        ("ntfyTopic", {"schemaVersion": SCHEMA_VERSION, "ntfyTopic": "sjtu_room"}),
        (
            "nested_title",
            {
                "schemaVersion": SCHEMA_VERSION,
                "banditTrajectories": [{"features": {"title": "Homework 3"}}],
            },
        ),
        (
            "nested_url",
            {
                "schemaVersion": SCHEMA_VERSION,
                "sleepTrajectories": [{"url": "example"}],
            },
        ),
        (
            "value_https_url",
            {
                "schemaVersion": SCHEMA_VERSION,
                "userHash": "anon_1234",
                "extra": "https://oc.sjtu.edu.cn/courses/1",
            },
        ),
        (
            "value_email",
            {
                "schemaVersion": SCHEMA_VERSION,
                "userHash": "anon_1234",
                "extra": "student@sjtu.edu.cn",
            },
        ),
        (
            "value_bearer",
            {
                "schemaVersion": SCHEMA_VERSION,
                "userHash": "anon_1234",
                "extra": "Bearer abcdef1234567890",
            },
        ),
    ]
    blocked_all = True
    failed_cases: List[str] = []
    for cname, payload in poison_cases:
        try:
            assert_zero_pii(payload, cname)
            blocked_all = False
            failed_cases.append(cname)
        except PiiViolationError:
            pass
    record(
        "pii_firewall_blocks_sensitive_inputs",
        blocked_all,
        f"blocked {len(poison_cases) - len(failed_cases)}/{len(poison_cases)} poisoned cases",
    )

    # 3. Schema validation rejects bad propensity / schemaVersion
    bad_schema_ok = True
    bad_prop_bundle = json.loads(json.dumps(bundles[0]))
    bad_prop_bundle["banditTrajectories"][0]["propensity"] = 0.0
    try:
        validate_bundle(bad_prop_bundle, "bad_prop")
        bad_schema_ok = False
    except SchemaValidationError:
        pass
    bad_ver_bundle = json.loads(json.dumps(bundles[0]))
    bad_ver_bundle["schemaVersion"] = "legacy-v0"
    try:
        validate_bundle(bad_ver_bundle, "bad_ver")
        bad_schema_ok = False
    except SchemaValidationError:
        pass
    # 3b. Compatibility check for optional BanditDecisionFeaturesSnapshot fields
    ext_bundle = json.loads(json.dumps(bundles[0]))
    ext_bundle["banditTrajectories"][0]["features"].update(
        {
            "ddlUrgencyScore": 1.5,
            "daysSinceLastOpen": 0,
            "isWeekendNight": False,
            "hasEarlyClassTomorrow": True,
            "capsuleSavedTonight": True,
        }
    )
    validate_bundle(ext_bundle, "extended_snapshot_ok")
    record(
        "schema_guardrails",
        bad_schema_ok,
        "rejects propensity=0 and bad schemaVersion; accepts optional snapshot fields",
    )

    # 4. Run full Stage 2 evaluation
    result = evaluate_bundles(
        bundles,
        n_folds=n_folds,
        l2=l2,
        w_max=w_max,
        n_bootstrap=n_bootstrap,
        seed=seed,
    )
    ope = result["ope"]
    ope_ok = True
    ope_notes: List[str] = []
    for pid in ("static_fixed_baseline", "stage1_bucket_ts", "logreg_contextual_bandit"):
        p = ope["policies"][pid]
        lo, hi = p["drCi95"]
        s_lo, s_hi = p["snipsCi95"]
        finite = all(
            math.isfinite(v)
            for v in (p["ips"], p["snips"], p["dr"], p["ess"], lo, hi, s_lo, s_hi)
        )
        in_range = (
            0.0 <= p["snips"] <= 1.0
            and 0.0 <= p["dr"] <= 1.05
            and 1.0 <= p["ess"] <= ope["nSettled"] + 1e-6
            and lo <= p["dr"] <= hi
            and s_lo <= p["snips"] <= s_hi
            and (hi - lo) > 0.0
        )
        if not (finite and in_range):
            ope_ok = False
            ope_notes.append(f"{pid} out of range")
    dr_static = ope["policies"]["static_fixed_baseline"]["dr"]
    dr_s1 = ope["policies"]["stage1_bucket_ts"]["dr"]
    dr_s2 = ope["policies"]["logreg_contextual_bandit"]["dr"]
    ranking_ok = dr_s2 > dr_static and dr_s1 > dr_static
    record(
        "ope_snips_dr_ess_bootstrap_ci",
        ope_ok and ope["nBootstrap"] == n_bootstrap,
        f"static={dr_static:.4f}, stage1={dr_s1:.4f}, logreg={dr_s2:.4f}, boot={ope['nBootstrap']}"
        + (f" ({', '.join(ope_notes)})" if ope_notes else ""),
    )
    record(
        "ope_policy_ordering_sanity",
        ranking_ok,
        f"DR(logreg)={dr_s2:.4f}, DR(stage1)={dr_s1:.4f} > DR(static)={dr_static:.4f}",
    )

    # 4b. Direct unit check that DR weight truncation enforces w_max strictly
    clip_probe = _compute_ope_point(
        indices=[0],
        rewards=[1.0],
        propensities=[0.02],  # raw w = 1.0 / 0.02 = 50 > w_max (10.0)
        chosen_arms=["breath_447"],
        policy_probs=[{a: (1.0 if a == "breath_447" else 0.0) for a in ARMS}],
        q_hats=[{a: 0.5 for a in ARMS}],
        w_max=w_max,
    )
    expected_clipped_dr = 0.5 + w_max * (1.0 - 0.5)
    record(
        "dr_weight_truncation_w_max",
        abs(clip_probe["dr"] - expected_clipped_dr) < 1e-9
        and clip_probe["clipRate"] == 1.0,
        f"raw_w=50.0 clipped to w_max={w_max:.1f}, dr={clip_probe['dr']:.2f}",
    )

    # 5. 4x4 Transition matrices row-sums == 1.0 & EM monotonicity
    trans = result["stateTransition"]
    m_mat = trans["markovTransitionMatrix"]
    e_mat = trans["emHmm"]["transitionMatrix"]
    markov_ok = (
        len(m_mat) == 4
        and all(len(r) == 4 for r in m_mat)
        and all(0.0 <= v <= 1.0 for r in m_mat for v in r)
        and all(abs(sum(r) - 1.0) < 1e-9 for r in m_mat)
    )
    em_ok = (
        len(e_mat) == 4
        and all(len(r) == 4 for r in e_mat)
        and all(0.0 <= v <= 1.0 for r in e_mat for v in r)
        and all(abs(sum(r) - 1.0) < 1e-9 for r in e_mat)
        and trans["emHmm"]["logLikelihoodGain"] >= -1e-6
    )
    record(
        "transition_matrix_4x4_row_sums",
        markov_ok and em_ok,
        f"markov_ok={markov_ok}, em_hmm_ok={em_ok}, ll_gain={trans['emHmm']['logLikelihoodGain']:+.3f}",
    )

    # 6. First late night 48h recovery metric sanity
    fl = trans["firstLateNight48h"]
    fl_ok = (
        fl["usersWithFirstLateNight"] > 0
        and fl["gentleReturnRate"] is not None
        and 0.0 <= fl["gentleReturnRate"] <= 1.0
        and fl["recoveryRate"] is not None
        and 0.0 <= fl["recoveryRate"] <= 1.0
    )
    record(
        "first_late_night_48h_metrics",
        fl_ok,
        f"n={fl['usersWithFirstLateNight']}/{fl['totalUsers']}, "
        f"return={fl['gentleReturnRate']*100:.1f}%, recover={fl['recoveryRate']*100:.1f}%",
    )

    # 7. GroupKFold zero user leakage & non-trivial AUC
    o_fresh = result["outcomes"]["fresh"]
    o_win = result["outcomes"]["gentle_shift_win"]
    cv_ok = (
        bool(o_fresh.get("zeroUserLeakageVerified"))
        and bool(o_win.get("zeroUserLeakageVerified"))
        and (o_fresh["oofMetrics"]["rocAuc"] or 0.0) > 0.55
        and (o_win["oofMetrics"]["rocAuc"] or 0.0) > 0.55
    )
    record(
        "group_kfold_zero_user_leakage",
        cv_ok,
        f"fresh_auc={o_fresh['oofMetrics']['rocAuc']:.4f}, "
        f"gentle_win_auc={o_win['oofMetrics']['rocAuc']:.4f}",
    )

    # 8. Export policy JSON + report text zero U+00B7 check
    policy_payload = build_policy_payload(result)
    policy_json = json.dumps(policy_payload, ensure_ascii=False, indent=2)
    report_text = format_report_text(result, is_self_test=True)
    summary_lines = ["=== Self-Test 验收检查 ==="]
    # Preliminary zero-dot check covering everything generated so far
    zero_dot_ok = (MIDDLE_DOT not in report_text) and (MIDDLE_DOT not in policy_json)
    record(
        "zero_middle_dot_u00b7",
        zero_dot_ok,
        "0 occurrences of U+00B7 in report text and policy JSON",
    )
    record(
        "policy_export_schema",
        policy_payload["schemaVersion"] == POLICY_SCHEMA_VERSION
        and set(policy_payload["contextualBandit"]["arms"].keys()) == set(ARMS),
        f"schema={policy_payload['schemaVersion']}, arms={len(ARMS)}",
    )

    all_passed = all(ok for _, ok, _ in checks)
    for cname, ok, detail in checks:
        tag = "PASS" if ok else "FAIL"
        summary_lines.append(f"  [{tag}] {cname}: {detail}")
    summary_lines.append(
        f"Self-Test 总结: {sum(1 for _, ok, _ in checks if ok)}/{len(checks)} 项通过"
    )
    summary_block = "\n".join(summary_lines) + "\n"
    if MIDDLE_DOT in summary_block:
        all_passed = False

    if export_policy_path:
        out_p = pathlib.Path(export_policy_path)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_text(policy_json + "\n", encoding="utf-8")
    if report_json_path:
        out_r = pathlib.Path(report_json_path)
        out_r.parent.mkdir(parents=True, exist_ok=True)
        r_json = json.dumps(result, ensure_ascii=False, indent=2)
        if MIDDLE_DOT in r_json:
            raise RuntimeError("Guardrail violation: U+00B7 detected in report JSON")
        out_r.write_text(r_json + "\n", encoding="utf-8")

    if not quiet:
        sys.stdout.write(report_text + "\n")
    sys.stdout.write(summary_block)
    return 0 if all_passed else 1


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Stage 2 offline counterfactual policy evaluation (IPS/SNIPS/truncated DR), "
            "4-state Markov/EM sleep psychology transition model, and GroupKFold attribution "
            "for SJTU Wanan Xiaoji (wanan-stage2-anon-v1)."
        )
    )
    parser.add_argument(
        "--input-dir",
        type=str,
        default=None,
        help="Directory containing anonymized wanan-stage2-anon-v1 JSON exports.",
    )
    parser.add_argument(
        "--input-file",
        type=str,
        action="append",
        default=None,
        help="Single JSON export file (can be repeated).",
    )
    parser.add_argument(
        "--self-test",
        action="store_true",
        help="Run built-in verification on a synthetic 24-user x 14-night (336-row) cohort.",
    )
    parser.add_argument(
        "--export-policy",
        type=str,
        default=None,
        help="Optional output path to export lightweight Stage 2 policy weights JSON.",
    )
    parser.add_argument(
        "--report-json",
        type=str,
        default=None,
        help="Optional output path for full structured evaluation metrics JSON.",
    )
    parser.add_argument(
        "--report-md",
        type=str,
        default=None,
        help="Optional output path to save the plain-text/Markdown evaluation report.",
    )
    parser.add_argument(
        "--bootstrap",
        type=int,
        default=500,
        help="Cluster bootstrap resamples grouped by userHash (default: 500).",
    )
    parser.add_argument(
        "--w-max",
        type=float,
        default=10.0,
        help="Importance weight truncation cap for Doubly Robust (default: 10.0).",
    )
    parser.add_argument(
        "--folds",
        type=int,
        default=5,
        help="Number of GroupKFold splits by userHash (default: 5).",
    )
    parser.add_argument(
        "--l2",
        type=float,
        default=1.5,
        help="L2 regularization strength for logistic models (default: 1.5).",
    )
    parser.add_argument(
        "--static-arm",
        type=str,
        default="breath_447",
        choices=ARMS,
        help="Fixed card arm used as static baseline policy (default: breath_447).",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=20261208,
        help="Deterministic random seed (default: 20261208).",
    )
    parser.add_argument(
        "--quiet",
        action="store_true",
        help="In --self-test mode, print only pass/fail summary lines.",
    )
    return parser


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    if args.bootstrap < 20:
        parser.error("--bootstrap must be >= 20")
    if args.w_max <= 0:
        parser.error("--w-max must be > 0")
    if args.l2 <= 0:
        parser.error("--l2 must be > 0")

    try:
        if args.self_test:
            return run_self_test(
                n_bootstrap=args.bootstrap,
                w_max=args.w_max,
                n_folds=args.folds,
                l2=args.l2,
                seed=args.seed,
                export_policy_path=args.export_policy,
                report_json_path=args.report_json,
                quiet=args.quiet,
            )

        bundles = load_bundles(input_dir=args.input_dir, input_files=args.input_file)
        result = evaluate_bundles(
            bundles,
            n_folds=args.folds,
            l2=args.l2,
            w_max=args.w_max,
            n_bootstrap=args.bootstrap,
            seed=args.seed,
            static_arm=args.static_arm,
        )
        report_text = format_report_text(result, is_self_test=False)
        sys.stdout.write(report_text)

        if args.export_policy:
            policy_payload = build_policy_payload(result)
            policy_json = json.dumps(policy_payload, ensure_ascii=False, indent=2) + "\n"
            if MIDDLE_DOT in policy_json:
                raise RuntimeError("Guardrail violation: U+00B7 in exported policy JSON")
            p_out = pathlib.Path(args.export_policy)
            p_out.parent.mkdir(parents=True, exist_ok=True)
            p_out.write_text(policy_json, encoding="utf-8")
            sys.stdout.write(f"\n已导出轻量策略权重: {args.export_policy}\n")

        if args.report_json:
            r_json = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
            if MIDDLE_DOT in r_json:
                raise RuntimeError("Guardrail violation: U+00B7 in report JSON")
            r_out = pathlib.Path(args.report_json)
            r_out.parent.mkdir(parents=True, exist_ok=True)
            r_out.write_text(r_json, encoding="utf-8")
            sys.stdout.write(f"已写入结构化报告 JSON: {args.report_json}\n")

        if args.report_md:
            m_out = pathlib.Path(args.report_md)
            m_out.parent.mkdir(parents=True, exist_ok=True)
            m_out.write_text(report_text, encoding="utf-8")
            sys.stdout.write(f"已写入报告文本: {args.report_md}\n")

        return 0
    except (PiiViolationError, SchemaValidationError, FileNotFoundError, ValueError) as exc:
        sys.stderr.write(f"[ERROR] {exc}\n")
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
