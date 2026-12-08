import assert from "node:assert/strict";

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
      version: "1.3.0",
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

  console.log(`\nALL_SLEEP_APP_SUITES_PASSED: ${passed}/${passed}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
