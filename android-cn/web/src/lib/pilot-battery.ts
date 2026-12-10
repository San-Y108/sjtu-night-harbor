import type { PilotCheckpoint, PilotSurveyEntry } from "./types";

const BPS9_REVERSE_INDICES = new Set([1, 2, 6, 8]); // 0-based -> BPS-2, 3, 7, 9
const WSPS6_REVERSE_INDICES = new Set([1, 5]); // 0-based -> WSPS-2, 6

export interface PilotSurveyDelta {
  baselineCheckpoint: PilotCheckpoint;
  postCheckpoint: "day28";
  bps9Delta: number;
  bps9MeanDelta: number;
  wsps6Delta: number;
  isi3Delta: number;
}

export function isValidPilotCheckpoint(raw: unknown): raw is PilotCheckpoint {
  return raw === "day0" || raw === "day18" || raw === "day28";
}

function validateIntegerArray(
  arr: unknown,
  expectedLength: number,
  min: number,
  max: number,
  label: string,
): number[] {
  if (!Array.isArray(arr) || arr.length !== expectedLength) {
    throw new Error(`${label} 必须包含 ${expectedLength} 个选项分值 / ${label} must have ${expectedLength} answers.`);
  }
  return arr.map((v, idx) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < min || n > max) {
      throw new Error(`${label}[${idx}] 必须在 ${min}–${max} 之间`);
    }
    return n;
  });
}

/**
 * Validated scoring helper matching docs/06-pilot-validation-kit.md §(b):
 * - BPS-9: 9 items (1..5), reverse-score 0-based indices 1, 2, 6, 8 (6 - v), sum 9..45, mean 1.00..5.00
 * - WSPS-6: 6 items (1..5), reverse-score 0-based indices 1, 5 (6 - v), sum 6..30
 * - ISI-3: 3 items (0..4), sum 0..12
 */
export function scorePilotBattery(input: {
  bps9Raw: unknown;
  wsps6Raw: unknown;
  isi3Raw: unknown;
}): {
  bps9Raw: number[];
  wsps6Raw: number[];
  isi3Raw: number[];
  bps9Total: number;
  bps9Mean: number;
  wsps6Total: number;
  isi3Total: number;
} {
  const bps9Raw = validateIntegerArray(input.bps9Raw, 9, 1, 5, "bps9Raw");
  const wsps6Raw = validateIntegerArray(input.wsps6Raw, 6, 1, 5, "wsps6Raw");
  const isi3Raw = validateIntegerArray(input.isi3Raw, 3, 0, 4, "isi3Raw");

  const bps9Total = bps9Raw.reduce(
    (sum, v, idx) => sum + (BPS9_REVERSE_INDICES.has(idx) ? 6 - v : v),
    0,
  );
  const bps9Mean = Math.round((bps9Total / 9) * 100) / 100;

  const wsps6Total = wsps6Raw.reduce(
    (sum, v, idx) => sum + (WSPS6_REVERSE_INDICES.has(idx) ? 6 - v : v),
    0,
  );
  const isi3Total = isi3Raw.reduce((sum, v) => sum + v, 0);

  return {
    bps9Raw,
    wsps6Raw,
    isi3Raw,
    bps9Total,
    bps9Mean,
    wsps6Total,
    isi3Total,
  };
}

/**
 * Compute pre/post change comparing earliest baseline (day0 or day18) vs day28.
 */
export function computePilotSurveyDelta(
  surveys: PilotSurveyEntry[],
): PilotSurveyDelta | null {
  const byCheckpoint = new Map<PilotCheckpoint, PilotSurveyEntry>();
  for (const s of surveys) {
    byCheckpoint.set(s.checkpoint, s);
  }
  const post = byCheckpoint.get("day28");
  const baseline = byCheckpoint.get("day0") ?? byCheckpoint.get("day18");
  if (!post || !baseline) return null;

  return {
    baselineCheckpoint: baseline.checkpoint,
    postCheckpoint: "day28",
    bps9Delta: post.bps9Total - baseline.bps9Total,
    bps9MeanDelta: Math.round((post.bps9Mean - baseline.bps9Mean) * 100) / 100,
    wsps6Delta: post.wsps6Total - baseline.wsps6Total,
    isi3Delta: post.isi3Total - baseline.isi3Total,
  };
}

export const BPS9_ITEMS = [
  { zh: "我睡得比自己预想得晚。", en: "I go to bed later than I had intended.", reverse: false },
  { zh: "如果第二天必须早起，我会早点去睡觉。", en: "I go to bed early if I have to get up early in the morning.", reverse: true },
  { zh: "如果到了应该关灯睡觉的时间，我会立刻关灯睡觉。", en: "If it is time to turn off the lights at night I do it immediately.", reverse: true },
  { zh: "我经常在应该睡觉的时候还在做其他事情。", en: "Often I am still doing other things when it is time to go to bed.", reverse: false },
  { zh: "当我真的想去睡觉的时候，很容易被其他事情分心。", en: "I easily get distracted by things when I actually would like to go to bed.", reverse: false },
  { zh: "我不按时上床睡觉。", en: "I do not go to bed on time.", reverse: false },
  { zh: "我有一个规律的就寝时间并遵守它。", en: "I have a regular bedtime which I keep to.", reverse: true },
  { zh: "我想按时上床睡觉，但就是做不到。", en: "I want to go to bed on time but I just don't.", reverse: false },
  { zh: "到了该睡觉的时间，我会很容易停止正在进行的活动。", en: "I can easily stop my activities when it is time to go to bed.", reverse: true },
] as const;

export const WSPS6_ITEMS = [
  { zh: "躺在床上之后，我会因为使用手机而比原本计划睡得更晚。", en: "I sleep later than I had intended due to pre-sleep smartphone use in bed.", reverse: false },
  { zh: "躺在床上后，我可以轻松放下手机按时睡觉。", en: "Once in bed, I can easily put my phone down and sleep on time.", reverse: true },
  { zh: "即使已经躺在床上很困了，我还是会继续刷手机。", en: "Even when sleepy in bed, I keep scrolling on my smartphone.", reverse: false },
  { zh: "我常常在床上“再看最后一个内容”，结果拖延了入睡时间。", en: "I often check 'just one more thing' in bed, delaying my sleep.", reverse: false },
  { zh: "躺在床上玩手机让我错过了原本想好的入睡时间。", en: "Using my smartphone in bed makes me miss my intended bedtime.", reverse: false },
  { zh: "到点上床后，我能主动把手机放到一边不再看屏幕。", en: "At bedtime, I put my phone aside and stop looking at the screen.", reverse: true },
] as const;

export const ISI3_ITEMS = [
  { zh: "你对自己目前的睡眠模式有多满意 / 不满意？（0=非常满意 → 4=非常不满意）", en: "How satisfied/dissatisfied are you with your current sleep pattern? (0=Very satisfied → 4=Very dissatisfied)" },
  { zh: "你对自己目前的睡眠问题有多担心或苦恼？（0=完全不担心 → 4=非常担心）", en: "How worried/distressed are you about your current sleep pattern? (0=Not at all → 4=Very much)" },
  { zh: "你的睡眠问题在多大程度上影响了白天精力、情绪或学习专注力？（0=完全不干扰 → 4=极度干扰）", en: "To what extent do sleep issues interfere with daytime focus, mood, or energy? (0=Not at all → 4=Very much)" },
] as const;
