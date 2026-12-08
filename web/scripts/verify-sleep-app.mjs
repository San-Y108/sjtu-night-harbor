import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_DIR = path.resolve(__dirname, "..");

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const TEST_UID = `sleep_verify_${Date.now()}`;

async function api(path, options = {}) {
  const sep = path.includes("?") ? "&" : "?";
  const url = `${BASE}${path}${sep}uid=${TEST_UID}`;
  const res = await fetch(url, options);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  assert.equal(text.includes("\u00b7"), false, `U+00B7 middle dot found in response of ${path}`);
  return { status: res.status, text, json };
}

async function run() {
  let passed = 0;
  const check = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS [${passed}] ${name}`);
  };

  await check("1. Initial state, seed calendar green/red & empathetic experience copy", async () => {
    const res = await api("/api/sleep-app/state");
    assert.equal(res.status, 200);
    assert.equal(res.json.ok, true);
    const { state, notifications } = res.json;
    assert.ok(state.calendarDays.length >= 6);
    assert.ok(state.calendarDays.some((d) => d.isEarlySleep === true));
    assert.ok(state.calendarDays.some((d) => d.isEarlySleep === false));
    assert.ok(
      state.calendarDays.some((d) => d.statusNote === "我们又积累了一次经验"),
      "Missed day must use '我们又积累了一次经验'",
    );
    assert.equal(notifications.bedtimeCompanion.title, "我们一起来完成今晚最后的收尾动作吧");
  });

  await check("2. Wearable ingest: good sleep praise vs suboptimal sleep + completed micro-action support", async () => {
    const goodRes = await api("/api/sleep-app/wearables/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brand: "apple_watch",
        bedtime: "23:20",
        wakeTime: "07:20",
        perceivedQuality: "good",
        yesterdayActionCompleted: true,
      }),
    });
    assert.equal(goodRes.status, 200);
    assert.ok(goodRes.json.morningWakeNotification.body.includes("昨晚睡得很好"));

    const supportRes = await api("/api/sleep-app/wearables/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brand: "xiaomi_band",
        bedtime: "01:10",
        wakeTime: "07:50",
        perceivedQuality: "suboptimal",
        yesterdayActionCompleted: true,
      }),
    });
    assert.equal(supportRes.status, 200);
    assert.ok(supportRes.json.morningWakeNotification.body.includes("恭喜你昨晚完成了"));
    assert.equal(supportRes.json.wakeEvent.achievementTag, "我已经做到了");

    const huaweiRes = await api("/api/sleep-app/wearables/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brand: "huawei_band",
        bedtime: "00:45",
        wakeTime: "08:00",
        perceivedQuality: "suboptimal",
        yesterdayActionCompleted: false,
      }),
    });
    assert.equal(huaweiRes.status, 200);
    assert.ok(huaweiRes.json.morningWakeNotification.body.includes("我们又积累了一次经验"));
  });

  await check("3. Morning zero-typing preset choice, silent afternoon update & custom preset action", async () => {
    const pick1 = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "select",
        reasonId: "ddl_rush",
        actionId: "ddl_save_mark",
      }),
    });
    assert.equal(pick1.status, 200);
    assert.equal(pick1.json.state.tonightPlan.reasonId, "ddl_rush");

    const addCustom = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "update_preset",
        reasonId: "busy_phone",
        customActionLabel: "十一点前把手机留到阳台充电",
        shortTag: "放阳台充电",
      }),
    });
    assert.equal(addCustom.status, 200);
    assert.equal(
      addCustom.json.state.tonightPlan.actionLabel,
      "十一点前把手机留到阳台充电",
    );
  });

  await check("4. Canvas ICS + Xiaomi/Apple/Huawei DDL import & Xiaomi Todo strikethrough/delete", async () => {
    const canvasIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:canvas-verify-1",
      "SUMMARY:数值分析上机报告 [MATH2401]",
      "DTSTART:20261207T150000Z",
      "DTEND:20261207T155900Z",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const cvImp = await api("/api/sleep-app/ddl/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: "canvas_ics", rawIcsText: canvasIcs }),
    });
    assert.equal(cvImp.status, 200);
    assert.ok(cvImp.json.addedCount >= 1);

    const xmImp = await api("/api/sleep-app/ddl/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "xiaomi",
        text: "[ ] 明天 21:00 核对小米笔记里的实验数据",
      }),
    });
    assert.equal(xmImp.status, 200);
    const xmItem = xmImp.json.state.ddlItems.find((i) =>
      i.title.includes("核对小米笔记里的实验数据"),
    );
    assert.ok(xmItem);

    // Toggle keeps item struck-through when ddlDeleteOnComplete is false
    const toggle1 = await api("/api/sleep-app/ddl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", id: xmItem.id }),
    });
    assert.equal(toggle1.status, 200);
    const toggledItem = toggle1.json.state.ddlItems.find((i) => i.id === xmItem.id);
    assert.equal(toggledItem?.completed, true);

    // Enable delete-on-complete mode, then toggle an Apple item -> should remove immediately
    const hwImp = await api("/api/sleep-app/ddl/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "huawei",
        text: "[ ] 后天 18:00 华为备忘录整理复习题",
      }),
    });
    assert.equal(hwImp.status, 200);
    const hwItem = hwImp.json.state.ddlItems.find((i) =>
      i.title.includes("华为备忘录整理复习题"),
    );
    assert.ok(hwItem);

    await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ddlDeleteOnComplete: true }),
    });

    const toggleDel = await api("/api/sleep-app/ddl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", id: hwItem.id }),
    });
    assert.equal(toggleDel.status, 200);
    assert.equal(
      toggleDel.json.state.ddlItems.some((i) => i.id === hwItem.id),
      false,
      "ddlDeleteOnComplete=true must delete item when ticked",
    );
  });

  await check("5. Bedtime winddown update, cross-device .ics alarm & Nav Scheme A/B settings", async () => {
    const windDone = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true, simulatedBedtime: "23:12" }),
    });
    assert.equal(windDone.status, 200);
    assert.equal(windDone.json.state.tonightPlan.completed, true);

    const alarmRes = await api("/api/sleep-app/push/alarm.ics");
    assert.equal(alarmRes.status, 200);
    assert.ok(alarmRes.text.includes("BEGIN:VALARM"));
    assert.ok(alarmRes.text.includes("我们一起来完成今晚最后的收尾动作"));

    const navRes = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ navScheme: "sidebar", theme: "night" }),
    });
    assert.equal(navRes.status, 200);
    assert.equal(navRes.json.state.profile.navScheme, "sidebar");
    assert.equal(navRes.json.state.profile.theme, "night");

    const pushPreview = await api("/api/sleep-app/push/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moment: "bedtime", sendExternal: false }),
    });
    assert.equal(pushPreview.status, 200);
    assert.equal(pushPreview.json.title, "我们一起来完成今晚最后的收尾动作吧");
  });

  await check("6. Retention upgrades: 10m snooze, adaptive experience blocker & clean-start reset", async () => {
    const snoozeRes = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "snooze_10m" }),
    });
    assert.equal(snoozeRes.status, 200);
    assert.equal(snoozeRes.json.snoozed, true);
    assert.ok(snoozeRes.json.state.tonightPlan.snoozedUntil);

    const expRes = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "experience",
        simulatedBedtime: "01:05",
        experienceBlocker: "ddl_sudden",
      }),
    });
    assert.equal(expRes.status, 200);
    assert.equal(expRes.json.state.reasonPresets[0].id, "ddl_rush");
    assert.equal(expRes.json.notifications.morningPlanPrompt.adaptedFromBlockerLabel, "突发 DDL 赶工");

    const freshRes = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startFresh: true }),
    });
    assert.equal(freshRes.status, 200);
    assert.equal(freshRes.json.state.profile.isDemoData, false);
    assert.equal(freshRes.json.state.calendarDays.length, 0);
    assert.equal(freshRes.json.state.ddlItems.length, 0);

    const resetRes = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetDemo: true }),
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.json.state.profile.isDemoData, true);
    assert.ok(resetRes.json.state.calendarDays.length >= 6);
  });

  await check("7. Psychology loop: cross-night capsule set/unseal, 20m guilt-free allowance & adaptive gentle window", async () => {
    const initState = await api("/api/sleep-app/state");
    assert.equal(initState.status, 200);
    assert.ok(
      initState.json.state.pendingMorningCapsule &&
        initState.json.state.pendingMorningCapsule.unsealedAt === null,
      "Demo state should include an unsealed yesterday capsule",
    );

    const unsealPending = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "unseal_capsule", target: "pending" }),
    });
    assert.equal(unsealPending.status, 200);
    assert.ok(unsealPending.json.state.pendingMorningCapsule.unsealedAt);
    assert.ok(typeof unsealPending.json.message === "string" && unsealPending.json.message.length > 0);

    const setPreset = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "set_capsule", capsuleId: "warm_breakfast" }),
    });
    assert.equal(setPreset.status, 200);
    assert.equal(setPreset.json.state.tonightCapsule.capsuleId, "warm_breakfast");
    assert.equal(setPreset.json.state.tonightCapsule.shortTag, "明早热早饭");
    assert.equal(setPreset.json.state.tonightCapsule.unsealedAt, null);

    const badCapsule = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "set_capsule", label: "早饭\u00b7咖啡" }),
    });
    assert.equal(badCapsule.status, 400);

    const setCustom = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "set_capsule",
        label: "明早去二餐买刚出锅的生煎包",
        shortTag: "二餐生煎包",
      }),
    });
    assert.equal(setCustom.status, 200);
    assert.equal(setCustom.json.state.tonightCapsule.shortTag, "二餐生煎包");

    const unsealTonight = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "unseal_capsule" }),
    });
    assert.equal(unsealTonight.status, 200);
    assert.ok(unsealTonight.json.state.tonightCapsule.unsealedAt);
    assert.ok(unsealTonight.json.message.includes("二餐买刚出锅的生煎包"));

    const beforeMs = Date.now();
    const leisureRes = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "guilt_free_20m" }),
    });
    assert.equal(leisureRes.status, 200);
    assert.equal(
      leisureRes.json.message,
      "这 20 分钟完全属于你自己，放心玩会儿，不算熬夜违约",
    );
    const allowanceMs = Date.parse(leisureRes.json.state.tonightPlan.leisureAllowanceUntil);
    assert.ok(Number.isFinite(allowanceMs));
    const deltaMin = (allowanceMs - beforeMs) / 60000;
    assert.ok(deltaMin >= 18 && deltaMin <= 22, `Expected ~20m allowance, got ${deltaMin.toFixed(2)}m`);

    const adaptive = leisureRes.json.notifications.adaptiveWindow;
    assert.equal(adaptive.isSteppingStone, true);
    assert.ok(adaptive.recentShiftMinutes >= 15 && adaptive.recentShiftMinutes <= 25);
    assert.ok(adaptive.coachCopy.includes(adaptive.gentleWindowTime));

    const hitWinRes = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete",
        simulatedBedtime: adaptive.gentleWindowTime,
      }),
    });
    assert.equal(hitWinRes.status, 200);
    assert.equal(hitWinRes.json.isGentleShiftWin, true);
    assert.equal(hitWinRes.json.state.tonightPlan.leisureAllowanceUntil, null);

    const missWinRes = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete",
        simulatedBedtime: "02:30",
      }),
    });
    assert.equal(missWinRes.status, 200);
    assert.equal(missWinRes.json.isGentleShiftWin, false);
  });

  await check("8. Morning 1-second feel check-in, honest body-feel threshold (6+ days & 2+ per group) & zero U+00B7 check", async () => {
    const resetRes = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetDemo: true }),
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.json.state.calendarDays.length, 8);
    const initialProof = resetRes.json.notifications.personalProof;
    assert.equal(initialProof.hasEnoughData, true);
    assert.ok(initialProof.totalRatedDays >= 7, `Expected >= 7 rated demo days, got ${initialProof.totalRatedDays}`);
    assert.ok(initialProof.goodHabitCount >= 4, `Expected >= 4 goodHabit demo days, got ${initialProof.goodHabitCount}`);
    assert.ok(initialProof.baselineCount >= 3, `Expected >= 3 baseline demo days, got ${initialProof.baselineCount}`);
    assert.ok(
      initialProof.goodHabitFreshPct !== null &&
        initialProof.baselineFreshPct !== null &&
        initialProof.goodHabitFreshPct > initialProof.baselineFreshPct,
      "Seed demo should show higher freshness after good sleep/winddown habits",
    );

    const badFeel = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "record_morning_feel", energy: "exhausted" }),
    });
    assert.equal(badFeel.status, 400);

    const freshFeel = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "record_morning_feel", energy: "fresh" }),
    });
    assert.equal(freshFeel.status, 200);
    assert.equal(freshFeel.json.state.latestWakeEvent.morningEnergy, "fresh");
    const latestCal =
      freshFeel.json.state.calendarDays[freshFeel.json.state.calendarDays.length - 1];
    assert.equal(latestCal.morningEnergy, "fresh");
    assert.equal(freshFeel.json.personalProof.totalRatedDays, initialProof.totalRatedDays + 1);

    const okayFeel = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "record_morning_feel", energy: "okay" }),
    });
    assert.equal(okayFeel.status, 200);
    assert.equal(okayFeel.json.state.latestWakeEvent.morningEnergy, "okay");
    assert.equal(okayFeel.json.personalProof.totalRatedDays, initialProof.totalRatedDays + 1);

    const ingestWithEnergy = await api("/api/sleep-app/wearables/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brand: "apple_watch",
        bedtime: "23:15",
        wakeTime: "07:15",
        perceivedQuality: "good",
        yesterdayActionCompleted: true,
        morningEnergy: "fresh",
      }),
    });
    assert.equal(ingestWithEnergy.status, 200);
    assert.equal(ingestWithEnergy.json.wakeEvent.morningEnergy, "fresh");

    const cleanRes = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startFresh: true }),
    });
    assert.equal(cleanRes.status, 200);
    assert.equal(cleanRes.json.state.calendarDays.length, 0);
    assert.equal(cleanRes.json.state.tonightCapsule, null);
    assert.equal(cleanRes.json.state.pendingMorningCapsule, null);
    assert.equal(cleanRes.json.notifications.personalProof.hasEnoughData, false);
    assert.equal(
      cleanRes.json.notifications.personalProof.summaryLine,
      "已记下 0/6 晚晨起体感（早收尾与晚睡对照各需至少 2 晚），攒够样本后自动生成你自己的精力对照账本",
    );

    // 3 rated nights (1 goodHabit vs 2 baseline) must NOT emit pseudo-causal 100% vs 0%
    const ingestDay = (payload) =>
      api("/api/sleep-app/wearables/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brand: "xiaomi_band", wakeTime: "07:45", ...payload }),
      });

    await ingestDay({
      date: "2026-11-20",
      bedtime: "23:20",
      perceivedQuality: "good",
      yesterdayActionCompleted: true,
      morningEnergy: "fresh",
    });
    await ingestDay({
      date: "2026-11-21",
      bedtime: "01:30",
      perceivedQuality: "suboptimal",
      yesterdayActionCompleted: false,
      morningEnergy: "groggy",
    });
    const threeDayRes = await ingestDay({
      date: "2026-11-22",
      bedtime: "01:40",
      perceivedQuality: "suboptimal",
      yesterdayActionCompleted: false,
      morningEnergy: "groggy",
    });
    assert.equal(threeDayRes.status, 200);
    const threeProof = threeDayRes.json.notifications.personalProof;
    assert.equal(threeProof.totalRatedDays, 3);
    assert.equal(threeProof.goodHabitCount, 1);
    assert.equal(threeProof.baselineCount, 2);
    assert.equal(threeProof.hasEnoughData, false);
    assert.equal(threeProof.goodHabitFreshPct, null);
    assert.equal(threeProof.baselineFreshPct, null);
    assert.equal(
      threeProof.summaryLine,
      "已记下 3/6 晚晨起体感（早收尾与晚睡对照各需至少 2 晚），攒够样本后自动生成你自己的精力对照账本",
    );

    // 6 rated nights but skewed (1 goodHabit vs 5 baseline) still must remain false
    for (const d of ["2026-11-23", "2026-11-24"]) {
      await ingestDay({
        date: d,
        bedtime: "01:25",
        perceivedQuality: "suboptimal",
        yesterdayActionCompleted: false,
        morningEnergy: "okay",
      });
    }
    const skewedSixRes = await ingestDay({
      date: "2026-11-25",
      bedtime: "01:35",
      perceivedQuality: "suboptimal",
      yesterdayActionCompleted: false,
      morningEnergy: "groggy",
    });
    assert.equal(skewedSixRes.json.notifications.personalProof.totalRatedDays, 6);
    assert.equal(skewedSixRes.json.notifications.personalProof.goodHabitCount, 1);
    assert.equal(skewedSixRes.json.notifications.personalProof.baselineCount, 5);
    assert.equal(skewedSixRes.json.notifications.personalProof.hasEnoughData, false);

    // Adding a 2nd goodHabit night meets both total >= 6 and per-group >= 2 -> unlocks proof
    const unlockedRes = await ingestDay({
      date: "2026-11-26",
      bedtime: "23:18",
      perceivedQuality: "good",
      yesterdayActionCompleted: true,
      morningEnergy: "fresh",
    });
    const unlockedProof = unlockedRes.json.notifications.personalProof;
    assert.equal(unlockedProof.totalRatedDays, 7);
    assert.equal(unlockedProof.goodHabitCount, 2);
    assert.equal(unlockedProof.baselineCount, 5);
    assert.equal(unlockedProof.hasEnoughData, true);
    assert.equal(unlockedProof.goodHabitFreshPct, 100);
    assert.equal(unlockedProof.baselineFreshPct, 0);

    const pageRes = await fetch(`${BASE}/sleep`);
    const pageHtml = await pageRes.text();
    assert.equal(pageRes.status, 200);
    assert.equal(pageHtml.includes("\u00b7"), false, "U+00B7 middle dot found in /sleep SSR HTML");
  });

  await check("9. 05:00 Asia/Shanghai sleep-cycle cutoff: 01:30 capsule carries over at 08:30 and unseals", async () => {
    const cleanRes = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startFresh: true }),
    });
    assert.equal(cleanRes.status, 200);

    const lateNightIso = "2026-12-08T01:30:00+08:00";
    const beforeCutoffIso = "2026-12-08T04:59:00+08:00";
    const sameDayMorningIso = "2026-12-08T08:30:00+08:00";

    const saveRes = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "set_capsule",
        capsuleId: "warm_breakfast",
        simulatedNowIso: lateNightIso,
      }),
    });
    assert.equal(saveRes.status, 200);
    assert.equal(saveRes.json.state.tonightCapsule?.date, "2026-12-07");
    assert.equal(saveRes.json.state.tonightCapsule?.capsuleId, "warm_breakfast");
    assert.equal(saveRes.json.state.tonightCapsule?.unsealedAt, null);
    assert.equal(saveRes.json.state.pendingMorningCapsule, null);

    // Still before 05:00 -> stays inside tonightCapsule
    const preCutoffState = await api(
      `/api/sleep-app/state?now=${encodeURIComponent(beforeCutoffIso)}`,
    );
    assert.equal(preCutoffState.status, 200);
    assert.equal(preCutoffState.json.state.tonightCapsule?.capsuleId, "warm_breakfast");
    assert.equal(preCutoffState.json.state.tonightCapsule?.date, "2026-12-07");
    assert.equal(preCutoffState.json.state.pendingMorningCapsule, null);

    // Same calendar day morning (08:30 >= 05:00) -> auto-promotes to pendingMorningCapsule
    const morningState = await api(
      `/api/sleep-app/state?now=${encodeURIComponent(sameDayMorningIso)}`,
    );
    assert.equal(morningState.status, 200);
    assert.equal(morningState.json.state.tonightCapsule, null);
    assert.equal(morningState.json.state.pendingMorningCapsule?.capsuleId, "warm_breakfast");
    assert.equal(morningState.json.state.pendingMorningCapsule?.date, "2026-12-07");
    assert.equal(morningState.json.state.pendingMorningCapsule?.unsealedAt, null);

    // Unseal promoted morning capsule
    const unsealRes = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "unseal_capsule",
        simulatedNowIso: sameDayMorningIso,
      }),
    });
    assert.equal(unsealRes.status, 200);
    assert.equal(
      unsealRes.json.state.pendingMorningCapsule?.unsealedAt,
      new Date(sameDayMorningIso).toISOString(),
    );
    assert.equal(unsealRes.json.capsule?.capsuleId, "warm_breakfast");
    assert.ok(unsealRes.json.message.includes("热早饭"));

    // Pre-midnight save (23:30) stays in tonightCapsule at 01:30 next calendar day, then promotes & unseals right at 05:00
    const preMidnightSave = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "set_capsule",
        capsuleId: "morning_song_stretch",
        simulatedNowIso: "2026-12-08T23:30:00+08:00",
      }),
    });
    assert.equal(preMidnightSave.status, 200);
    assert.equal(preMidnightSave.json.state.tonightCapsule?.date, "2026-12-08");

    const postMidnightStillNight = await api(
      `/api/sleep-app/state?now=${encodeURIComponent("2026-12-09T01:30:00+08:00")}`,
    );
    assert.equal(postMidnightStillNight.status, 200);
    assert.equal(postMidnightStillNight.json.state.tonightCapsule?.capsuleId, "morning_song_stretch");

    const directCutoffUnseal = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "unseal_capsule",
        simulatedNowIso: "2026-12-09T05:00:00+08:00",
      }),
    });
    assert.equal(directCutoffUnseal.status, 200);
    assert.equal(directCutoffUnseal.json.state.tonightCapsule, null);
    assert.equal(
      directCutoffUnseal.json.state.pendingMorningCapsule?.capsuleId,
      "morning_song_stretch",
    );
    assert.equal(
      directCutoffUnseal.json.state.pendingMorningCapsule?.unsealedAt,
      new Date("2026-12-09T05:00:00+08:00").toISOString(),
    );
  });

  await check("10. Guardrail 400 on update_preset/set_capsule, expired snooze cleanup & legacy copy auto-migration", async () => {
    const resetRes = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetDemo: true }),
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.text.includes("\u540e\u6094"), false, "Demo response must not contain regret copy");
    assert.equal(resetRes.text.includes("\u62a5\u590d\u6027"), false, "Demo response must not contain pathologizing label");

    const meTimePreset = resetRes.json.state.reasonPresets.find(
      (p) => p.id === "depleted_revenge",
    );
    assert.equal(meTimePreset?.label, "白天太满，晚上想留点纯属自己的时间");
    assert.equal(meTimePreset?.shortLabel, "想留点自己时间");

    // Forbidden term & U+00B7 rejected with HTTP 400 on update_preset and set_capsule
    const bannedAction = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "update_preset",
        reasonId: "busy_phone",
        customActionLabel: "打卡清零强制睡",
      }),
    });
    assert.equal(bannedAction.status, 400);
    assert.equal(bannedAction.json?.ok, false);

    const bannedShortTag = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "update_preset",
        reasonId: "busy_phone",
        customActionLabel: "把手机放桌子上充电",
        shortTag: "打卡清零",
      }),
    });
    assert.equal(bannedShortTag.status, 400);

    const dotAction = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "update_preset",
        reasonId: "busy_phone",
        customActionLabel: "放下手机\u00b7早点睡",
      }),
    });
    assert.equal(dotAction.status, 400);

    const bannedCapsule = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "set_capsule",
        label: "明早自律打卡领金币",
      }),
    });
    assert.equal(bannedCapsule.status, 400);

    // Same-day expired snoozedUntil & leisureAllowanceUntil auto-cleanup
    const baseEvening = "2026-12-08T21:00:00+08:00";
    const snoozeRes = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "snooze_10m", simulatedNowIso: baseEvening }),
    });
    assert.equal(snoozeRes.status, 200);
    assert.equal(
      snoozeRes.json.state.tonightPlan.snoozedUntil,
      new Date("2026-12-08T21:10:00+08:00").toISOString(),
    );

    const leisureRes = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "guilt_free_20m", simulatedNowIso: baseEvening }),
    });
    assert.equal(leisureRes.status, 200);
    assert.equal(
      leisureRes.json.state.tonightPlan.leisureAllowanceUntil,
      new Date("2026-12-08T21:20:00+08:00").toISOString(),
    );

    const stillActive = await api(
      `/api/sleep-app/state?now=${encodeURIComponent("2026-12-08T21:05:00+08:00")}`,
    );
    assert.ok(stillActive.json.state.tonightPlan.snoozedUntil);
    assert.ok(stillActive.json.state.tonightPlan.leisureAllowanceUntil);

    const afterSnooze = await api(
      `/api/sleep-app/state?now=${encodeURIComponent("2026-12-08T21:11:00+08:00")}`,
    );
    assert.equal(afterSnooze.json.state.tonightPlan.date, "2026-12-08");
    assert.equal(afterSnooze.json.state.tonightPlan.snoozedUntil, null);
    assert.ok(afterSnooze.json.state.tonightPlan.leisureAllowanceUntil);

    const afterLeisure = await api(
      `/api/sleep-app/state?now=${encodeURIComponent("2026-12-08T21:21:00+08:00")}`,
    );
    assert.equal(afterLeisure.json.state.tonightPlan.date, "2026-12-08");
    assert.equal(afterLeisure.json.state.tonightPlan.snoozedUntil, null);
    assert.equal(afterLeisure.json.state.tonightPlan.leisureAllowanceUntil, null);

    // Legacy save with old guilt/pathologizing copy auto-migrates on load while preserving custom actions
    const legacyPresets = resetRes.json.state.reasonPresets.map((p) =>
      p.id === "depleted_revenge"
        ? {
            ...p,
            label: "坚持太久心理资源不足的\u62a5\u590d\u6027熬夜",
            shortLabel: "\u62a5\u590d\u6027熬夜",
            regretHint: "之前\u62a5\u590d\u6027熬夜后第二天早上都会\u540e\u6094，现在要不要早点收尾休息？",
            actions: [
              { id: "custom_keep", label: "关灯泡一杯洋甘菊茶", shortTag: "泡洋甘菊" },
              ...p.actions,
            ],
          }
        : p,
    );
    await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reasonPresets: legacyPresets }),
    });

    const migratedState = await api("/api/sleep-app/state");
    assert.equal(migratedState.status, 200);
    assert.equal(migratedState.text.includes("\u540e\u6094"), false, "Migrated state must contain zero regret copy");
    assert.equal(migratedState.text.includes("\u62a5\u590d\u6027"), false, "Migrated state must contain zero pathologizing copy");
    assert.equal(migratedState.text.includes("\u00b7"), false, "Migrated state must contain zero U+00B7");
    const migratedPreset = migratedState.json.state.reasonPresets.find(
      (p) => p.id === "depleted_revenge",
    );
    assert.equal(migratedPreset?.label, "白天太满，晚上想留点纯属自己的时间");
    assert.equal(migratedPreset?.shortLabel, "想留点自己时间");
    assert.equal(migratedPreset?.actions[0]?.id, "custom_keep");

    // Verify /sleep home SSR (skipping splash) is also clean of legacy regret copy and U+00B7
    const todayDate = migratedState.json.state.tonightPlan.date;
    const homeRes = await fetch(`${BASE}/sleep`, {
      headers: { Cookie: `sleep_app_splash_date=${todayDate}` },
    });
    const homeHtml = await homeRes.text();
    assert.equal(homeRes.status, 200);
    assert.equal(homeHtml.includes("\u540e\u6094"), false, "/sleep SSR must contain zero regret copy");
    assert.equal(homeHtml.includes("\u62a5\u590d\u6027"), false, "/sleep SSR must contain zero pathologizing copy");
    assert.equal(homeHtml.includes("\u00b7"), false, "/sleep SSR must contain zero U+00B7");
  });

  await check("11. Android WebAPK manifest, dynamic PNG icon magic bytes & /sleep-sw.js hygiene", async () => {
    const manifestRes = await fetch(`${BASE}/sleep/manifest.webmanifest`);
    assert.equal(manifestRes.status, 200);
    const manifestCt = manifestRes.headers.get("content-type") || "";
    assert.ok(manifestCt.includes("application/manifest+json"), `Unexpected manifest content-type: ${manifestCt}`);
    const manifestText = await manifestRes.text();
    assert.equal(manifestText.includes("\u00b7"), false, "manifest must contain zero U+00B7");
    const manifest = JSON.parse(manifestText);
    assert.equal(manifest.id, "/sleep");
    assert.equal(manifest.start_url, "/sleep");
    assert.equal(manifest.scope, "/sleep");
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.orientation, "portrait");
    assert.ok(Array.isArray(manifest.icons), "manifest.icons must be an array");

    const icon192 = manifest.icons.find(
      (i) => i.src === "/sleep/icon-192.png" && i.sizes === "192x192" && i.type === "image/png",
    );
    const icon512 = manifest.icons.find(
      (i) => i.src === "/sleep/icon-512.png" && i.sizes === "512x512" && i.type === "image/png",
    );
    const iconMaskable = manifest.icons.find(
      (i) =>
        i.src === "/sleep/icon-maskable-512.png" &&
        i.sizes === "512x512" &&
        i.type === "image/png" &&
        i.purpose === "maskable",
    );
    const iconSvg = manifest.icons.find(
      (i) => i.src === "/icon.svg" && i.type === "image/svg+xml",
    );
    assert.ok(icon192, "manifest missing 192x192 image/png icon");
    assert.equal(icon192.purpose, "any");
    assert.ok(icon512, "manifest missing 512x512 image/png icon");
    assert.equal(icon512.purpose, "any");
    assert.ok(iconMaskable, "manifest missing 512x512 maskable image/png icon");
    assert.ok(iconSvg, "manifest missing /icon.svg fallback icon");

    const checkPngRoute = async (routePath, expectedSize) => {
      const res = await fetch(`${BASE}${routePath}`);
      assert.equal(res.status, 200, `${routePath} must return 200`);
      const ct = res.headers.get("content-type") || "";
      assert.ok(ct.includes("image/png"), `${routePath} content-type must be image/png, got ${ct}`);
      const cc = res.headers.get("cache-control") || "";
      assert.ok(
        cc.includes("max-age=31536000") && cc.includes("immutable"),
        `${routePath} cache-control must be immutable 1y, got ${cc}`,
      );
      const buf = Buffer.from(await res.arrayBuffer());
      assert.ok(buf.length > 24, `${routePath} PNG buffer too small`);
      // Standard 8-byte PNG signature: 89 50 4E 47 0D 0A 1A 0A
      assert.deepEqual(
        [buf[0], buf[1], buf[2], buf[3], buf[4], buf[5], buf[6], buf[7]],
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
        `${routePath} invalid PNG magic bytes`,
      );
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      assert.equal(width, expectedSize, `${routePath} width mismatch`);
      assert.equal(height, expectedSize, `${routePath} height mismatch`);
    };

    await checkPngRoute("/sleep/icon-192.png", 192);
    await checkPngRoute("/sleep/icon-512.png", 512);
    await checkPngRoute("/sleep/icon-maskable-512.png", 512);

    const swRes = await fetch(`${BASE}/sleep-sw.js`);
    assert.equal(swRes.status, 200, "/sleep-sw.js must return 200");
    const swText = await swRes.text();
    assert.equal(swText.includes("\u00b7"), false, "/sleep-sw.js must contain zero U+00B7");
    assert.ok(swText.includes("晚安小记"), "/sleep-sw.js offline page missing app title");
    assert.ok(swText.includes("4-4-7"), "/sleep-sw.js offline page missing 4-4-7 breathing guide");
    assert.ok(swText.includes("15"), "/sleep-sw.js offline page missing 15s breathing cue");
    assert.ok(
      swText.includes('startsWith("/api/")'),
      "/sleep-sw.js must skip /api/ responses to prevent cross-cookie caching",
    );
  });

  await check("12. Android APK redirect/meta API & settings reasonPresets guardrail", async () => {
    const expectedApkUrl =
      "https://github.com/San-Y108/sjtu-night-harbor/releases/download/android-latest/wanan-xiaoji.apk";
    const expectedReleaseUrl =
      "https://github.com/San-Y108/sjtu-night-harbor/releases/tag/android-latest";
    const expectedShareUrl = "https://sjtu-sleep-app.vercel.app/sleep?install=android";

    const metaRes = await fetch(`${BASE}/api/sleep-app/android-apk?meta=1`);
    assert.equal(metaRes.status, 200);
    const metaText = await metaRes.text();
    assert.equal(metaText.includes("\u00b7"), false, "android-apk meta must contain zero U+00B7");
    const meta = JSON.parse(metaText);
    assert.deepEqual(meta, {
      ok: true,
      appName: "晚安小记",
      packageId: "com.sjtu.wananxiaoji",
      version: "1.5.0",
      apkDirectUrl: expectedApkUrl,
      releasePageUrl: expectedReleaseUrl,
      shareInstallUrl: expectedShareUrl,
    });

    const redirectRes = await fetch(`${BASE}/api/sleep-app/android-apk`, {
      redirect: "manual",
    });
    assert.equal(redirectRes.status, 302);
    assert.equal(redirectRes.headers.get("location"), expectedApkUrl);
    const redirectCc = redirectRes.headers.get("cache-control") || "";
    assert.ok(redirectCc.includes("no-store"), `Expected no-store Cache-Control, got ${redirectCc}`);

    const installPageRes = await fetch(`${BASE}/sleep?install=android`);
    assert.equal(installPageRes.status, 200);
    const installHtml = await installPageRes.text();
    assert.equal(installHtml.includes("\u00b7"), false, "/sleep?install=android SSR must contain zero U+00B7");
    assert.ok(
      installHtml.includes("open-android-install-btn"),
      "/sleep?install=android should render top-bar Android install entry",
    );

    const beforeState = await api("/api/sleep-app/state");
    assert.equal(beforeState.status, 200);
    const validPresets = beforeState.json.state.reasonPresets;

    const bannedPresetTerm = validPresets.map((p, idx) =>
      idx === 0
        ? {
            ...p,
            actions: [
              { id: "bad_act", label: "打卡清零强制上床", shortTag: "打卡清零" },
              ...p.actions,
            ],
          }
        : p,
    );
    const badTermRes = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reasonPresets: bannedPresetTerm }),
    });
    assert.equal(badTermRes.status, 400);
    assert.equal(badTermRes.json?.ok, false);

    const bannedPresetDot = validPresets.map((p, idx) =>
      idx === 0
        ? {
            ...p,
            label: "刷手机\u00b7停不下来",
          }
        : p,
    );
    const badDotRes = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reasonPresets: bannedPresetDot }),
    });
    assert.equal(badDotRes.status, 400);
    assert.equal(badDotRes.json?.ok, false);

    const afterState = await api("/api/sleep-app/state");
    assert.equal(afterState.status, 200);
    assert.equal(afterState.text.includes("bad_act"), false, "Rejected reasonPresets must not persist");
    assert.equal(afterState.text.includes("\u00b7"), false, "State must stay free of U+00B7");
  });

  await check("13. Tactile UX hooks, 3-segment capsule dock, tactile.css asset & zero U+00B7 across routes", async () => {
    const stateRes = await api("/api/sleep-app/state");
    assert.equal(stateRes.status, 200);
    const todayDate = stateRes.json.state.tonightPlan.date;

    const homeRes = await fetch(`${BASE}/sleep`, {
      headers: { Cookie: `sleep_app_splash_date=${todayDate}` },
    });
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.equal(homeHtml.includes("\u00b7"), false, "/sleep home SSR must contain zero U+00B7");
    assert.ok(homeHtml.includes("sleep-press"), "/sleep home SSR must include sleep-press tactile hook");
    assert.ok(homeHtml.includes("nav-scheme-dots"), "/sleep home SSR must include nav-scheme-dots");
    assert.ok(homeHtml.includes("dot-nav-0"), "/sleep home SSR must include dot-nav-0");
    assert.ok(homeHtml.includes("dot-nav-1"), "/sleep home SSR must include dot-nav-1");
    assert.ok(homeHtml.includes("dot-nav-2"), "/sleep home SSR must include dot-nav-2");

    const navMatch = homeHtml.match(/<nav[^>]*data-testid="nav-scheme-dots"[^>]*>[\s\S]*?<\/nav>/);
    assert.ok(navMatch, "Bottom 3-segment nav markup missing from /sleep SSR");
    const navHtml = navMatch[0];
    assert.ok(navHtml.includes("今晚"), "3-segment bottom nav must always show 今晚");
    assert.ok(navHtml.includes("日历"), "3-segment bottom nav must always show 日历");
    assert.ok(navHtml.includes("待办"), "3-segment bottom nav must always show 待办");
    assert.ok(navHtml.includes("min-h-[40px]"), "3-segment bottom nav buttons must have min-h-[40px]");
    assert.ok(navHtml.includes("sleep-press"), "3-segment bottom nav buttons must include sleep-press");

    const splashRes = await fetch(`${BASE}/sleep`);
    assert.equal(splashRes.status, 200);
    const splashHtml = await splashRes.text();
    assert.equal(splashHtml.includes("\u00b7"), false, "/sleep splash SSR must contain zero U+00B7");
    assert.ok(splashHtml.includes("splash-calendar"), "/sleep splash SSR must include splash-calendar");
    assert.ok(splashHtml.includes("skip-splash-btn"), "/sleep splash SSR must include skip-splash-btn");
    assert.ok(splashHtml.includes("sleep-press"), "/sleep splash SSR must include sleep-press");

    const cssHrefs = Array.from(
      new Set(
        Array.from(homeHtml.matchAll(/href="([^"]*\/_next\/static\/[^"]+\.css[^"]*)"/g)).map(
          (m) => m[1],
        ),
      ),
    );
    assert.ok(cssHrefs.length > 0, "Expected at least one compiled CSS stylesheet linked in /sleep");

    let combinedCss = "";
    for (const href of cssHrefs) {
      const cssUrl = href.startsWith("http") ? href : `${BASE}${href}`;
      const cssRes = await fetch(cssUrl);
      assert.equal(cssRes.status, 200, `Stylesheet ${href} must return 200`);
      const cssText = await cssRes.text();
      assert.equal(cssText.includes("\u00b7"), false, `Stylesheet ${href} must contain zero U+00B7`);
      combinedCss += `\n${cssText}`;
    }

    for (const selector of [
      ".sleep-press",
      ".sleep-press-subtle",
      ".sleep-sheet-backdrop",
      ".sleep-sheet-panel",
      ".sleep-page-slide-left",
      ".sleep-page-slide-right",
      ".sleep-toast-enter",
      ".sleep-check-pop",
      "prefers-reduced-motion",
    ]) {
      assert.ok(
        combinedCss.includes(selector),
        `Compiled /sleep CSS missing required tactile rule: ${selector}`,
      );
    }

    const extraRoutes = [
      "/sleep?install=android",
      "/sleep/manifest.webmanifest",
      "/sleep-sw.js",
      "/api/sleep-app/android-apk?meta=1",
      "/api/sleep-app/push/alarm.ics",
    ];
    for (const route of extraRoutes) {
      const res = await fetch(`${BASE}${route}`);
      assert.equal(res.status, 200, `Route ${route} must return 200`);
      const text = await res.text();
      assert.equal(text.includes("\u00b7"), false, `Route ${route} must contain zero U+00B7`);
    }
  });

  await check("14. 05:00 sleep-cycle unification: post-midnight state persistence, 01:30 experience date & park_ddl morning wakeup", async () => {
    const fresh = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startFresh: true }),
    });
    assert.equal(fresh.status, 200);

    const addDdl = await api("/api/sleep-app/ddl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add",
        title: "离散数学作业第七次",
        dueAt: "2026-12-09T20:00:00+08:00",
        courseOrGroup: "CS1201 | Canvas",
      }),
    });
    assert.equal(addDdl.status, 200);
    const createdDdl = addDdl.json.state.ddlItems.find((d) => d.title === "离散数学作业第七次");
    assert.ok(createdDdl, "Created DDL must exist");

    const night2350 = "2026-12-08T23:50:00+08:00";
    const snooze = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "snooze_10m", simulatedNowIso: night2350 }),
    });
    assert.equal(snooze.status, 200);
    assert.equal(snooze.json.state.tonightPlan.date, "2026-12-08");
    assert.equal(snooze.json.state.tonightPlan.snoozeCountTonight, 1);

    const leisure = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "guilt_free_20m", simulatedNowIso: night2350 }),
    });
    assert.equal(leisure.status, 200);
    assert.equal(leisure.json.state.tonightPlan.date, "2026-12-08");
    assert.equal(leisure.json.state.tonightPlan.usedLeisure20mTonight, true);
    assert.equal(
      leisure.json.state.tonightPlan.leisureAllowanceUntil,
      new Date("2026-12-09T00:10:00+08:00").toISOString(),
    );

    const parkRes = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "park_ddl", simulatedNowIso: night2350 }),
    });
    assert.equal(parkRes.status, 200);
    assert.equal(parkRes.json.state.tonightPlan.parkedDdlId, createdDdl.id);
    const parkedItem = parkRes.json.state.ddlItems.find((d) => d.id === createdDdl.id);
    assert.equal(parkedItem?.parkedFromCycleDate, "2026-12-08");
    assert.equal(parkedItem?.parkedForMorningDate, "2026-12-09");
    assert.equal(parkRes.json.notifications.ddlNudge.hasUrgent, false);

    const breathRes = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "log_micro_signal",
        event: "breath_complete_15s",
        arm: "breath_447",
        simulatedNowIso: night2350,
      }),
    });
    assert.equal(breathRes.status, 200);
    assert.equal(
      breathRes.json.state.tonightPlan.breathingCompletedAt,
      new Date(night2350).toISOString(),
    );

    // 00:05 after midnight (still before 05:00 cutoff) must preserve every tonightPlan field
    const afterMidnight = await api(
      `/api/sleep-app/state?now=${encodeURIComponent("2026-12-09T00:05:00+08:00")}`,
    );
    assert.equal(afterMidnight.status, 200);
    assert.equal(afterMidnight.json.state.tonightPlan.date, "2026-12-08");
    assert.equal(
      afterMidnight.json.state.tonightPlan.leisureAllowanceUntil,
      new Date("2026-12-09T00:10:00+08:00").toISOString(),
    );
    assert.equal(afterMidnight.json.state.tonightPlan.usedLeisure20mTonight, true);
    assert.equal(afterMidnight.json.state.tonightPlan.snoozeCountTonight, 1);
    assert.equal(afterMidnight.json.state.tonightPlan.parkedDdlId, createdDdl.id);
    assert.equal(
      afterMidnight.json.state.tonightPlan.breathingCompletedAt,
      new Date(night2350).toISOString(),
    );
    assert.equal(afterMidnight.json.notifications.ddlNudge.hasUrgent, false);

    // 01:30 experience submission lands on 2026-12-08 (previous evening's sleep cycle)
    const exp0130 = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "experience",
        simulatedBedtime: "01:30",
        experienceBlocker: "phone_hook",
        simulatedNowIso: "2026-12-09T01:30:00+08:00",
      }),
    });
    assert.equal(exp0130.status, 200);
    const rec08 = exp0130.json.state.calendarDays.find((d) => d.date === "2026-12-08");
    const rec09 = exp0130.json.state.calendarDays.find((d) => d.date === "2026-12-09");
    assert.ok(rec08, "01:30 experience must be recorded on 2026-12-08 cycle date");
    assert.equal(rec09, undefined, "01:30 experience must NOT create a 2026-12-09 record");
    assert.equal(rec08.statusNote, "我们又积累了一次经验");
    assert.equal(rec08.experienceBlocker, "phone_hook");
    assert.equal(exp0130.json.state.tonightPlan.usedLeisure20mTonight, true);

    // 08:30 after 05:00 cutoff: rolls tonightPlan to 2026-12-09 and gently wakes parked DDL
    const morning0830 = await api(
      `/api/sleep-app/state?now=${encodeURIComponent("2026-12-09T08:30:00+08:00")}`,
    );
    assert.equal(morning0830.status, 200);
    assert.equal(morning0830.json.state.tonightPlan.date, "2026-12-09");
    assert.equal(morning0830.json.state.tonightPlan.usedLeisure20mTonight, false);
    assert.equal(morning0830.json.state.tonightPlan.snoozeCountTonight, 0);
    assert.equal(morning0830.json.state.tonightPlan.parkedDdlId, null);
    assert.equal(morning0830.json.state.tonightPlan.breathingCompletedAt, null);
    const morningDdl = morning0830.json.state.ddlItems.find((d) => d.id === createdDdl.id);
    assert.equal(morningDdl?.parkedForMorningDate, "2026-12-09");
    assert.equal(morning0830.json.notifications.ddlNudge.hasUrgent, true);
    assert.equal(morning0830.json.notifications.ddlNudge.isMorningParkedReminder, true);
    assert.ok(
      morning0830.json.notifications.ddlNudge.body.includes(
        "昨晚留到今早的「离散数学作业第七次」，今天白天顺手推进一点就好",
      ),
      `Unexpected morning parked DDL body: ${morning0830.json.notifications.ddlNudge.body}`,
    );

    // Next cycle (2026-12-10 08:30) cleans expired parkedForMorningDate < 2026-12-10
    const nextDay = await api(
      `/api/sleep-app/state?now=${encodeURIComponent("2026-12-10T08:30:00+08:00")}`,
    );
    assert.equal(nextDay.status, 200);
    const cleanedDdl = nextDay.json.state.ddlItems.find((d) => d.id === createdDdl.id);
    assert.equal(cleanedDdl?.parkedForMorningDate, null);
  });

  await check("15. Stage 1 Contextual Bandit determinism, silent_backoff push guard, reward settlement & zero-PII research export", async () => {
    const reset = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetDemo: true }),
    });
    assert.equal(reset.status, 200);
    assert.ok(
      reset.json.notifications.bedtimeCompanion.personalProofEcho,
      "Demo state with >=6 rated nights and lift should echo personal body-feel proof",
    );
    assert.ok(
      reset.json.notifications.bedtimeCompanion.regretLine.includes(
        reset.json.notifications.bedtimeCompanion.personalProofEcho,
      ),
    );

    // Seed PII bait fields that MUST NEVER leak into research-export
    const secretBark = "https://api.day.app/SuperSecretBarkKeyW7";
    const secretNtfy = "secret-ntfy-topic-w7";
    const secretDdlTitle = "机密量子物理实验报告PII_XYZ";
    const secretAction = "自定义私密睡前动作PII_ABC";

    const setPush = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pushChannels: { webPushEnabled: true, barkUrl: secretBark, ntfyTopic: secretNtfy },
      }),
    });
    assert.equal(setPush.status, 200);

    const addSecretDdl = await api("/api/sleep-app/ddl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add",
        title: secretDdlTitle,
        dueAt: "2026-12-09T18:00:00+08:00",
        courseOrGroup: "PHYS3001 | Canvas",
      }),
    });
    assert.equal(addSecretDdl.status, 200);

    const addSecretAct = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "update_preset",
        reasonId: "busy_phone",
        customActionLabel: secretAction,
        shortTag: "私密动作",
        simulatedNowIso: "2026-12-08T22:25:00+08:00",
      }),
    });
    assert.equal(addSecretAct.status, 200);

    // Same-night determinism + valid propensity (0 < p <= 1) + zero AI jargon
    const nightIso = "2026-12-08T22:30:00+08:00";
    const s1 = await api(`/api/sleep-app/state?now=${encodeURIComponent(nightIso)}`);
    const s2 = await api(`/api/sleep-app/state?now=${encodeURIComponent(nightIso)}`);
    assert.equal(s1.status, 200);
    assert.equal(s2.status, 200);
    const r1 = s1.json.notifications.psychRouting;
    const r2 = s2.json.notifications.psychRouting;
    assert.ok(r1 && r2, "psychRouting must be attached to notifications bundle");
    assert.equal(r1.cycleDate, "2026-12-08");
    assert.ok(r1.contextBucket, "22:30 night window should enter a Bandit context bucket");
    assert.equal(r1.phase, r2.phase);
    assert.equal(r1.contextBucket, r2.contextBucket);
    assert.equal(r1.primaryArm, r2.primaryArm);
    assert.equal(r1.propensity, r2.propensity);
    assert.ok(r1.propensity > 0 && r1.propensity <= 1, `Invalid propensity: ${r1.propensity}`);
    assert.equal(r1.orderedArms[0], r1.primaryArm);
    const plainTextBundle = `${r1.reasonTag} ${r1.primaryCtaLabel} ${r1.helperLine}`;
    for (const jargon of ["AI", "模型", "算法", "Bandit", "\u00b7"]) {
      assert.equal(plainTextBundle.includes(jargon), false, `Routing copy leaked jargon: ${jargon}`);
    }

    // First exposure locks decisionLog; repeated exposure does not duplicate
    const exp1 = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "log_micro_signal",
        event: "route_exposure",
        arm: r1.primaryArm,
        simulatedNowIso: nightIso,
      }),
    });
    assert.equal(exp1.status, 200);
    assert.equal(exp1.json.state.decisionLogs.length, 1);
    const lockedLog = exp1.json.state.decisionLogs[0];
    assert.equal(lockedLog.cycleDate, "2026-12-08");
    assert.equal(lockedLog.chosenArm, r1.primaryArm);
    assert.ok(lockedLog.propensity > 0 && lockedLog.propensity <= 1);
    assert.equal(lockedLog.rewardSettled, false);

    const exp2 = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "log_micro_signal",
        event: "route_exposure",
        simulatedNowIso: "2026-12-08T22:40:00+08:00",
      }),
    });
    assert.equal(exp2.status, 200);
    assert.equal(exp2.json.state.decisionLogs.length, 1);
    assert.equal(exp2.json.notifications.psychRouting.primaryArm, lockedLog.chosenArm);
    assert.equal(exp2.json.notifications.psychRouting.reusedExistingDecision, true);

    // Invalid micro signal rejected with 400
    const badSig = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "log_micro_signal", event: "unknown_evt" }),
    });
    assert.equal(badSig.status, 400);

    // 01:45 post-midnight silent_backoff intercepts external push when respectSilence=true
    const blockedPush = await api("/api/sleep-app/push/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        moment: "bedtime",
        sendExternal: true,
        respectSilence: true,
        simulatedNowIso: "2026-12-09T01:45:00+08:00",
      }),
    });
    assert.equal(blockedPush.status, 200);
    assert.equal(blockedPush.json.silenceMode, "silent_backoff");
    assert.equal(blockedPush.json.delivered.length, 1);
    assert.equal(blockedPush.json.delivered[0].channel, "silent_backoff");
    assert.equal(blockedPush.json.delivered[0].ok, true);
    assert.equal(
      blockedPush.json.delivered[0].detail,
      "当前处于深夜破窗保护或连续静默退避期，已自动跳过外部打扰推送",
    );

    // Using guilt_free_20m excludes it from eligibleArms for the rest of tonight
    const useLeisure = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "guilt_free_20m",
        simulatedNowIso: "2026-12-08T22:50:00+08:00",
      }),
    });
    assert.equal(useLeisure.status, 200);
    assert.equal(
      useLeisure.json.notifications.psychRouting.eligibleArms.includes("guilt_free_20m"),
      false,
    );
    assert.equal(
      useLeisure.json.notifications.psychRouting.eligibleArms.includes("breath_447"),
      true,
    );

    // Completing winddown backfills decisionLog outcome fields
    const completeNight = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete",
        simulatedBedtime: "23:25",
        simulatedNowIso: "2026-12-08T23:25:00+08:00",
      }),
    });
    assert.equal(completeNight.status, 200);
    const backfilled = completeNight.json.state.decisionLogs.find(
      (l) => l.cycleDate === "2026-12-08",
    );
    assert.equal(backfilled?.acceptedTonight, true);
    assert.equal(backfilled?.outcomeBedtime, "23:25");
    assert.equal(backfilled?.outcomeActionCompleted, true);
    assert.equal(backfilled?.rewardSettled, false);

    // Morning feel check-in settles delayed reward & updates banditPosteriors (idempotently)
    const settleMorning = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "record_morning_feel",
        energy: "fresh",
        date: "2026-12-08",
        simulatedNowIso: "2026-12-09T08:30:00+08:00",
      }),
    });
    assert.equal(settleMorning.status, 200);
    assert.equal(settleMorning.json.settledBanditCount, 1);
    const settledLog = settleMorning.json.state.decisionLogs.find(
      (l) => l.cycleDate === "2026-12-08",
    );
    assert.equal(settledLog?.rewardSettled, true);
    assert.ok(
      typeof settledLog?.rewardValue === "number" &&
        settledLog.rewardValue >= 0 &&
        settledLog.rewardValue <= 1,
    );
    const postKey = `${lockedLog.contextBucket}:${lockedLog.chosenArm}`;
    const post1 = settleMorning.json.state.banditPosteriors[postKey];
    assert.ok(post1, `Expected posterior for ${postKey}`);
    assert.equal(post1.pulls, 1);
    assert.equal(post1.obsSuccess, settledLog.rewardValue);

    // Repeat morning feel update must NOT double-settle posterior
    const repeatMorning = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "record_morning_feel",
        energy: "okay",
        date: "2026-12-08",
        simulatedNowIso: "2026-12-09T08:35:00+08:00",
      }),
    });
    assert.equal(repeatMorning.status, 200);
    assert.equal(repeatMorning.json.settledBanditCount, 0);
    assert.equal(repeatMorning.json.state.banditPosteriors[postKey].pulls, 1);

    // Anonymous research export schema & strict zero-PII firewall
    const exportRes = await api(
      `/api/sleep-app/research-export?now=${encodeURIComponent("2026-12-09T08:40:00+08:00")}`,
    );
    assert.equal(exportRes.status, 200);
    assert.equal(exportRes.json.ok, true);
    assert.equal(exportRes.json.schemaVersion, "wanan-stage2-anon-v1");
    assert.match(exportRes.json.userHash, /^anon_[0-9a-f]{12}$/);
    assert.ok(typeof exportRes.json.privacyGuarantee === "string" && exportRes.json.privacyGuarantee.length > 0);
    assert.equal(
      exportRes.json.summary.totalRecordedNights,
      exportRes.json.sleepTrajectories.length,
    );
    assert.equal(
      exportRes.json.summary.decisionLogCount,
      exportRes.json.banditTrajectories.length,
    );
    assert.equal(exportRes.json.summary.settledBanditCount, 1);
    assert.ok(exportRes.json.banditPosteriors[postKey]);

    for (const forbidden of [
      "交大同学",
      secretBark,
      "SuperSecretBarkKeyW7",
      secretNtfy,
      secretDdlTitle,
      secretAction,
      TEST_UID,
      "displayName",
      "barkUrl",
      "ntfyTopic",
      "actionLabel",
      "\u00b7",
    ]) {
      assert.equal(
        exportRes.text.includes(forbidden),
        false,
        `research-export leaked forbidden PII/token: ${forbidden}`,
      );
    }

    // Returning after >= 2 ignored days activates silent_backoff + welcomeBackLine
    const gapReturn = await api(
      `/api/sleep-app/state?now=${encodeURIComponent("2026-12-12T22:15:00+08:00")}`,
    );
    assert.equal(gapReturn.status, 200);
    assert.ok(gapReturn.json.state.consecutiveIgnoredDays >= 2);
    assert.equal(gapReturn.json.notifications.psychRouting.silenceMode, "silent_backoff");
    assert.ok(
      typeof gapReturn.json.notifications.psychRouting.welcomeBackLine === "string" &&
        gapReturn.json.notifications.psychRouting.welcomeBackLine.includes("欢迎回来"),
    );

    // Fresh state: zero fake proof echo & excludes park_one_ddl when no unparked DDL exists
    const freshCheck = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startFresh: true }),
    });
    assert.equal(freshCheck.status, 200);
    assert.equal(freshCheck.json.notifications.bedtimeCompanion.personalProofEcho, null);
    assert.equal(
      freshCheck.json.notifications.psychRouting.eligibleArms.includes("park_one_ddl"),
      false,
    );

    const shiftIsoDate = (isoDate, offsetDays) => {
      const ms = Date.parse(`${isoDate}T12:00:00+08:00`) + offsetDays * 86400000;
      const shifted = new Date(ms + 8 * 3600000);
      return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(shifted.getUTCDate()).padStart(2, "0")}`;
    };

    // Probe D (no wearable, no explicit `date`): 2 consecutive nights from startFresh
    const d1 = freshCheck.json.state.tonightPlan.date;
    const d2 = shiftIsoDate(d1, 1);
    const d3 = shiftIsoDate(d1, 2);
    const d4 = shiftIsoDate(d1, 3);
    const d5 = shiftIsoDate(d1, 4);

    const probeDPlan = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "select",
        reasonId: "busy_phone",
        simulatedNowIso: `${d1}T22:20:00+08:00`,
      }),
    });
    assert.equal(probeDPlan.status, 200);

    const probeDExp1 = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "log_micro_signal",
        event: "route_exposure",
        simulatedNowIso: `${d1}T22:30:00+08:00`,
      }),
    });
    assert.equal(probeDExp1.status, 200);
    assert.equal(
      probeDExp1.json.state.decisionLogs.filter((l) => l.cycleDate === d1).length,
      1,
    );

    // P2-1: card_tap on breath_447 / morning_capsule must NOT prematurely set acceptedTonight=true
    for (const deferredArm of ["breath_447", "morning_capsule"]) {
      const tapRes = await api("/api/sleep-app/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "log_micro_signal",
          event: "card_tap",
          arm: deferredArm,
          simulatedNowIso: `${d1}T22:31:00+08:00`,
        }),
      });
      assert.equal(tapRes.status, 200);
      const tapLog = tapRes.json.state.decisionLogs.find((l) => l.cycleDate === d1);
      assert.equal(
        tapLog?.acceptedTonight,
        false,
        `card_tap(${deferredArm}) must not mark acceptedTonight=true before completion`,
      );
    }

    const probeDComplete1 = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete",
        simulatedBedtime: "00:50",
        simulatedNowIso: `${d2}T00:50:00+08:00`,
      }),
    });
    assert.equal(probeDComplete1.status, 200);

    const probeDFeel1 = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "record_morning_feel",
        energy: "fresh",
        simulatedNowIso: `${d2}T08:00:00+08:00`,
      }),
    });
    assert.equal(probeDFeel1.status, 200);
    assert.equal(probeDFeel1.json.settledBanditCount, 1);
    assert.equal(probeDFeel1.json.state.latestWakeEvent.date, d1);
    assert.notEqual(probeDFeel1.json.state.latestWakeEvent.sourceDeviceLabel, "准备就绪");
    assert.equal(probeDFeel1.json.state.latestWakeEvent.morningEnergy, "fresh");
    assert.equal(
      probeDFeel1.json.state.calendarDays.find((d) => d.date === d1)?.morningEnergy,
      "fresh",
    );
    assert.equal(
      probeDFeel1.json.state.decisionLogs.find((l) => l.cycleDate === d1)?.rewardSettled,
      true,
    );

    const probeDExp2 = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "log_micro_signal",
        event: "route_exposure",
        simulatedNowIso: `${d2}T22:30:00+08:00`,
      }),
    });
    assert.equal(probeDExp2.status, 200);

    const probeDComplete2 = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete",
        simulatedBedtime: "00:55",
        simulatedNowIso: `${d3}T00:55:00+08:00`,
      }),
    });
    assert.equal(probeDComplete2.status, 200);

    const probeDFeel2 = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "record_morning_feel",
        energy: "okay",
        simulatedNowIso: `${d3}T08:00:00+08:00`,
      }),
    });
    assert.equal(probeDFeel2.status, 200);
    assert.equal(probeDFeel2.json.settledBanditCount, 1);
    assert.equal(probeDFeel2.json.state.latestWakeEvent.date, d2);
    assert.equal(probeDFeel2.json.state.latestWakeEvent.morningEnergy, "okay");
    assert.equal(
      probeDFeel2.json.state.calendarDays.find((d) => d.date === d1)?.morningEnergy,
      "fresh",
      "Night 2 morning feel without date must not overwrite Night 1 morningEnergy",
    );
    assert.equal(
      probeDFeel2.json.state.calendarDays.find((d) => d.date === d2)?.morningEnergy,
      "okay",
    );
    assert.equal(
      probeDFeel2.json.state.decisionLogs.find((l) => l.cycleDate === d2)?.rewardSettled,
      true,
    );

    // P2-2: 00:00-00:29 uses continuous openNightMin (>= 23:30) when snoozeCount === 1 & deltaToMedian < 0
    const midnightSnooze = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "snooze_10m",
        simulatedNowIso: `${d4}T00:15:00+08:00`,
      }),
    });
    assert.equal(midnightSnooze.status, 200);
    assert.equal(midnightSnooze.json.notifications.psychRouting.phase, "scroll_paralysis");

    // P2-1: guilt_free_20m and park_ddl atomically ensure decisionLog without prior route_exposure
    const atomicLeisure = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "guilt_free_20m",
        simulatedNowIso: `${d4}T00:16:00+08:00`,
      }),
    });
    assert.equal(atomicLeisure.status, 200);
    const d3Log = atomicLeisure.json.state.decisionLogs.find((l) => l.cycleDate === d3);
    assert.ok(d3Log, "guilt_free_20m must atomically ensure decisionLog for current sleep cycle");
    if (d3Log.chosenArm === "guilt_free_20m") {
      assert.equal(d3Log.acceptedTonight, true);
    }

    const addProbeDdl = await api("/api/sleep-app/ddl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add",
        title: "回归验证待办",
        dueAt: `${d5}T18:00:00+08:00`,
        courseOrGroup: "CS1001",
      }),
    });
    assert.equal(addProbeDdl.status, 200);
    const atomicPark = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "park_ddl",
        simulatedNowIso: `${d4}T22:30:00+08:00`,
      }),
    });
    assert.equal(atomicPark.status, 200);
    const d4Log = atomicPark.json.state.decisionLogs.find((l) => l.cycleDate === d4);
    assert.ok(d4Log, "park_ddl must atomically ensure decisionLog for current sleep cycle");
    if (d4Log.chosenArm === "park_one_ddl") {
      assert.equal(d4Log.acceptedTonight, true);
    }

    // Probe C (demo state, no explicit `date`): Night 1 settles cleanly next morning
    const demoProbe = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetDemo: true }),
    });
    assert.equal(demoProbe.status, 200);
    const demoToday = demoProbe.json.state.tonightPlan.date;
    const demoTomorrow = shiftIsoDate(demoToday, 1);
    assert.ok(demoProbe.json.state.latestWakeEvent.date < demoToday);

    const probeCExp = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "log_micro_signal",
        event: "route_exposure",
        simulatedNowIso: `${demoToday}T22:30:00+08:00`,
      }),
    });
    assert.equal(probeCExp.status, 200);

    const probeCComplete = await api("/api/sleep-app/winddown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete",
        simulatedBedtime: "23:20",
        simulatedNowIso: `${demoToday}T23:20:00+08:00`,
      }),
    });
    assert.equal(probeCComplete.status, 200);

    const probeCFeel = await api("/api/sleep-app/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "record_morning_feel",
        energy: "fresh",
        simulatedNowIso: `${demoTomorrow}T08:00:00+08:00`,
      }),
    });
    assert.equal(probeCFeel.status, 200);
    assert.equal(probeCFeel.json.settledBanditCount, 1);
    assert.equal(probeCFeel.json.state.latestWakeEvent.date, demoToday);
    assert.equal(probeCFeel.json.state.latestWakeEvent.morningEnergy, "fresh");
    assert.equal(
      probeCFeel.json.state.calendarDays.find((d) => d.date === demoToday)?.morningEnergy,
      "fresh",
    );
    assert.equal(
      probeCFeel.json.state.decisionLogs.find((l) => l.cycleDate === demoToday)?.rewardSettled,
      true,
    );

    // SSR hook verification on /sleep home
    const demoAgain = await api("/api/sleep-app/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetDemo: true }),
    });
    const cycleToday = demoAgain.json.state.tonightPlan.date;
    const ssrHome = await fetch(`${BASE}/sleep`, {
      headers: { Cookie: `sleep_app_splash_date=${cycleToday}` },
    });
    assert.equal(ssrHome.status, 200);
    const ssrHtml = await ssrHome.text();
    assert.equal(ssrHtml.includes("\u00b7"), false, "/sleep SSR must have zero U+00B7");
    assert.ok(ssrHtml.includes("psych-routing-strip"), "/sleep SSR missing psych-routing-strip");
    assert.ok(ssrHtml.includes("psych-primary-cta"), "/sleep SSR missing psych-primary-cta");
    assert.ok(ssrHtml.includes("park-urgent-ddl-btn"), "/sleep SSR missing park-urgent-ddl-btn");
  });

  await check("16. Android v1.5.0 metadata, offline bundle CSP & integrity, SHA-256 vectors & zero U+00B7", async () => {
    const metaRes = await fetch(`${BASE}/api/sleep-app/android-apk?meta=1`);
    assert.equal(metaRes.status, 200);
    const metaRaw = await metaRes.text();
    assert.equal(metaRaw.includes("\u00b7"), false, "v1.5.0 meta must contain zero U+00B7");
    const meta = JSON.parse(metaRaw);
    assert.equal(meta.ok, true);
    assert.equal(meta.appName, "晚安小记");
    assert.equal(meta.packageId, "com.sjtu.wananxiaoji");
    assert.equal(meta.version, "1.5.0");

    // Offline bundle build & artifact assertions into an isolated temporary dir under web/
    const tmpOutDir = path.join(WEB_DIR, `.android-bundle-verify-${Date.now()}`);
    try {
      execFileSync(
        process.execPath,
        [path.join(WEB_DIR, "scripts/build-android-bundle.mjs"), "--out-dir", tmpOutDir],
        { cwd: WEB_DIR, stdio: "pipe" },
      );

      const htmlPath = path.join(tmpOutDir, "index.html");
      const cssPath = path.join(tmpOutDir, "app.css");
      const jsPath = path.join(tmpOutDir, "app.js");

      assert.equal(existsSync(htmlPath), true, "offline bundle missing index.html");
      assert.equal(existsSync(cssPath), true, "offline bundle missing app.css");
      assert.equal(existsSync(jsPath), true, "offline bundle missing app.js");
      assert.ok(statSync(cssPath).size > 20 * 1024, "app.css must be > 20KB");
      assert.ok(statSync(jsPath).size > 120 * 1024, "app.js must be > 120KB");

      const htmlText = readFileSync(htmlPath, "utf-8");
      const cssText = readFileSync(cssPath, "utf-8");
      const jsText = readFileSync(jsPath, "utf-8");

      const expectedCsp =
        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'";
      assert.ok(
        htmlText.includes(`http-equiv="Content-Security-Policy" content="${expectedCsp}"`),
        "index.html must include strict offline CSP",
      );
      assert.ok(htmlText.includes('<link rel="stylesheet" href="/app.css">'));
      assert.ok(htmlText.includes('<script defer src="/app.js"></script>'));
      assert.ok(htmlText.includes('<div id="app"></div>'));
      assert.ok(cssText.includes("sleep-press"), "app.css must contain sleep-app tactile styles");

      assert.equal(htmlText.includes("\u00b7"), false, "offline index.html contains U+00B7");
      assert.equal(cssText.includes("\u00b7"), false, "offline app.css contains U+00B7");
      assert.equal(jsText.includes("\u00b7"), false, "offline app.js contains U+00B7");
      assert.equal(jsText.includes("node:fs"), false, "offline app.js contains unresolved node:fs");
      assert.equal(jsText.includes("node:path"), false, "offline app.js contains unresolved node:path");

      // Ensure app.js never invokes bare/unguarded Buffer.from(...) in Android WebView (no Node Buffer)
      for (const match of jsText.matchAll(/\bBuffer\.from\s*\(/g)) {
        const start = Math.max(0, (match.index ?? 0) - 100);
        const preceding = jsText.slice(start, match.index ?? 0);
        assert.match(
          preceding,
          /(?:typeof\s+Buffer\s*(?:!==?\s*["']undefined["']|<\s*["']u["'])|["']undefined["']\s*!==?\s*typeof\s+Buffer)/,
          `offline app.js contains unguarded Buffer.from near: ${jsText.slice(start, (match.index ?? 0) + 40)}`,
        );
      }
    } finally {
      rmSync(tmpOutDir, { recursive: true, force: true });
    }

    // RFC 2047 UTF-8 Base64 ntfy header encoding in Buffer-free WebView sandboxes (with & without btoa)
    const require = createRequire(import.meta.url);
    const ts = require("typescript");
    const validationSource = readFileSync(
      path.join(WEB_DIR, "src/lib/sleep-app/validation.ts"),
      "utf-8",
    );
    const transpiledValidation = ts.transpileModule(validationSource, {
      fileName: "validation.ts",
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true,
      },
    }).outputText;
    const chineseCases = [
      { raw: "我们一起来完成今晚最后的收尾动作吧", normalized: "我们一起来完成今晚最后的收尾动作吧" },
      { raw: "晚安小记\n早点休息 🌙", normalized: "晚安小记 早点休息 🌙" },
      { raw: "  晨起轻提醒：昨晚睡得很好  ", normalized: "晨起轻提醒：昨晚睡得很好" },
      { raw: "a", normalized: "a", ascii: true },
      { raw: "Sleep App Reminder 23:00", normalized: "Sleep App Reminder 23:00", ascii: true },
    ];
    for (const includeBtoa of [true, false]) {
      const valMod = { exports: {} };
      const sandbox = {
        module: valMod,
        exports: valMod.exports,
        require: (spec) => {
          if (spec === "@/lib/sleep-metrics") return {};
          throw new Error(`Unexpected require in validation sandbox: ${spec}`);
        },
        TextEncoder,
        Uint8Array,
      };
      if (includeBtoa) {
        sandbox.btoa = globalThis.btoa;
      }
      vm.runInNewContext(transpiledValidation, sandbox);
      const { encodeRfc2047Utf8 } = valMod.exports;
      assert.equal(typeof encodeRfc2047Utf8, "function");
      for (const tc of chineseCases) {
        const actual = encodeRfc2047Utf8(tc.raw);
        if (tc.ascii) {
          assert.equal(actual, tc.normalized, `ASCII header mismatch (btoa=${includeBtoa})`);
        } else {
          const expected = `=?UTF-8?B?${Buffer.from(tc.normalized, "utf-8").toString("base64")}?=`;
          assert.match(actual, /^=\?UTF-8\?B\?[A-Za-z0-9+/]+=*\?=$/);
          assert.equal(actual, expected, `RFC 2047 UTF-8 Base64 mismatch (btoa=${includeBtoa})`);
        }
      }
    }

    // FIPS 180-4 SHA-256 & crypto shim verification against node:crypto
    const cryptoSource = readFileSync(
      path.join(WEB_DIR, "src/sleep-apk/browser-crypto.ts"),
      "utf-8",
    );
    const transpiled = ts.transpileModule(cryptoSource, {
      fileName: "browser-crypto.ts",
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true,
      },
    }).outputText;
    const mod = { exports: {} };
    vm.runInNewContext(transpiled, {
      module: mod,
      exports: mod.exports,
      TextEncoder,
      TextDecoder,
      Uint8Array,
      Uint32Array,
      DataView,
      ArrayBuffer,
      crypto: globalThis.crypto,
      btoa: globalThis.btoa,
    });
    const shim = mod.exports;
    assert.equal(
      shim.createHash("sha256").update("abc").digest("hex"),
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      "browser-crypto sha256('abc') must match FIPS 180-4 test vector",
    );
    assert.equal(
      shim.createHash("sha256").update("").digest("hex"),
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "browser-crypto sha256('') must match FIPS 180-4 test vector",
    );
    assert.equal(
      shim
        .createHash("sha256")
        .update("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")
        .digest("hex"),
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
    assert.equal(
      shim.createHash("sha256").update("a").update("b").update("c").digest("hex"),
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      "streaming .update() must match single-shot sha256",
    );

    const sampleInputs = [
      "wanan-xiaoji-stage2-anon-salt-v1:apk_0123456789abcdef",
      "晚安小记-交大离线引擎-SHA256-UTF8测试",
      "x".repeat(55),
      "x".repeat(56),
      "x".repeat(63),
      "x".repeat(64),
      "x".repeat(65),
      "x".repeat(128),
    ];
    for (const sample of sampleInputs) {
      const expected = createHash("sha256").update(sample).digest("hex");
      const actual = shim.createHash("sha256").update(sample).digest("hex");
      assert.equal(actual, expected, `sha256 mismatch for input len=${sample.length}`);
    }

    const uuid = shim.randomUUID();
    assert.match(
      uuid,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    const hexId = shim.randomBytes(8).toString("hex");
    assert.match(hexId, /^[0-9a-f]{16}$/);

    // Source-level zero U+00B7 check across sleep-apk and sleep-app source files
    const checkDirs = [
      path.join(WEB_DIR, "src/sleep-apk"),
      path.join(WEB_DIR, "src/lib/sleep-app"),
      path.join(WEB_DIR, "src/components/sleep-app"),
    ];
    for (const dir of checkDirs) {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (!statSync(full).isFile()) continue;
        const content = readFileSync(full, "utf-8");
        assert.equal(content.includes("\u00b7"), false, `U+00B7 found in ${full}`);
      }
    }
    for (const scriptName of ["ts-loader.cjs", "build-android-bundle.mjs"]) {
      const full = path.join(WEB_DIR, "scripts", scriptName);
      assert.equal(readFileSync(full, "utf-8").includes("\u00b7"), false, `U+00B7 found in ${full}`);
    }
  });

  console.log(`\nALL_SLEEP_APP_SUITES_PASSED: ${passed}/${passed}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
