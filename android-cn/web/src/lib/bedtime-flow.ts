import type { BedtimeStepKey, Locale } from "./types";

export const DEFAULT_BEDTIME_FLOW_STEPS: BedtimeStepKey[] = [
  "park_ddl",
  "me_time",
  "sigh_breath",
];

export interface BedtimeStepMeta {
  key: BedtimeStepKey;
  titleZh: string;
  titleEn: string;
  descZh: string;
  descEn: string;
}

export const BEDTIME_FLOW_CATALOG: BedtimeStepMeta[] = [
  {
    key: "park_ddl",
    titleZh: "写下明早第一步并停泊",
    titleEn: "Park 1 Task · Next Step",
    descZh: "把脑子里没收尾的事先放进停泊卡，留到明天上午处理。",
    descEn: "Offload one unfinished task into tomorrow's slot so your brain can clock out.",
  },
  {
    key: "me_time",
    titleZh: "15 分钟专属放松时光",
    titleEn: "15m Guilt-Free Me-Time",
    descZh: "先拥有一段不用赶进度的个人时间，不用靠熬夜补偿白天。",
    descEn: "Claim 15 minutes just for yourself without rushing deadlines.",
  },
  {
    key: "sound_mixer",
    titleZh: "打开助眠声景混音",
    titleEn: "Open Ambient Sound Mixer",
    descZh: "用雨声、暖棕噪音或微风盖住宿舍杂音，设定温和定时渐隐。",
    descEn: "Blend soft rain, brown noise, or night hum with a gentle fade-out timer.",
  },
  {
    key: "sigh_breath",
    titleZh: "60 秒双吸慢呼降速",
    titleEn: "60s Double-Inhale Sigh",
    descZh: "两次轻吸气配合长呼气，帮加快的心率慢慢落回安静。",
    descEn: "Double inhale + long slow exhale to settle an alert nervous system.",
  },
  {
    key: "mind_shuffle",
    titleZh: "思维随机洗牌放空",
    titleEn: "6s Mind Shuffle Deck",
    descZh: "跟着柔和画面词卡每 6 秒切换联想，打断睡前胡思乱想。",
    descEn: "Follow 6-second neutral imagery prompts to interrupt late-night racing thoughts.",
  },
  {
    key: "dim_lights",
    titleZh: "调暗屏幕进入暖光",
    titleEn: "Dim Screen & Warm Glow",
    descZh: "拉低屏幕亮度、切到暖光或灰度护眼，让自然睡意准时上升。",
    descEn: "Lower screen brightness and switch to warm light so sleepiness rises smoothly.",
  },
];

export const BEDTIME_STEP_META_MAP: Record<BedtimeStepKey, BedtimeStepMeta> =
  Object.fromEntries(BEDTIME_FLOW_CATALOG.map((item) => [item.key, item])) as Record<
    BedtimeStepKey,
    BedtimeStepMeta
  >;

const VALID_STEP_SET = new Set<BedtimeStepKey>(
  BEDTIME_FLOW_CATALOG.map((item) => item.key),
);

export function validateBedtimeFlowSteps(
  raw: unknown,
): { ok: true; steps: BedtimeStepKey[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 3) {
    return {
      ok: false,
      error: "睡前流程需选择 1–3 个步骤 / Choose 1 to 3 bedtime steps.",
    };
  }
  const seen = new Set<BedtimeStepKey>();
  const steps: BedtimeStepKey[] = [];
  for (const item of raw) {
    if (typeof item !== "string" || !VALID_STEP_SET.has(item as BedtimeStepKey)) {
      return {
        ok: false,
        error: `无效的睡前步骤 key: ${String(item)}`,
      };
    }
    const key = item as BedtimeStepKey;
    if (seen.has(key)) {
      return {
        ok: false,
        error: "睡前 3 步不能重复 / Bedtime flow steps must be unique.",
      };
    }
    seen.add(key);
    steps.push(key);
  }
  return { ok: true, steps };
}

export function normalizeBedtimeFlowSteps(raw?: unknown): BedtimeStepKey[] {
  const checked = validateBedtimeFlowSteps(raw);
  return checked.ok ? checked.steps : [...DEFAULT_BEDTIME_FLOW_STEPS];
}

export function getBedtimeStepLabel(key: BedtimeStepKey, locale: Locale = "zh"): string {
  const meta = BEDTIME_STEP_META_MAP[key];
  return locale === "en" ? meta.titleEn : meta.titleZh;
}
