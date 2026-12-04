import type { Locale, UserProfile } from "./types";

export interface ChronotypeQuizOption {
  score: number;
  labelZh: string;
  labelEn: string;
}

export interface ChronotypeQuizItem {
  id: string;
  questionZh: string;
  questionEn: string;
  options: ChronotypeQuizOption[];
}

export const CHRONOTYPE_QUIZ_ITEMS: ChronotypeQuizItem[] = [
  {
    id: "ideal_wake",
    questionZh: "1. 如果明天完全没早课也不用定闹钟，你最想几点自然醒？",
    questionEn: "1. On a completely free day with no 8 AM class, when would you naturally wake up?",
    options: [
      { score: 5, labelZh: "05:00 – 06:30（很早就醒）", labelEn: "05:00 – 06:30 (Very early)" },
      { score: 4, labelZh: "06:30 – 07:45（清晨微亮时）", labelEn: "06:30 – 07:45 (Early morning)" },
      { score: 3, labelZh: "07:45 – 09:45（自然适中）", labelEn: "07:45 – 09:45 (Mid morning)" },
      { score: 2, labelZh: "09:45 – 11:00（偏晚一点）", labelEn: "09:45 – 11:00 (Late morning)" },
      { score: 1, labelZh: "11:00 以后（接近中午）", labelEn: "After 11:00 (Close to noon)" },
    ],
  },
  {
    id: "wake_alertness",
    questionZh: "2. 刚醒来的前 30 分钟里，你通常感觉清醒吗？",
    questionEn: "2. How alert do you feel during the first 30 minutes after waking up?",
    options: [
      { score: 4, labelZh: "很快清醒，几乎不赖床", labelEn: "Fresh and sharp right away" },
      { score: 3, labelZh: "略微热身一下就清醒", labelEn: "Fairly refreshed after a few minutes" },
      { score: 2, labelZh: "有点困倦，需要洗脸喝水提神", labelEn: "Still groggy, needs water or light" },
      { score: 1, labelZh: "非常困重，很难立刻开机", labelEn: "Very heavy and slow to boot up" },
    ],
  },
  {
    id: "evening_tiredness",
    questionZh: "3. 如果不赶 DDL，晚上大概几点开始自然犯困想休息？",
    questionEn: "3. Without urgent deadlines, when do you naturally start feeling sleepy at night?",
    options: [
      { score: 5, labelZh: "20:00 – 21:00", labelEn: "20:00 – 21:00" },
      { score: 4, labelZh: "21:00 – 22:15", labelEn: "21:00 – 22:15" },
      { score: 3, labelZh: "22:15 – 00:30", labelEn: "22:15 – 00:30" },
      { score: 2, labelZh: "00:30 – 01:45", labelEn: "00:30 – 01:45" },
      { score: 1, labelZh: "01:45 以后才真正犯困", labelEn: "After 01:45" },
    ],
  },
  {
    id: "peak_hour",
    questionZh: "4. 一天之中，你写代码、推导或做重要决定时哪个时段最顺手？",
    questionEn: "4. At what time of day is your mind sharpest for coding or hard coursework?",
    options: [
      { score: 5, labelZh: "05:00 – 08:00（清晨）", labelEn: "05:00 – 08:00 (Early morning)" },
      { score: 4, labelZh: "08:00 – 10:00（上午前半段）", labelEn: "08:00 – 10:00 (Morning)" },
      { score: 3, labelZh: "10:00 – 17:00（日间稳态段）", labelEn: "10:00 – 17:00 (Daytime)" },
      { score: 2, labelZh: "17:00 – 22:00（傍晚回升段）", labelEn: "17:00 – 22:00 (Evening)" },
      { score: 1, labelZh: "22:00 – 05:00（深夜安静段）", labelEn: "22:00 – 05:00 (Late night)" },
    ],
  },
  {
    id: "self_type",
    questionZh: "5. 整体来看，你觉得自己更偏向“早鸟”还是“夜猫子”？",
    questionEn: "5. Overall, do you consider yourself more of a morning person or an evening person?",
    options: [
      { score: 6, labelZh: "典型早起型（绝对清晨党）", labelEn: "Definitely a morning lark" },
      { score: 4, labelZh: "偏早一点（上午效率更高）", labelEn: "Rather more morning than evening" },
      { score: 2, labelZh: "偏晚一点（越晚越有状态）", labelEn: "Rather more evening than morning" },
      { score: 0, labelZh: "典型夜猫子（深夜最精神）", labelEn: "Definitely an evening night-owl" },
    ],
  },
];

function formatMinutesRounded15(totalMin: number): string {
  const rounded = Math.round(totalMin / 15) * 15;
  const wrapped = ((rounded % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getChronotypeLabels(
  chronotype: UserProfile["chronotype"],
): { labelZh: string; labelEn: string } {
  if (chronotype === "early") {
    return { labelZh: "偏早型百灵鸟", labelEn: "Morning Lark" };
  }
  if (chronotype === "evening") {
    return { labelZh: "偏晚型夜猫子", labelEn: "Evening Night-Owl" };
  }
  return { labelZh: "均衡中间型", labelEn: "Steady Intermediate" };
}

export function getChronotypeLabel(
  chronotype: UserProfile["chronotype"],
  locale: Locale = "zh",
): string {
  const labels = getChronotypeLabels(chronotype);
  return locale === "en" ? labels.labelEn : labels.labelZh;
}

export interface ChronotypeQuizResult {
  answers: number[];
  score: number;
  chronotype: UserProfile["chronotype"];
  shiftMin: number;
  labelZh: string;
  labelEn: string;
  recommendedBedtime: string;
  recommendedWakeTime: string;
}

/**
 * Score the 5-question body clock check (total 4..25) and map to chronotype + circadian shift (-60..+75 min).
 */
export function scoreChronotypeQuiz(rawAnswers: unknown[]): ChronotypeQuizResult {
  if (!Array.isArray(rawAnswers) || rawAnswers.length !== 5) {
    throw new Error("请完成全部 5 道生物钟校准题 / All 5 body clock questions are required.");
  }

  const answers = rawAnswers.map((val, idx) => {
    const item = CHRONOTYPE_QUIZ_ITEMS[idx];
    const num = Number(val);
    const allowed = item.options.some((opt) => opt.score === num);
    if (!Number.isInteger(num) || !allowed) {
      throw new Error(`第 ${idx + 1} 题选项分值无效 / Invalid option score at question ${idx + 1}.`);
    }
    return num;
  });

  const rawSum = answers.reduce((a, b) => a + b, 0);
  const score = Math.max(4, Math.min(25, Math.round(rawSum)));
  const chronotype: UserProfile["chronotype"] =
    score >= 18 ? "early" : score <= 11 ? "evening" : "intermediate";

  const shiftMin = Math.max(-60, Math.min(75, Math.round((14.5 - score) * 7)));
  const { labelZh, labelEn } = getChronotypeLabels(chronotype);

  // Anchor around 23:30 bedtime / 07:30 wake time
  const baseBedMin = 23 * 60 + 30;
  const recommendedBedtime = formatMinutesRounded15(baseBedMin + shiftMin);
  const recommendedWakeTime = formatMinutesRounded15(baseBedMin + shiftMin + 8 * 60);

  return {
    answers,
    score,
    chronotype,
    shiftMin,
    labelZh,
    labelEn,
    recommendedBedtime,
    recommendedWakeTime,
  };
}
