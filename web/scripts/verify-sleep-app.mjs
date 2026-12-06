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

  console.log(`\nALL_SLEEP_APP_SUITES_PASSED: ${passed}/${passed}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
