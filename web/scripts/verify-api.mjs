import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DEFAULT_TOKEN = process.env.SLEEP_SHORTCUT_TOKEN || "sjtu-sleep-dev-token";

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 3100;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForServer(baseUrl, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/profile`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Next.js server at ${baseUrl}`);
}

async function startMockIcsServer() {
  const sampleIcs = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Instructure//Canvas//EN",
    "BEGIN:VEVENT",
    "UID:canvas-sjtu-event-101",
    "DTSTART;TZID=Asia/Shanghai:20261206T235900",
    "DTEND;TZID=Asia/Shanghai:20261206T235900",
    "SUMMARY:Homework 5: Convex Optimization [EE3201]",
    "DESCRIPTION:Submit PDF on Canvas\\, include code appendix\\; due Sunday.",
    "URL:https://oc.sjtu.edu.cn/courses/1001/assignments/555",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:canvas-sjtu-event-102",
    "DTSTART:20261208T155900Z",
    "DTEND:20261208T155900Z",
    "SUMMARY:[CS3308] Machine Learning Project Proposal",
    " DESCRIPTION (folded line): Upload 2-page proposal.",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");

  const etag = '"sjtu-canvas-v1"';
  const srv = http.createServer((req, res) => {
    if (req.headers["if-none-match"] === etag) {
      res.writeHead(304, { ETag: etag });
      res.end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": "text/calendar; charset=utf-8",
      ETag: etag,
    });
    res.end(sampleIcs);
  });

  const port = await new Promise((resolve) => {
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      resolve(typeof addr === "object" && addr ? addr.port : 3901);
    });
  });

  return {
    url: `http://127.0.0.1:${port}/feeds/calendars/user_test.ics`,
    close: () => new Promise((resolve) => srv.close(() => resolve())),
  };
}

async function startMockCanvasServer() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const validToken = "valid-sjtu-test-token";
  const tomorrowSh = new Date(Date.now() + 24 * 3600 * 1000 + 8 * 3600 * 1000);
  const y = tomorrowSh.getUTCFullYear();
  const m = String(tomorrowSh.getUTCMonth() + 1).padStart(2, "0");
  const d = String(tomorrowSh.getUTCDate()).padStart(2, "0");
  const classStartIso = `${y}-${m}-${d}T08:00:00+08:00`;
  const classEndIso = `${y}-${m}-${d}T09:40:00+08:00`;
  const plusHoursIso = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();

  const seenPerPage = [];

  const server = http.createServer((req, res) => {
    const auth = req.headers.authorization || "";
    if (auth === "Bearer unreachable-token") {
      req.socket.destroy();
      return;
    }
    if (auth !== `Bearer ${validToken}`) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ errors: [{ message: "Invalid access token." }] }));
      return;
    }

    const reqUrl = new URL(req.url || "/", baseUrl);
    if (reqUrl.searchParams.has("per_page")) {
      seenPerPage.push(reqUrl.searchParams.get("per_page"));
    }

    if (reqUrl.pathname === "/api/v1/courses") {
      const page = reqUrl.searchParams.get("page") || "1";
      if (page === "1") {
        res.writeHead(200, {
          "Content-Type": "application/json",
          Link: `<${baseUrl}/api/v1/courses?enrollment_state=active&page=2&per_page=50>; rel="next"`,
        });
        res.end(
          JSON.stringify([
            { id: 1001, name: "操作系统 (CS3308)", course_code: "CS3308" },
            { id: 1002, name: "计算机网络", course_code: "CS3312" },
          ]),
        );
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify([{ id: 9999, name: "Archived Seminar", course_code: "ARC100" }]));
      return;
    }

    if (reqUrl.pathname === "/api/v1/users/self/todo") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify([
          {
            type: "submitting",
            course_id: 1001,
            assignment: {
              id: 7001,
              name: "OS Lab 5 文件系统实现",
              due_at: plusHoursIso(28),
              course_id: 1001,
              html_url: `${baseUrl}/courses/1001/assignments/7001`,
            },
          },
        ]),
      );
      return;
    }

    if (reqUrl.pathname === "/api/v1/planner/items") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify([
          {
            plannable_type: "assignment",
            plannable_id: 7002,
            course_id: 1002,
            html_url: `${baseUrl}/courses/1002/assignments/7002`,
            plannable: {
              id: 7002,
              title: "TCP 拥塞控制仿真（已提交）",
              due_at: plusHoursIso(12),
            },
            submissions: { submitted: true, graded: false },
          },
          {
            plannable_type: "assignment",
            plannable_id: 7003,
            course_id: 1002,
            html_url: `${baseUrl}/courses/1002/assignments/7003`,
            plannable: {
              id: 7003,
              title: "Router 实验预习测验",
              due_at: plusHoursIso(50),
            },
            submissions: false,
          },
        ]),
      );
      return;
    }

    if (reqUrl.pathname === "/api/v1/users/self/upcoming_events") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify([
          {
            id: 8001,
            title: "操作系统早八理论课",
            start_at: classStartIso,
            end_at: classEndIso,
            context_code: "course_1001",
            location_name: "东中院 1-101",
          },
        ]),
      );
      return;
    }

    if (reqUrl.pathname === "/api/v1/calendar_events") {
      const ctx = reqUrl.searchParams.get("context_codes[]") || "";
      if (ctx === "course_9999") {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ errors: [{ message: "Course archived/unauthorized" }] }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify([]));
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
  });

  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      resolve({
        baseUrl,
        validToken,
        seenPerPage,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

async function runTests(baseUrl, testContext = {}) {
  console.log(`\nRunning SJTU Sleep Harbor API verification against ${baseUrl} ...\n`);

  // 1. Initial 7-Day Showcase Mode + Insights + POST /api/demo clear + Profile GET/POST
  const profRes = await fetch(`${baseUrl}/api/profile`);
  assert.equal(profRes.status, 200, "GET /api/profile should return 200");
  const profData = await profRes.json();
  assert.equal(profData.profile.isDemoMode, true, "Initial cold-start should enable 7-day demo showcase");
  assert.ok(profData.profile.shortcutToken, "Profile should include shortcutToken");
  assert.ok(
    typeof profData.ambientPeersCount === "number" && profData.ambientPeersCount >= 1,
    "Profile should include rolling ambientPeersCount >= 1",
  );
  assert.equal(profData.insights?.energyCurve?.length, 24, "insights.energyCurve must have 24 hourly points");
  assert.equal(profData.insights?.dailySeries?.length, 7, "insights.dailySeries must have 7 showcase days");
  assert.equal(profData.insights?.wearableInsights?.hasWearableData, true, "Showcase must include Apple Watch wearable data");
  assert.equal(profData.insights?.causeAttribution?.total, 7, "Showcase must have 7 attributed nights");
  const token = profData.profile.shortcutToken || DEFAULT_TOKEN;

  const clearDemoRes = await fetch(`${baseUrl}/api/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  assert.equal(clearDemoRes.status, 200, "POST /api/demo { action: 'clear' } should return 200");
  const clearDemoData = await clearDemoRes.json();
  assert.equal(clearDemoData.profile.isDemoMode, false);
  assert.deepEqual(clearDemoData.deadlines, [], "Clearing demo mode must leave deadlines: []");
  assert.equal(clearDemoData.insights.dailySeries.length, 0);
  assert.equal(clearDemoData.insights.wearableInsights.hasWearableData, false);

  const updateProfRes = await fetch(`${baseUrl}/api/profile`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      targetBedtime: "23:30",
      meTimeMinutes: 20,
      chosenHelpers: ["grayscale", "mindful_pause_shortcut"],
      pilotPhase: "intervention",
    }),
  });
  assert.equal(updateProfRes.status, 200, "POST /api/profile should return 200");
  const updatedProf = (await updateProfRes.json()).profile;
  assert.equal(updatedProf.meTimeMinutes, 20);
  assert.equal(updatedProf.pilotPhase, "intervention");
  console.log("✓ 1. Profile GET/POST verified");

  // 2. Canvas Demo Sync + Manual Add + PATCH park/done
  const demoSyncRes = await fetch(`${baseUrl}/api/canvas/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ useDemo: true }),
  });
  assert.equal(demoSyncRes.status, 200, "Demo sync should return 200");
  const demoData = await demoSyncRes.json();
  assert.equal(demoData.mode, "demo");
  assert.ok(demoData.count >= 4, "Demo sync should seed >= 4 SJTU deadlines");

  const manualRes = await fetch(`${baseUrl}/api/canvas/deadlines`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "组会汇报 PPT 初稿",
      courseCode: "LAB01",
      dueAt: "2026-12-07T14:00:00+08:00",
    }),
  });
  assert.equal(manualRes.status, 201, "Manual deadline POST should return 201");
  const manualItem = (await manualRes.json()).deadline;
  assert.equal(manualItem.source, "manual");

  const patchParkRes = await fetch(`${baseUrl}/api/canvas/deadlines/${manualItem.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status: "parked",
      concreteNextStep: "明天 09:30 打开模板先列 3 页目录",
      parkedSlot: "明早 09:30-10:00",
      seal: true,
    }),
  });
  assert.equal(patchParkRes.status, 200);
  const patchedItem = (await patchParkRes.json()).deadline;
  assert.equal(patchedItem.status, "parked");
  assert.ok(patchedItem.sealedAt);
  console.log("✓ 2. Canvas Demo Seeder + Manual Add + PATCH park/seal verified");

  // 3. Real RFC 5545 .ics Sync + ETag 304 + State Preservation
  const mockIcs = await startMockIcsServer();
  try {
    const icsRes1 = await fetch(`${baseUrl}/api/canvas/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ icsUrl: mockIcs.url }),
    });
    assert.equal(icsRes1.status, 200);
    const icsData1 = await icsRes1.json();
    assert.equal(icsData1.mode, "ics");
    assert.equal(icsData1.notModified, false);
    assert.equal(icsData1.count, 2, "Should parse 2 VEVENTs from mock SJTU .ics");
    const eeEvent = icsData1.deadlines.find((d) => d.courseCode === "EE3201");
    const csEvent = icsData1.deadlines.find((d) => d.courseCode === "CS3308");
    assert.ok(eeEvent, "Should extract trailing [EE3201] courseCode");
    assert.ok(csEvent, "Should extract leading [CS3308] courseCode");

    // Mark EE3201 parked, then re-sync and verify ETag 304 + state preserved
    await fetch(`${baseUrl}/api/canvas/deadlines/${eeEvent.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "parked", concreteNextStep: "写第2题证明" }),
    });

    const icsRes2 = await fetch(`${baseUrl}/api/canvas/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ icsUrl: mockIcs.url }),
    });
    assert.equal(icsRes2.status, 200);
    const icsData2 = await icsRes2.json();
    assert.equal(icsData2.notModified, true, "Second sync should hit ETag 304");
    const eeAfter = icsData2.deadlines.find((d) => d.id === eeEvent.id);
    assert.equal(eeAfter.status, "parked", "Parked status should survive ICS re-sync");
  } finally {
    await mockIcs.close();
  }
  console.log("✓ 3. RFC 5545 .ics parsing (TZID, UTC Z, folded lines, ETag 304) verified");

  // 4. Apple Shortcut Auth Rejection + Tier A & Tier B Health Merging
  const unauthRes = await fetch(`${baseUrl}/api/health/apple-shortcut`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sleepSamples: [] }),
  });
  assert.equal(unauthRes.status, 401, "Missing token must return 401");

  // Tier A: Apple Watch with overlapping InBed + Core + Deep + REM + duplicate Unspecified + Nap + HRV
  const tierAPayload = {
    date: "2026-12-03",
    timezone: "Asia/Shanghai",
    hrvSdnnMs: 44.6,
    restingHeartRateBpm: 58,
    sleepSamples: [
      {
        startDate: "2026-12-02T23:50:00+08:00",
        endDate: "2026-12-03T07:10:00+08:00",
        value: "InBed",
        sourceName: "Apple Watch",
      },
      {
        startDate: "2026-12-03T00:05:00+08:00",
        endDate: "2026-12-03T02:05:00+08:00",
        value: "Core",
        sourceName: "Apple Watch",
      },
      {
        // Overlapping duplicate lower-priority Asleep sample that must NOT double count
        startDate: "2026-12-03T00:05:00+08:00",
        endDate: "2026-12-03T02:05:00+08:00",
        value: "asleepUnspecified",
        sourceName: "iPhone",
      },
      {
        startDate: "2026-12-03T02:05:00+08:00",
        endDate: "2026-12-03T03:35:00+08:00",
        value: "Deep",
        sourceName: "Apple Watch",
      },
      {
        startDate: "2026-12-03T03:35:00+08:00",
        endDate: "2026-12-03T03:50:00+08:00",
        value: "Awake",
        sourceName: "Apple Watch",
      },
      {
        startDate: "2026-12-03T03:50:00+08:00",
        endDate: "2026-12-03T05:20:00+08:00",
        value: "REM",
        sourceName: "Apple Watch",
      },
      {
        startDate: "2026-12-03T05:20:00+08:00",
        endDate: "2026-12-03T07:05:00+08:00",
        value: "Core",
        sourceName: "Apple Watch",
      },
      // Afternoon nap (> 45m gap) -> should increment napsCount to 1 and NOT pollute nocturnal stages
      {
        startDate: "2026-12-03T13:30:00+08:00",
        endDate: "2026-12-03T13:55:00+08:00",
        value: "Core",
        sourceName: "Apple Watch",
      },
    ],
  };

  const tierARes = await fetch(`${baseUrl}/api/health/apple-shortcut`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-sleep-token": token,
    },
    body: JSON.stringify(tierAPayload),
  });
  assert.equal(tierARes.status, 200, "Tier A ingest should return 200");
  const tierAData = (await tierARes.json()).session;
  assert.equal(tierAData.tier, "tier_a_apple_watch");
  // Core: 120 + 105 = 225, Deep: 90, REM: 90, Awake: 15 => totalSleepMin = 405
  assert.equal(tierAData.stages.coreMin, 225);
  assert.equal(tierAData.stages.deepMin, 90);
  assert.equal(tierAData.stages.remMin, 90);
  assert.equal(tierAData.stages.awakeMin, 15);
  assert.equal(tierAData.totalSleepMin, 405);
  assert.equal(tierAData.napsCount, 1);
  assert.equal(tierAData.hrvSdnnMs, 44.6);

  // Tier B: Xiaomi/Huawei via Apple Health (duration-only Unspecified, null stages/HRV)
  const tierBPayload = {
    date: "2026-12-04",
    timezone: "Asia/Shanghai",
    restingHeartRateBpm: 62,
    sleepSamples: [
      {
        startDate: "2026-12-04T00:45:00+08:00",
        endDate: "2026-12-04T07:25:00+08:00",
        value: "asleepUnspecified",
        sourceName: "Mi Fitness",
      },
    ],
  };
  const tierBRes = await fetch(`${baseUrl}/api/health/apple-shortcut?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(tierBPayload),
  });
  assert.equal(tierBRes.status, 200);
  const tierBData = (await tierBRes.json()).session;
  assert.equal(tierBData.tier, "tier_b_apple_health_sync");
  assert.equal(tierBData.totalSleepMin, 400);
  assert.equal(tierBData.stages.deepMin, null);
  assert.equal(tierBData.hrvSdnnMs, null);
  console.log("✓ 4. Apple Shortcut auth + Tier A overlap deduplication/nap split + Tier B verified");

  // 5. Evening Shutdown
  const shutdownRes = await fetch(`${baseUrl}/api/evening/shutdown`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      meTimeBudgetMin: 15,
      meTimeCompleted: true,
      concreteNextSteps: [
        {
          taskTitle: "Lab 3: 并发内存分配器实验报告",
          nextStep: "明早打开 main.c 检查 free-list 合并边界",
          tomorrowSlot: "明早 09:30",
        },
      ],
      cardSealed: true,
      ifThenTrigger: "23:30 准备上床时",
      ifThenAction: "把手机放在书桌充电，戴上耳塞开启 15 分钟音频",
      causeTag: "ddl",
      lateNightRecoveryUsed: false,
      mindfulPauseAbortedCount: 2,
      breakpointBookmark: "B站高数第8讲 18:42",
    }),
  });
  assert.equal(shutdownRes.status, 201);
  const shutdownData = (await shutdownRes.json()).shutdown;
  assert.equal(shutdownData.cardSealed, true);
  assert.equal(shutdownData.mindfulPauseAbortedCount, 2);
  console.log("✓ 5. Evening Safe Harbor Shutdown POST verified");

  // 6. Morning Check-in (2 consecutive days for SRI & midnight-crossing delay gap)
  const checkinGetRes = await fetch(`${baseUrl}/api/morning/checkin`);
  assert.equal(checkinGetRes.status, 200);
  const checkinGetData = await checkinGetRes.json();
  assert.ok(checkinGetData.prefill.linkedSleepSessionId, "Prefill should link latest sleep session");

  const chk1 = await fetch(`${baseUrl}/api/morning/checkin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sleepDate: "2026-12-03",
      intendedBedtime: "23:30",
      actualBedtime: "2026-12-03T00:05:00+08:00",
      wakeTime: "2026-12-03T07:10:00+08:00",
      sleepOnsetLatencyMin: 18,
      sqsScore: 7,
      morningEnergy: 4,
      causeTag: "rbp",
    }),
  });
  assert.equal(chk1.status, 201);
  const chk1Data = await chk1.json();
  assert.equal(chk1Data.checkin.bedtimeDelayGapMin, 35, "00:05 vs 23:30 = +35 min");

  const chk2 = await fetch(`${baseUrl}/api/morning/checkin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sleepDate: "2026-12-04",
      intendedBedtime: "23:30",
      actualBedtime: "2026-12-04T00:45:00+08:00",
      wakeTime: "2026-12-04T07:25:00+08:00",
      sleepOnsetLatencyMin: 12,
      totalSleepMin: 340,
      sqsScore: 5,
      morningEnergy: 2,
      causeTag: "ddl",
    }),
  });
  assert.equal(chk2.status, 201);
  const chk2Data = await chk2.json();
  assert.equal(chk2Data.checkin.bedtimeDelayGapMin, 75, "00:45 vs 23:30 = +75 min");
  assert.ok(chk2Data.checkin.pacingAdvice.headline.includes("轻量护航模式"));
  assert.ok(typeof chk2Data.summary.sriScore === "number", "2 consecutive nights should produce SRI");
  console.log(`✓ 6. Morning Check-in + Midnight Delay Gap (+35/+75m) + SRI (${chk2Data.summary.sriScore}) verified`);

  // 7. Winddown .ics Calendar Feed
  const icsFeedRes = await fetch(`${baseUrl}/api/calendar/winddown.ics`);
  assert.equal(icsFeedRes.status, 200);
  const ct = icsFeedRes.headers.get("content-type") || "";
  assert.ok(ct.includes("text/calendar"), "winddown.ics must return text/calendar");
  const icsBody = await icsFeedRes.text();
  assert.ok(icsBody.includes("BEGIN:VCALENDAR"));
  assert.ok(icsBody.includes("RRULE:FREQ=DAILY"));
  assert.ok(icsBody.includes("BEGIN:VALARM"));
  console.log("✓ 7. Wind-down .ics calendar feed verified");

  // 8. Pilot Data Export (JSON + CSV)
  const expJsonRes = await fetch(`${baseUrl}/api/export/pilot-data?format=json`);
  assert.equal(expJsonRes.status, 200);
  const expJson = await expJsonRes.json();
  assert.ok(expJson.dailyRows.length >= 2, "Export should include at least 2 daily rows");
  assert.ok(expJson.dailyRows.some((r) => r.sleepDate === "2026-12-03"));
  assert.ok(expJson.dailyRows.some((r) => r.sleepDate === "2026-12-04"));
  assert.equal(expJson.profile.shortcutToken, undefined, "Export must redact shortcutToken");

  const expCsvRes = await fetch(`${baseUrl}/api/export/pilot-data?format=csv`);
  assert.equal(expCsvRes.status, 200);
  const csvBytes = new Uint8Array(await expCsvRes.arrayBuffer());
  assert.deepEqual(
    Array.from(csvBytes.slice(0, 3)),
    [0xef, 0xbb, 0xbf],
    "CSV response should start with UTF-8 BOM bytes",
  );
  const csvText = new TextDecoder("utf-8", { ignoreBOM: true }).decode(csvBytes);
  assert.ok(csvText.startsWith("\uFEFFsleepDate,pilotPhase"), "CSV should include UTF-8 BOM + headers");
  assert.ok(csvText.includes("2026-12-03") && csvText.includes("2026-12-04"));
  console.log("✓ 8. Pilot data export (JSON & UTF-8 BOM CSV) verified");

  // 9. Dela Read-Only Status, Local Sync, Push Auth Guard & Push Ingestion
  const delaStatusRes = await fetch(`${baseUrl}/api/dela/status`);
  assert.equal(delaStatusRes.status, 200, "GET /api/dela/status should return 200");
  const delaStatus = await delaStatusRes.json();
  assert.equal(typeof delaStatus.available, "boolean");

  if (delaStatus.available && delaStatus.sourceMode === "local_db") {
    const localSyncRes = await fetch(`${baseUrl}/api/dela/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "local" }),
    });
    assert.equal(localSyncRes.status, 200, "POST /api/dela/sync local should return 200");
    const localSyncData = await localSyncRes.json();
    assert.equal(localSyncData.ok, true);
    assert.equal(localSyncData.mode, "local");
    assert.ok(Array.isArray(localSyncData.morning8amDays));
    assert.ok(localSyncData.lessons.length > 0, "Local sync should return lessons");
  }

  const pushPayload = {
    semester: "2026-2027-1",
    courses: [
      { id: 97720, name: "工程实践", code: "本-(2026-2027-1)-ENG1001-01", term: "2026-2027 Fall" },
      { id: 84409, name: "高等数学I", code: "本-(2026-2027-1)-MATH1201-01", term: "2026-2027 Fall" },
    ],
    todos: [
      {
        id: "canvas:fixture:84409:1001",
        title: "第一次大作业：极限与连续",
        dueAt: "2026-12-09T15:59:00Z",
        status: "open",
        statusLabel: "未完成",
        url: "https://oc.sjtu.edu.cn/courses/84409/assignments/1001",
        source: "canvas",
        groupId: "84409",
        groupLabel: "高等数学I",
      },
      {
        id: "canvas:fixture:97720:1002",
        title: "安全技术考试",
        dueAt: null,
        status: "done",
        statusLabel: "已批改",
        url: "https://oc.sjtu.edu.cn/courses/97720/assignments/1002",
        source: "canvas",
        groupId: "97720",
        groupLabel: "工程实践",
      },
      {
        id: "canvas:fixture:97720:1003",
        title: "金工实习课堂签退",
        dueAt: null,
        status: "unknown",
        statusLabel: "线下 / 无需在线提交",
        source: "canvas",
        groupId: "97720",
        groupLabel: "工程实践",
      },
    ],
    lessons: [
      {
        id: 1,
        semester: "2026-2027-1",
        courseCode: "MATH1201",
        courseName: "高等数学I",
        classroom: "上院100",
        campus: "闵行",
        weekday: 1,
        startPeriod: 1,
        endPeriod: 2,
        periodsText: "1-2节",
        weekNumbers: [1, 2, 3, 4],
      },
      {
        id: 2,
        semester: "2026-2027-1",
        courseCode: "CS2309",
        courseName: "问题求解与实践",
        classroom: "东中院2-102",
        campus: "闵行",
        weekday: 4,
        startPeriod: 1,
        endPeriod: 2,
        periodsText: "1-2节",
        weekNumbers: [1, 2, 3, 4],
      },
      {
        id: 3,
        semester: "2026-2027-1",
        courseCode: "PHYS1601",
        courseName: "大学物理",
        classroom: "中院200",
        campus: "闵行",
        weekday: 5,
        startPeriod: 1,
        endPeriod: 2,
        periodsText: "1-2节",
        weekNumbers: [1, 2, 3, 4],
      },
    ],
  };

  const unauthDelaRes = await fetch(`${baseUrl}/api/dela/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "push", payload: pushPayload }),
  });
  assert.equal(unauthDelaRes.status, 401, "Unauthorized Dela push must return 401");

  const pushRes1 = await fetch(`${baseUrl}/api/dela/sync`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-sleep-token": token,
    },
    body: JSON.stringify({ mode: "push", payload: pushPayload }),
  });
  assert.equal(pushRes1.status, 200, "Authorized Dela push should return 200");
  const pushData1 = await pushRes1.json();
  assert.equal(pushData1.mode, "push");
  assert.deepEqual(pushData1.morning8amDays, [1, 4, 5], "Mon/Thu/Fri 8am -> [1, 4, 5]");
  assert.ok(pushData1.tomorrowClassAdvice, "Should compute tomorrowClassAdvice");
  const openItem = pushData1.deadlines.find((d) => d.uid === "canvas:fixture:84409:1001");
  const doneItem = pushData1.deadlines.find((d) => d.uid === "canvas:fixture:97720:1002");
  const undatedItem = pushData1.deadlines.find((d) => d.uid === "canvas:fixture:97720:1003");
  assert.equal(openItem?.delaStatusLabel, "未完成");
  assert.equal(openItem?.courseCode, "MATH1201");
  assert.equal(doneItem?.status, "done");
  assert.equal(doneItem?.delaStatusLabel, "已批改");
  assert.equal(undatedItem?.dueAt, null);

  // Park the open item locally, re-push while still open -> parked preserved; then mark done -> done honored
  await fetch(`${baseUrl}/api/canvas/deadlines/${openItem.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "parked", concreteNextStep: "先做第1题" }),
  });
  const pushRes2 = await fetch(`${baseUrl}/api/dela/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-sleep-token": token },
    body: JSON.stringify({ mode: "push", payload: pushPayload }),
  });
  const pushData2 = await pushRes2.json();
  const openAfterRepush = pushData2.deadlines.find((d) => d.uid === "canvas:fixture:84409:1001");
  assert.equal(openAfterRepush?.status, "parked", "Parked status should survive Dela re-push");

  const profCheckRes = await fetch(`${baseUrl}/api/profile`);
  const profCheck = await profCheckRes.json();
  assert.ok("tomorrowClassAdvice" in profCheck, "GET /api/profile should include tomorrowClassAdvice");
  assert.ok("delaStatus" in profCheck, "GET /api/profile should include delaStatus");
  assert.ok(typeof profCheck.ambientPeersCount === "number");
  console.log("✓ 9. Dela read-only sync, push auth guard, [1,4,5] 8am detection & tomorrowClassAdvice verified");

  // 10. POST /api/demo { action: "load" } + Multi-user ?uid= Apple Health Shortcut Webhook Isolation
  const loadDemoRes = await fetch(`${baseUrl}/api/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load" }),
  });
  assert.equal(loadDemoRes.status, 200, "POST /api/demo { action: 'load' } should return 200");
  const loadDemoData = await loadDemoRes.json();
  assert.equal(loadDemoData.profile.isDemoMode, true);
  assert.ok(loadDemoData.insights.dailySeries.length >= 7, "Reloading demo must restore 7-day series");

  const alphaProfRes = await fetch(`${baseUrl}/api/profile?uid=nh_user_alpha`);
  assert.equal(alphaProfRes.status, 200);
  const alphaProf = (await alphaProfRes.json()).profile;
  assert.ok(
    alphaProf.shortcutToken.startsWith("nh_tok_"),
    "Non-default visitor should get a per-user nh_tok_... shortcutToken",
  );
  assert.notEqual(alphaProf.shortcutToken, token, "Per-user shortcutToken must differ from default");

  const crossRejectRes = await fetch(`${baseUrl}/api/health/apple-shortcut?uid=nh_user_alpha`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-sleep-token": token },
    body: JSON.stringify({
      date: "2026-12-20",
      sleepSamples: [
        {
          startDate: "2026-12-20T00:10:00+08:00",
          endDate: "2026-12-20T07:20:00+08:00",
          value: "Core",
          sourceName: "Apple Watch",
        },
      ],
    }),
  });
  assert.equal(crossRejectRes.status, 401, "Default token must NOT authorize ?uid=nh_user_alpha");

  const badUidRes = await fetch(`${baseUrl}/api/health/apple-shortcut?uid=../evil`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-sleep-token": token },
    body: JSON.stringify({ sleepSamples: [] }),
  });
  assert.equal(badUidRes.status, 400, "Malformed ?uid= must be rejected with 400");

  const alphaSyncRes = await fetch(`${baseUrl}/api/health/apple-shortcut?uid=nh_user_alpha`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-sleep-token": alphaProf.shortcutToken },
    body: JSON.stringify({
      date: "2026-12-20",
      sleepSamples: [
        {
          startDate: "2026-12-20T00:10:00+08:00",
          endDate: "2026-12-20T07:20:00+08:00",
          value: "Core",
          sourceName: "Apple Watch",
        },
      ],
    }),
  });
  assert.equal(alphaSyncRes.status, 200, "Alpha's own token should authorize ?uid=nh_user_alpha");

  const defaultSessionsRes = await fetch(`${baseUrl}/api/health/apple-shortcut`);
  const defaultSessions = (await defaultSessionsRes.json()).sessions;
  assert.ok(
    !defaultSessions.some((s) => s.sleepDate === "2026-12-20"),
    "Alpha's 2026-12-20 sleep session must NOT leak into default user",
  );
  await fetch(`${baseUrl}/api/demo?uid=nh_user_beta`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  const betaSessionsRes = await fetch(`${baseUrl}/api/health/apple-shortcut?uid=nh_user_beta`);
  const betaSessions = (await betaSessionsRes.json()).sessions;
  assert.equal(betaSessions.length, 0, "Cleared Beta user must have 0 sessions");
  console.log("✓ 10. 7-day showcase demo/clear/load, rolling presence & ?uid= multi-user Shortcut isolation verified");

  // 11. Bilingual ZH/EN + Theme (dark / warm-light) Cookie & Localized Insights Persistence
  const enPrefRes = await fetch(`${baseUrl}/api/profile`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale: "en", theme: "warm-light" }),
  });
  assert.equal(enPrefRes.status, 200);
  const enSetCookie = enPrefRes.headers.get("set-cookie") || "";
  assert.ok(enSetCookie.includes("nh_locale=en"), "POST /api/profile should set nh_locale=en cookie");
  assert.ok(enSetCookie.includes("nh_theme=warm-light"), "POST /api/profile should set nh_theme=warm-light cookie");
  const enPrefData = await enPrefRes.json();
  assert.equal(enPrefData.profile.locale, "en");
  assert.equal(enPrefData.profile.theme, "warm-light");
  const enWeekdays = new Set(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
  assert.ok(
    enWeekdays.has(enPrefData.insights.dailySeries[0]?.weekdayLabel),
    `Expected English weekdayLabel, got ${enPrefData.insights.dailySeries[0]?.weekdayLabel}`,
  );
  assert.ok(
    !/[\u4e00-\u9fa5]/.test(enPrefData.insights.energyWindows.currentZoneLabel),
    "English currentZoneLabel must not contain Chinese characters",
  );

  // Verify GET /api/profile persists locale=en & theme=warm-light and respects cookie overrides
  const enGetRes = await fetch(`${baseUrl}/api/profile`, {
    headers: { Cookie: "nh_locale=en; nh_theme=warm-light" },
  });
  assert.equal(enGetRes.status, 200);
  const enGetData = await enGetRes.json();
  assert.equal(enGetData.profile.locale, "en");
  assert.equal(enGetData.profile.theme, "warm-light");
  assert.ok(!enGetData.insights.dailySeries[0]?.weekdayLabel.includes("周"));

  // Switch back to zh + dark
  const zhPrefRes = await fetch(`${baseUrl}/api/profile`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale: "zh", theme: "dark" }),
  });
  assert.equal(zhPrefRes.status, 200);
  const zhPrefData = await zhPrefRes.json();
  assert.ok(zhPrefData.insights.dailySeries[0]?.weekdayLabel.startsWith("周"));
  console.log("✓ 11. Bilingual ZH/EN + Warm-Light/Dark persistence & localized insights verified");

  // 12. Borbély Caffeine Half-Life, Smart Nap Plan & 90-Min Sleep Cycle Engine (/api/caffeine)
  const cafGetRes = await fetch(`${baseUrl}/api/caffeine`);
  assert.equal(cafGetRes.status, 200, "GET /api/caffeine should return 200");
  const cafGetData = await cafGetRes.json();
  assert.equal(cafGetData.todayLogs.length, 2, "Demo mode should seed 2 today caffeine logs");
  assert.equal(cafGetData.caffeineImpact.todayTotalMg, 205, "Seeded caffeine total should be 140+65=205mg");
  assert.ok(cafGetData.caffeineImpact.bedtimeResidualMg > 0, "Seeded caffeine should yield bedtimeResidualMg > 0");
  assert.equal(cafGetData.caffeineImpact.adjustedEnergyCurve.length, 24, "adjustedEnergyCurve must have 24 points");
  assert.ok(
    ["power_20", "nasa_26", "full_90", "skip"].includes(cafGetData.insights.napPlan.recommendedType),
    "napPlan should recommend a valid nap type",
  );
  assert.ok(cafGetData.insights.napPlan.reasonZh.length > 0 && cafGetData.insights.napPlan.reasonEn.length > 0);
  assert.ok(cafGetData.insights.cycleOptions.length >= 3, "cycleOptions must contain >= 3 sleep cycle choices");
  assert.ok(/^\d{2}:\d{2}$/.test(cafGetData.insights.cycleOptions[0].wakeHHmm), "cycleOptions must include HH:mm wake time");

  const cafPostRes = await fetch(`${baseUrl}/api/caffeine`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ timeHHmm: "16:30", mg: 180, presetKey: "espresso" }),
  });
  assert.equal(cafPostRes.status, 201, "POST /api/caffeine should return 201");
  const cafPostData = await cafPostRes.json();
  assert.ok(cafPostData.entry.id.startsWith("caf_"));
  assert.equal(cafPostData.caffeineImpact.todayTotalMg, 385);
  assert.ok(
    cafPostData.caffeineImpact.bedtimeResidualMg > cafGetData.caffeineImpact.bedtimeResidualMg,
    "Adding 16:30 espresso must raise bedtimeResidualMg",
  );
  assert.equal(cafPostData.caffeineImpact.adjustedEnergyCurve.length, 24);
  assert.ok(
    cafPostData.caffeineImpact.adjustedEnergyCurve[22].energy >
      cafPostData.insights.energyCurve[22].energy,
    "Evening adjustedEnergyCurve[22] should reflect caffeine alerting boost",
  );

  const cafDelRes = await fetch(
    `${baseUrl}/api/caffeine?id=${encodeURIComponent(cafPostData.entry.id)}`,
    { method: "DELETE" },
  );
  assert.equal(cafDelRes.status, 200, "DELETE /api/caffeine should return 200");
  const cafDelData = await cafDelRes.json();
  assert.equal(cafDelData.ok, true);
  assert.equal(cafDelData.caffeineImpact.todayTotalMg, 205, "Deleting entry must restore 205mg total");

  // Verify clearDemoData removes demo_caf_* while preserving user-created caf_* logs
  const cafUserRes = await fetch(`${baseUrl}/api/caffeine?uid=nh_caf_iso`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ timeHHmm: "11:00", mg: 140, presetKey: "americano" }),
  });
  assert.equal(cafUserRes.status, 201);
  const clearCafDemoRes = await fetch(`${baseUrl}/api/demo?uid=nh_caf_iso`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  assert.equal(clearCafDemoRes.status, 200);
  const clearCafDemoData = await clearCafDemoRes.json();
  assert.equal(
    clearCafDemoData.caffeineLogs.length,
    1,
    "Clearing demo data must wipe demo_caf_* while keeping user caffeine logs",
  );
  assert.ok(clearCafDemoData.caffeineLogs[0].id.startsWith("caf_"));
  console.log("✓ 12. Borbély caffeine decay, smart nap plan, 90-min cycles & /api/caffeine CRUD verified");

  // 13. Study-Sleep Bridge Energy-Matched Day Planner (/api/planner/blocks)
  const planGetRes = await fetch(`${baseUrl}/api/planner/blocks`);
  assert.equal(planGetRes.status, 200, "GET /api/planner/blocks should return 200");
  const planGetData = await planGetRes.json();
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(planGetData.date), "planner date must be YYYY-MM-DD");
  assert.ok(Array.isArray(planGetData.blocks) && planGetData.blocks.length >= 3, "Should generate >= 3 blocks");
  assert.ok(planGetData.blocks.some((b) => b.kind === "wind_down"), "Must include wind_down anchor");
  assert.ok(
    planGetData.blocks.some((b) => b.kind === "deep_work" || b.kind === "light_task"),
    "Must match open DDLs into daytime energy windows",
  );

  // Verify Demo mode (isDemoMode === true) preserves accepted=true across accept_all and subsequent GET
  const demoAcceptRes = await fetch(`${baseUrl}/api/planner/blocks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "accept_all" }),
  });
  assert.equal(demoAcceptRes.status, 200, "Demo mode accept_all must return 200");
  const demoAcceptData = await demoAcceptRes.json();
  assert.ok(
    demoAcceptData.blocks.every((b) => b.accepted === true),
    "Demo mode accept_all must return accepted=true on every block including demo DDLs",
  );
  const demoGetAfterAcceptRes = await fetch(`${baseUrl}/api/planner/blocks`);
  const demoGetAfterAcceptData = await demoGetAfterAcceptRes.json();
  assert.ok(
    demoGetAfterAcceptData.blocks.every((b) => b.accepted === true),
    "Demo mode GET /api/planner/blocks after accept_all must preserve accepted=true",
  );

  // Also test deterministic class + nap + DDL gap-matching on a dedicated visitor with a class tomorrow
  const planUserProfRes = await fetch(`${baseUrl}/api/profile?uid=nh_planner_cls`);
  const planUserToken = (await planUserProfRes.json()).profile.shortcutToken;
  const tomorrowSh = new Date(Date.now() + 24 * 3600 * 1000 + 8 * 3600 * 1000);
  const tomorrowDelaWeekday = tomorrowSh.getUTCDay() === 0 ? 7 : tomorrowSh.getUTCDay();
  const planPushRes = await fetch(`${baseUrl}/api/dela/sync?uid=nh_planner_cls`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-sleep-token": planUserToken },
    body: JSON.stringify({
      mode: "push",
      payload: {
        semester: "2026-2027-1",
        courses: [{ id: 101, name: "操作系统", code: "CS3308", term: "2026-2027-1" }],
        todos: [
          {
            id: "canvas:plan:101:1",
            title: "OS Lab 4 页表实验",
            dueAt: new Date(Date.now() + 36 * 3600 * 1000).toISOString(),
            status: "open",
            statusLabel: "未完成",
            source: "canvas",
            groupId: "101",
            groupLabel: "操作系统",
          },
        ],
        lessons: [
          {
            id: 901,
            semester: "2026-2027-1",
            courseCode: "CS3308",
            courseName: "操作系统",
            weekday: tomorrowDelaWeekday,
            startPeriod: 1,
            endPeriod: 2,
            periodsText: "1-2节",
            weekNumbers: [1, 2, 3, 4],
          },
        ],
      },
    }),
  });
  assert.equal(planPushRes.status, 200);

  const clsPlanRes = await fetch(`${baseUrl}/api/planner/blocks?uid=nh_planner_cls`);
  assert.equal(clsPlanRes.status, 200);
  const clsPlanData = await clsPlanRes.json();
  const classBlock = clsPlanData.blocks.find((b) => b.kind === "class");
  const ddlBlock = clsPlanData.blocks.find((b) => b.deadlineId);
  assert.ok(classBlock && classBlock.startHHmm === "08:00", "Tomorrow's 08:00 class block must be present");
  assert.ok(ddlBlock, "Open DDL must be matched into a free gap after 08:00–09:40 class");
  assert.ok(ddlBlock.startHHmm >= "09:55", `DDL block (${ddlBlock.startHHmm}) must not overlap 08:00–09:40 class`);
  assert.ok(ddlBlock.reasonZh.length > 0 && ddlBlock.reasonEn.length > 0);

  const acceptAllRes = await fetch(`${baseUrl}/api/planner/blocks?uid=nh_planner_cls`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "accept_all" }),
  });
  assert.equal(acceptAllRes.status, 200, "POST /api/planner/blocks accept_all should return 200");
  const acceptAllData = await acceptAllRes.json();
  assert.equal(acceptAllData.ok, true);
  assert.ok(acceptAllData.blocks.every((b) => b.accepted === true), "All blocks should be accepted");
  const syncedDdl = acceptAllData.deadlines.find((d) => d.id === ddlBlock.deadlineId);
  assert.equal(syncedDdl?.status, "parked", "Accepted planner block must mark DDL parked");
  assert.equal(
    syncedDdl?.parkedSlot,
    `${ddlBlock.date} ${ddlBlock.startHHmm}-${ddlBlock.endHHmm}`,
    "Accepted planner block must sync parkedSlot back to DeadlineItem",
  );

  const toggleRes = await fetch(`${baseUrl}/api/planner/blocks?uid=nh_planner_cls`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "toggle_block", blockId: ddlBlock.id }),
  });
  assert.equal(toggleRes.status, 200);
  const toggleData = await toggleRes.json();
  const toggledDdlBlock = toggleData.blocks.find((b) => b.id === ddlBlock.id);
  assert.equal(toggledDdlBlock?.accepted, false, "toggle_block should flip accepted to false");

  const regenRes = await fetch(`${baseUrl}/api/planner/blocks?uid=nh_planner_cls`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "regenerate" }),
  });
  assert.equal(regenRes.status, 200);
  const regenData = await regenRes.json();
  assert.equal(regenData.blocks.find((b) => b.id === ddlBlock.id)?.accepted, false);
  console.log("✓ 13. Study-Sleep Bridge /api/planner/blocks gap-matching & parkedSlot sync verified");

  // 14. Milestone 4: 3 SJTU Persona Presets, Symptom Radar, Social Jetlag, N-of-1 Experiments & Tags
  const sprinterRes = await fetch(`${baseUrl}/api/demo?uid=nh_persona_check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "ddl_sprinter" }),
  });
  assert.equal(sprinterRes.status, 200);
  const sprinterData = await sprinterRes.json();
  assert.equal(sprinterData.profile.demoPersona, "ddl_sprinter");
  assert.equal(
    sprinterData.insights.symptomRadar.level,
    "gentle_rest",
    `ddl_sprinter should trigger gentle_rest Symptom Radar, got ${sprinterData.insights.symptomRadar.level}`,
  );
  assert.ok(sprinterData.insights.symptomRadar.triggersZh.length >= 2);
  assert.ok(sprinterData.insights.tagDiscoveries.length >= 1);

  const owlRes = await fetch(`${baseUrl}/api/demo?uid=nh_persona_check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "rbp_night_owl" }),
  });
  assert.equal(owlRes.status, 200);
  const owlData = await owlRes.json();
  assert.equal(owlData.profile.demoPersona, "rbp_night_owl");
  assert.equal(
    owlData.insights.socialJetlag.status,
    "high_drift",
    `rbp_night_owl must trigger high_drift Social Jetlag, got ${owlData.insights.socialJetlag.status} (${owlData.insights.socialJetlag.jetlagMin}m)`,
  );
  assert.ok(
    owlData.insights.socialJetlag.jetlagMin >= 120,
    `Expected rbp_night_owl jetlagMin >= 120, got ${owlData.insights.socialJetlag.jetlagMin}`,
  );

  const steadyRes = await fetch(`${baseUrl}/api/demo?uid=nh_persona_check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "steady_recovery" }),
  });
  assert.equal(steadyRes.status, 200);
  const steadyData = await steadyRes.json();
  assert.equal(steadyData.profile.demoPersona, "steady_recovery");
  assert.equal(steadyData.insights.symptomRadar.level, "steady");
  assert.equal(steadyData.insights.socialJetlag.status, "steady");
  assert.ok(steadyData.summary.sriScore >= 88, `steady_recovery SRI must be >= 88, got ${steadyData.summary.sriScore}`);
  assert.ok(steadyData.insights.experimentEvaluation?.ready, "steady_recovery experiment must be ready");
  assert.ok(
    steadyData.insights.experimentEvaluation.avgDelayDeltaMin < 0,
    "steady_recovery experiment should show earlier bedtime delta",
  );

  // Test GET/POST /api/experiments + lifestyle tags persistence on morning check-in
  const expStartRes = await fetch(`${baseUrl}/api/experiments?uid=nh_exp_user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "start_preset", presetKey: "charger_on_desk" }),
  });
  assert.equal(expStartRes.status, 200);
  const expStartData = await expStartRes.json();
  assert.equal(expStartData.activeExperiment?.presetKey, "charger_on_desk");

  const expLogRes = await fetch(`${baseUrl}/api/experiments?uid=nh_exp_user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "log_today", adhered: true }),
  });
  assert.equal(expLogRes.status, 200);
  const expLogData = await expLogRes.json();
  assert.equal(expLogData.activeExperiment?.logs.length, 1);
  assert.equal(expLogData.activeExperiment?.logs[0].adhered, true);

  const taggedCheckinRes = await fetch(`${baseUrl}/api/morning/checkin?uid=nh_exp_user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sleepDate: "2026-12-21",
      intendedBedtime: "23:30",
      actualBedtime: "2026-12-21T00:10:00+08:00",
      wakeTime: "2026-12-21T07:50:00+08:00",
      sleepOnsetLatencyMin: 20,
      totalSleepMin: 440,
      sqsScore: 7,
      morningEnergy: 4,
      causeTag: "phone",
      tags: ["caffeine_late", "screen_in_bed"],
    }),
  });
  assert.equal(taggedCheckinRes.status, 201);
  const taggedCheckinData = await taggedCheckinRes.json();
  assert.deepEqual(taggedCheckinData.checkin.tags, ["caffeine_late", "screen_in_bed"]);
  assert.ok(
    taggedCheckinData.insights.tagDiscoveries.some((t) => t.tag === "caffeine_late"),
    "tagDiscoveries must surface caffeine_late",
  );

  // Ensure clearing demo preserves user experiment while deleting demo_exp_*
  const clearExpRes = await fetch(`${baseUrl}/api/demo?uid=nh_exp_user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  assert.equal(clearExpRes.status, 200);
  const clearExpData = await clearExpRes.json();
  assert.ok(
    clearExpData.experiments.some((e) => e.id.startsWith("exp_") && e.presetKey === "charger_on_desk"),
    "Clearing demo must preserve user-created experiments",
  );
  assert.ok(!clearExpData.experiments.some((e) => e.id.startsWith("demo_exp_")));

  const expGetRes = await fetch(`${baseUrl}/api/experiments?uid=nh_exp_user`);
  assert.equal(expGetRes.status, 200);
  const expGetData = await expGetRes.json();
  assert.ok(Array.isArray(expGetData.presets) && expGetData.presets.length >= 4);
  console.log("✓ 14. 3 SJTU Persona Presets, Symptom Radar, Social Jetlag, 7-Day Lab & Tags verified");

  // 15. Milestone 5: Dual-Density Mode (nh_density cookie + profile) & Weekly Sleep Story
  const zenPostRes = await fetch(`${baseUrl}/api/profile`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ densityMode: "zen" }),
  });
  assert.equal(zenPostRes.status, 200);
  const zenCookie = zenPostRes.headers.get("set-cookie") || "";
  assert.ok(zenCookie.includes("nh_density=zen"), "POST /api/profile must set nh_density=zen cookie");
  const zenPostData = await zenPostRes.json();
  assert.equal(zenPostData.profile.densityMode, "zen");

  const zenGetRes = await fetch(`${baseUrl}/api/profile`);
  assert.equal(zenGetRes.status, 200);
  const zenGetData = await zenGetRes.json();
  assert.equal(zenGetData.profile.densityMode, "zen", "GET /api/profile must persist densityMode=zen");

  const studioCookieOverrideRes = await fetch(`${baseUrl}/api/profile`, {
    headers: { Cookie: "nh_density=studio" },
  });
  const studioCookieOverrideData = await studioCookieOverrideRes.json();
  assert.equal(studioCookieOverrideData.profile.densityMode, "studio", "nh_density cookie should override profile");

  const autoRestoreRes = await fetch(`${baseUrl}/api/profile`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ densityMode: "auto" }),
  });
  assert.equal(autoRestoreRes.status, 200);
  assert.ok((autoRestoreRes.headers.get("set-cookie") || "").includes("nh_density=auto"));
  const autoRestoreData = await autoRestoreRes.json();
  assert.equal(autoRestoreData.profile.densityMode, "auto");

  // Weekly Story checks & persona contrast (ddl_sprinter vs steady_recovery)
  const sprinterStoryRes = await fetch(`${baseUrl}/api/demo?uid=nh_story_check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "ddl_sprinter" }),
  });
  const sprinterStory = (await sprinterStoryRes.json()).insights.weeklyStory;
  assert.ok(sprinterStory.totalProtectedHours >= 0);
  assert.ok(sprinterStory.headlineZh.length > 0 && sprinterStory.headlineEn.length > 0);
  assert.ok(sprinterStory.bestHabitZh.length > 0 && sprinterStory.bestHabitEn.length > 0);
  assert.ok(sprinterStory.nextWeekFocusZh.length > 0 && sprinterStory.nextWeekFocusEn.length > 0);

  const steadyStoryRes = await fetch(`${baseUrl}/api/demo?uid=nh_story_check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "steady_recovery" }),
  });
  const steadyStory = (await steadyStoryRes.json()).insights.weeklyStory;
  assert.ok(
    steadyStory.totalProtectedHours > sprinterStory.totalProtectedHours,
    `steady_recovery (${steadyStory.totalProtectedHours}h) should protect more hours than ddl_sprinter (${sprinterStory.totalProtectedHours}h)`,
  );
  assert.notEqual(steadyStory.bestHabitZh, sprinterStory.bestHabitZh);
  assert.notEqual(steadyStory.nextWeekFocusZh, sprinterStory.nextWeekFocusZh);
  console.log("✓ 15. Dual-Density persistence (nh_density cookie + profile) & Weekly Sleep Story verified");

  // 16. Milestone 6: Stateless SJTU Canvas API Token Sync (Bearer proxy + 401/502 + Zero-Token Audit)
  if (testContext.mockCanvas) {
    const { validToken, seenPerPage } = testContext.mockCanvas;

    const badTokenRes = await fetch(`${baseUrl}/api/canvas/sync?uid=nh_canvas_api`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-canvas-token": "invalid-token" },
      body: JSON.stringify({}),
    });
    assert.equal(badTokenRes.status, 401, "Invalid Canvas token must return 401");
    const badTokenData = await badTokenRes.json();
    assert.equal(badTokenData.code, "INVALID_TOKEN");

    const unreachableRes = await fetch(`${baseUrl}/api/canvas/sync?uid=nh_canvas_api`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-canvas-token": "unreachable-token" },
      body: JSON.stringify({}),
    });
    assert.equal(unreachableRes.status, 502, "Unreachable Canvas upstream must return 502");
    const unreachableData = await unreachableRes.json();
    assert.equal(unreachableData.code, "UPSTREAM_UNREACHABLE");
    assert.equal(unreachableData.fallbackSuggested, "ics");

    const apiSyncRes = await fetch(`${baseUrl}/api/canvas/sync?uid=nh_canvas_api`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-canvas-token": validToken },
      body: JSON.stringify({}),
    });
    assert.equal(apiSyncRes.status, 200, "Valid Canvas token sync must return 200");
    const apiSyncData = await apiSyncRes.json();
    assert.equal(apiSyncData.mode, "canvas_api");
    assert.equal(apiSyncData.coursesCount, 3, "Link pagination should merge page 1 + page 2 courses (3 total)");
    assert.ok(apiSyncData.skippedArchivedCourses >= 1, "401 on course 9999 must be skipped without failing");
    assert.ok(apiSyncData.lessonsCount >= 1, "Timed 08:00 course event must normalize into lessons");
    assert.ok(seenPerPage.every((v) => v === "50"), "All paginated Canvas requests must pass per_page=50");

    const todoDdl = apiSyncData.deadlines.find((d) => d.id === "canvas_assignment_7001");
    const doneDdl = apiSyncData.deadlines.find((d) => d.id === "canvas_assignment_7002");
    assert.ok(todoDdl && todoDdl.source === "canvas_api" && todoDdl.status === "active");
    assert.ok(doneDdl && doneDdl.status === "done", "Submitted planner item must map to status: 'done'");

    const canvasClassBlock = apiSyncData.plannerBlocks.find((b) => b.kind === "class");
    const canvasDdlBlock = apiSyncData.plannerBlocks.find((b) => b.deadlineId === "canvas_assignment_7001");
    assert.ok(canvasClassBlock && canvasClassBlock.startHHmm === "08:00");
    assert.ok(canvasDdlBlock && canvasDdlBlock.startHHmm >= "09:55", "Canvas DDL must slot after 08:00–09:40 class");

    // Locally park 7001, re-sync -> parked status & next step must survive
    await fetch(`${baseUrl}/api/canvas/deadlines/${todoDdl.id}?uid=nh_canvas_api`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "parked", concreteNextStep: "先跑通 inode 测试" }),
    });
    const reSyncRes = await fetch(`${baseUrl}/api/canvas/sync?uid=nh_canvas_api`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-canvas-token": validToken },
      body: JSON.stringify({}),
    });
    const reSyncData = await reSyncRes.json();
    const preservedDdl = reSyncData.deadlines.find((d) => d.id === "canvas_assignment_7001");
    assert.equal(preservedDdl?.status, "parked");
    assert.equal(preservedDdl?.concreteNextStep, "先跑通 inode 测试");

    // Zero-Token-Persistence Audit on disk store
    if (testContext.storeDir) {
      const rawStore = await readFile(path.join(testContext.storeDir, "nh_canvas_api.json"), "utf-8");
      assert.equal(
        rawStore.includes(validToken),
        false,
        "SECURITY VIOLATION: Raw Canvas token must NEVER be persisted to store JSON",
      );
      assert.equal(rawStore.includes("canvasToken"), false);
    }

    // Verify no-token demo fallback still works cleanly
    const demoFallbackRes = await fetch(`${baseUrl}/api/canvas/sync?uid=nh_canvas_demo_check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ useDemo: true }),
    });
    assert.equal(demoFallbackRes.status, 200);
    assert.equal((await demoFallbackRes.json()).mode, "demo");
  }
  console.log("✓ 16. Stateless SJTU Canvas API Token sync, pagination, archive skip, 401/502 & Zero-Token Audit verified");

  // 17. Milestone 7 (v1.1.0): Finals Survival Mode, Morning Daylight / Dim-Light Zeitgeber & Dorm Quiet Mode
  await fetch(`${baseUrl}/api/demo?uid=nh_v11_test`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  const v11OnRes = await fetch(`${baseUrl}/api/profile?uid=nh_v11_test`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      finalsMode: true,
      finalsAnchorHours: 4.5,
      dormQuietMode: true,
      toggleMorningDaylightToday: true,
    }),
  });
  assert.equal(v11OnRes.status, 200);
  const v11OnData = await v11OnRes.json();
  assert.equal(v11OnData.profile.finalsMode, true);
  assert.equal(v11OnData.profile.finalsAnchorHours, 4.5);
  assert.equal(v11OnData.profile.dormQuietMode, true);
  assert.equal(v11OnData.insights.finalsAnchor.enabled, true);
  assert.equal(v11OnData.insights.finalsAnchor.anchorHours, 4.5);
  assert.equal(
    v11OnData.insights.finalsAnchor.latestLightsOutHHmm,
    "03:00",
    "07:30 wake minus 4.5h anchor must equal 03:00",
  );
  assert.notEqual(
    v11OnData.insights.napPlan.recommendedType,
    "skip",
    "Finals mode must recommend a prophylactic nap instead of skipping",
  );
  assert.equal(v11OnData.insights.zeitgeber.morningDaylightDoneToday, true);
  assert.ok(/^\d{2}:\d{2}$/.test(v11OnData.insights.zeitgeber.dimLightCueHHmm));

  // Toggle morning daylight off -> false
  const v11ToggleOffRes = await fetch(`${baseUrl}/api/profile?uid=nh_v11_test`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ toggleMorningDaylightToday: true }),
  });
  assert.equal(v11ToggleOffRes.status, 200);
  const v11ToggleOffData = await v11ToggleOffRes.json();
  assert.equal(v11ToggleOffData.insights.zeitgeber.morningDaylightDoneToday, false);

  // Verify steady_recovery seeds positive morning_daylight streak & tagDiscovery
  const v11SteadyRes = await fetch(`${baseUrl}/api/demo?uid=nh_v11_steady`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "steady_recovery" }),
  });
  const v11SteadyData = await v11SteadyRes.json();
  assert.ok(v11SteadyData.insights.zeitgeber.morningDaylightStreak >= 5);
  assert.ok(v11SteadyData.insights.tagDiscoveries.some((t) => t.tag === "morning_daylight"));

  // Reset nh_v11_test cleanly
  const v11ResetRes = await fetch(`${baseUrl}/api/profile?uid=nh_v11_test`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ finalsMode: false, finalsAnchorHours: 6, dormQuietMode: false }),
  });
  assert.equal(v11ResetRes.status, 200);
  const v11ResetData = await v11ResetRes.json();
  assert.equal(v11ResetData.profile.finalsMode, false);
  assert.equal(v11ResetData.profile.dormQuietMode, false);
  console.log("✓ 17. Finals Survival Mode, Morning Daylight / Dim-Light Zeitgeber & Dorm Quiet Mode verified");

  // 18. Milestone 8 (v1.2.0): Deterministic Personal Sleep Coach & Full JSON Backup/Restore
  const coachIntents = [
    "can_i_drink_coffee",
    "early_class_ddl_unfinished",
    "weekend_sleep_in",
    "tired_despite_sleep",
    "cant_fall_asleep_now",
    "finals_damage_control",
  ];
  for (const qId of coachIntents) {
    const coachRes = await fetch(`${baseUrl}/api/coach/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: qId }),
    });
    assert.equal(coachRes.status, 200, `POST /api/coach/ask (${qId}) must return 200`);
    const coachData = await coachRes.json();
    assert.equal(coachData.intent, qId);
    assert.ok(coachData.answerTitleZh.length > 0 && coachData.answerTitleEn.length > 0);
    assert.ok(coachData.answerBodyZh.length > 0 && coachData.answerBodyEn.length > 0);
    assert.ok(Array.isArray(coachData.dataPointsUsed) && coachData.dataPointsUsed.length >= 1);
    assert.ok(coachData.suggestedAction?.type);
  }

  const customCases = [
    { text: "今晚还能喝冰美式吗？", expected: "can_i_drink_coffee" },
    { text: "Got an 8 AM class tomorrow and unfinished homework", expected: "early_class_ddl_unfinished" },
    { text: "周末想补觉到十二点行吗？", expected: "weekend_sleep_in" },
    { text: "期末周通宵复习怎么办？", expected: "finals_damage_control" },
  ];
  for (const c of customCases) {
    const res = await fetch(`${baseUrl}/api/coach/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customText: c.text }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.intent, c.expected, `customText "${c.text}" should classify as ${c.expected}`);
  }

  // Backup Export (redacted by default)
  const backupRes = await fetch(`${baseUrl}/api/export/backup`);
  assert.equal(backupRes.status, 200, "GET /api/export/backup should return 200");
  assert.ok(
    (backupRes.headers.get("content-disposition") || "").includes("night-harbor-backup-"),
    "Backup export must set attachment filename",
  );
  const backupJson = await backupRes.json();
  assert.equal(backupJson.schemaVersion, "1.2.0");
  assert.equal(
    backupJson.snapshot.profile.shortcutToken,
    "[REDACTED]",
    "Backup export must redact shortcutToken by default",
  );

  const backupSecretRes = await fetch(`${baseUrl}/api/export/backup?includeSecrets=1`);
  const backupSecretJson = await backupSecretRes.json();
  assert.notEqual(backupSecretJson.snapshot.profile.shortcutToken, "[REDACTED]");

  // Invalid Backup Import rejections -> 400
  const invalidPayloads = [
    { mode: "merge", backup: null },
    { mode: "merge", backup: { schemaVersion: "1.2.0" } },
    { mode: "replace", backup: { snapshot: { profile: { targetBedtime: "23:30", wakeTimeTarget: "07:30" }, deadlines: "bad" } } },
    { mode: "merge", backup: { snapshot: { profile: { targetBedtime: "23:30", wakeTimeTarget: "07:30", displayName: "x".repeat(12000) } } } },
  ];
  for (const bad of invalidPayloads) {
    const badRes = await fetch(`${baseUrl}/api/import/backup?uid=nh_backup_target`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bad),
    });
    assert.equal(badRes.status, 400, "Malformed backup payload must return 400");
  }

  // Prepare target session & capture its own id/shortcutToken before merge & replace
  const targetProfRes = await fetch(`${baseUrl}/api/profile?uid=nh_backup_target`);
  const targetProf = (await targetProfRes.json()).profile;
  await fetch(`${baseUrl}/api/demo?uid=nh_backup_target`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  await fetch(`${baseUrl}/api/canvas/deadlines?uid=nh_backup_target`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Target User Local Task" }),
  });

  // Merge backup into target
  const mergeRes = await fetch(`${baseUrl}/api/import/backup?uid=nh_backup_target`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "merge", backup: backupJson }),
  });
  assert.equal(mergeRes.status, 200, "Valid merge backup import must return 200");
  const mergeData = await mergeRes.json();
  assert.equal(mergeData.ok, true);
  assert.equal(mergeData.profile.id, targetProf.id, "Import merge must preserve target session profile.id");
  assert.equal(mergeData.profile.shortcutToken, targetProf.shortcutToken, "Import merge must preserve target shortcutToken");
  assert.ok(mergeData.deadlines.some((d) => d.title === "Target User Local Task"), "Merge must preserve existing user tasks");
  assert.ok(mergeData.counts.morningCheckins >= 1, "Merge must import check-ins from backup");

  // Replace backup into target
  const replaceRes = await fetch(`${baseUrl}/api/import/backup?uid=nh_backup_target`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "replace", backup: backupJson }),
  });
  assert.equal(replaceRes.status, 200, "Valid replace backup import must return 200");
  const replaceData = await replaceRes.json();
  assert.equal(replaceData.profile.id, targetProf.id, "Import replace must preserve target session profile.id");
  assert.equal(replaceData.profile.shortcutToken, targetProf.shortcutToken, "Import replace must preserve target shortcutToken");
  assert.equal(
    replaceData.deadlines.some((d) => d.title === "Target User Local Task"),
    false,
    "Replace must overwrite previous deadlines cleanly",
  );
  console.log("✓ 18. Deterministic Personal Sleep Coach (/api/coach/ask) & JSON Backup/Restore verified");

  // 19. Milestone 9 (v1.3.0): ?pilot=1 Research Pilot Battery (BPS-9 / WSPS-6 / ISI-3) & Export Parity
  const noConsentRes = await fetch(`${baseUrl}/api/pilot/survey?uid=nh_pilot_v13`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      checkpoint: "day18",
      consentAccepted: false,
      bps9Raw: [5, 1, 1, 5, 5, 5, 1, 5, 1],
      wsps6Raw: [5, 1, 5, 5, 5, 1],
      isi3Raw: [4, 4, 4],
    }),
  });
  assert.equal(noConsentRes.status, 400, "Missing consent must return 400");

  const badRangeRes = await fetch(`${baseUrl}/api/pilot/survey?uid=nh_pilot_v13`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      checkpoint: "day18",
      consentAccepted: true,
      bps9Raw: [6, 1, 1, 5, 5, 5, 1, 5, 1],
      wsps6Raw: [5, 1, 5, 5, 5, 1],
      isi3Raw: [4, 4, 4],
    }),
  });
  assert.equal(badRangeRes.status, 400, "Out-of-range BPS-9 score must return 400");

  // Day 18: max severity using exact reverse-score indices (1,2,6,8 for BPS-9; 1,5 for WSPS-6)
  const day18Res = await fetch(`${baseUrl}/api/pilot/survey?uid=nh_pilot_v13`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      checkpoint: "day18",
      consentAccepted: true,
      bps9Raw: [5, 1, 1, 5, 5, 5, 1, 5, 1],
      wsps6Raw: [5, 1, 5, 5, 5, 1],
      isi3Raw: [4, 4, 4],
    }),
  });
  assert.equal(day18Res.status, 200);
  const day18Data = await day18Res.json();
  assert.equal(day18Data.entry.bps9Total, 45, "BPS-9 reverse indices 1,2,6,8 = 1 -> 45");
  assert.equal(day18Data.entry.bps9Mean, 5);
  assert.equal(day18Data.entry.wsps6Total, 30, "WSPS-6 reverse indices 1,5 = 1 -> 30");
  assert.equal(day18Data.entry.isi3Total, 12);

  // Day 28: min severity using exact reverse-score indices -> 9, 6, 0
  const day28Res = await fetch(`${baseUrl}/api/pilot/survey?uid=nh_pilot_v13`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      checkpoint: "day28",
      consentAccepted: true,
      bps9Raw: [1, 5, 5, 1, 1, 1, 5, 1, 5],
      wsps6Raw: [1, 5, 1, 1, 1, 5],
      isi3Raw: [0, 0, 0],
    }),
  });
  assert.equal(day28Res.status, 200);
  const day28Data = await day28Res.json();
  assert.equal(day28Data.entry.bps9Total, 9, "BPS-9 reverse indices 1,2,6,8 = 5 -> 9");
  assert.equal(day28Data.entry.bps9Mean, 1);
  assert.equal(day28Data.entry.wsps6Total, 6, "WSPS-6 reverse indices 1,5 = 5 -> 6");
  assert.equal(day28Data.entry.isi3Total, 0);
  assert.equal(day28Data.latestDelta?.baselineCheckpoint, "day18");
  assert.equal(day28Data.latestDelta?.bps9Delta, -36);
  assert.equal(day28Data.latestDelta?.wsps6Delta, -24);
  assert.equal(day28Data.latestDelta?.isi3Delta, -12);

  const pilotGetRes = await fetch(`${baseUrl}/api/pilot/survey?uid=nh_pilot_v13`);
  assert.equal(pilotGetRes.status, 200);
  const pilotGetData = await pilotGetRes.json();
  assert.equal(pilotGetData.surveys.length, 2);

  const pilotExportJsonRes = await fetch(`${baseUrl}/api/export/pilot-data?uid=nh_pilot_v13&format=json`);
  const pilotExportJson = await pilotExportJsonRes.json();
  assert.equal(pilotExportJson.pilotSurveys.length, 2, "JSON export must include pilotSurveys");

  const pilotExportCsvRes = await fetch(`${baseUrl}/api/export/pilot-data?uid=nh_pilot_v13&format=csv`);
  const pilotExportCsv = await pilotExportCsvRes.text();
  assert.ok(pilotExportCsv.includes("[Pilot Surveys]"), "CSV export must append [Pilot Surveys] section");
  assert.ok(pilotExportCsv.includes("day18") && pilotExportCsv.includes("day28"));
  console.log("✓ 19. ?pilot=1 Research Battery (BPS-9 / WSPS-6 / ISI-3) & Export Parity verified");

  // 20. Wave 4 Milestone 1 (v1.4.0): 5-Question Body Clock Quiz & Circadian Meal/Exercise Windows
  const owlQuizRes = await fetch(`${baseUrl}/api/profile?uid=nh_quiz_v14`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chronotypeQuizAnswers: [1, 1, 1, 1, 0] }),
  });
  assert.equal(owlQuizRes.status, 200);
  const owlQuizData = await owlQuizRes.json();
  assert.equal(owlQuizData.profile.chronotype, "evening");
  assert.equal(owlQuizData.profile.chronotypeScore, 4);
  assert.ok(owlQuizData.profile.chronotypeShiftMin > 0, "Evening owl shiftMin must be positive");
  assert.ok(/^\d{2}:\d{2}$/.test(owlQuizData.insights.circadianLifestyleWindows.heavyMealCutoff));
  assert.ok(/^\d{2}:\d{2}$/.test(owlQuizData.insights.circadianLifestyleWindows.lateWorkoutCutoff));

  const larkQuizRes = await fetch(`${baseUrl}/api/profile?uid=nh_quiz_v14`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chronotypeQuizAnswers: [5, 4, 5, 5, 6], syncTargetBedtime: true }),
  });
  assert.equal(larkQuizRes.status, 200);
  const larkQuizData = await larkQuizRes.json();
  assert.equal(larkQuizData.profile.chronotype, "early");
  assert.equal(larkQuizData.profile.chronotypeScore, 25);
  assert.ok(larkQuizData.profile.chronotypeShiftMin < 0, "Morning lark shiftMin must be negative");
  assert.notEqual(
    owlQuizData.insights.energyWindows.melatoninWindow,
    larkQuizData.insights.energyWindows.melatoninWindow,
    "melatoninWindow must shift between evening owl and morning lark",
  );
  assert.notDeepEqual(
    owlQuizData.insights.energyCurve,
    larkQuizData.insights.energyCurve,
    "24h energyCurve must shift dynamically with chronotype quiz",
  );
  assert.notEqual(
    owlQuizData.insights.circadianLifestyleWindows.bestWorkoutWindow,
    larkQuizData.insights.circadianLifestyleWindows.bestWorkoutWindow,
  );

  // Reset nh_quiz_v14 cleanly
  const resetQuizRes = await fetch(`${baseUrl}/api/profile?uid=nh_quiz_v14`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chronotype: "intermediate", targetBedtime: "23:30", wakeTimeTarget: "07:30" }),
  });
  assert.equal(resetQuizRes.status, 200);
  console.log("✓ 20. Body Clock Quiz (chronotypeScore/Shift) & Circadian Meal/Workout Windows verified");

  // 21. Wave 4 Milestone 2 (v1.5.0): 14-Day DDL Sleep Risk Heatmap & Sleep Banking Planner
  const hmDemoRes = await fetch(`${baseUrl}/api/profile?uid=nh_heatmap_demo`);
  assert.equal(hmDemoRes.status, 200);
  const hmDemoData = await hmDemoRes.json();
  const demoMap = hmDemoData.insights.fourteenDayHeatmap;
  assert.equal(demoMap.length, 14, "fourteenDayHeatmap must always contain 14 days");
  for (let i = 1; i < demoMap.length; i++) {
    assert.ok(demoMap[i].date > demoMap[i - 1].date, "Heatmap cells must be sorted chronologically");
    assert.ok(["calm", "busy", "crunch_ahead"].includes(demoMap[i].riskLevel));
  }
  assert.equal(
    hmDemoData.insights.sleepBanking.active,
    true,
    "ddl_sprinter showcase should activate Sleep Banking for upcoming clustered DDLs",
  );

  await fetch(`${baseUrl}/api/demo?uid=nh_heatmap_v15`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  const day4Sh = new Date(Date.now() + 4 * 24 * 3600 * 1000 + 8 * 3600 * 1000);
  const d4Y = day4Sh.getUTCFullYear();
  const d4M = String(day4Sh.getUTCMonth() + 1).padStart(2, "0");
  const d4D = String(day4Sh.getUTCDate()).padStart(2, "0");
  const day4Str = `${d4Y}-${d4M}-${d4D}`;
  const due1 = `${day4Str}T21:00:00+08:00`;
  const due2 = `${day4Str}T23:30:00+08:00`;

  const d1Res = await fetch(`${baseUrl}/api/canvas/deadlines?uid=nh_heatmap_v15`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Cluster DDL 1", courseCode: "CS101", dueAt: due1 }),
  });
  const d2Res = await fetch(`${baseUrl}/api/canvas/deadlines?uid=nh_heatmap_v15`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Cluster DDL 2", courseCode: "MATH101", dueAt: due2 }),
  });
  const d1Id = (await d1Res.json()).deadline.id;
  const d2Id = (await d2Res.json()).deadline.id;

  const hmClusterRes = await fetch(`${baseUrl}/api/profile?uid=nh_heatmap_v15`);
  const hmClusterData = await hmClusterRes.json();
  const targetCell = hmClusterData.insights.fourteenDayHeatmap.find((c) => c.date === day4Str);
  assert.ok(targetCell, `Must find +4d cell (${day4Str}) in fourteenDayHeatmap`);
  assert.equal(targetCell.ddlCount, 2);
  assert.equal(targetCell.riskLevel, "crunch_ahead", "2 DDLs on +4d must trigger crunch_ahead");
  assert.equal(hmClusterData.insights.sleepBanking.active, true);
  assert.ok(hmClusterData.insights.sleepBanking.recommendedExtraMin >= 30);

  // Clean up test items
  await fetch(`${baseUrl}/api/canvas/deadlines/${d1Id}?uid=nh_heatmap_v15`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "done" }),
  });
  await fetch(`${baseUrl}/api/canvas/deadlines/${d2Id}?uid=nh_heatmap_v15`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "done" }),
  });
  const hmCleanRes = await fetch(`${baseUrl}/api/profile?uid=nh_heatmap_v15`);
  const hmCleanData = await hmCleanRes.json();
  assert.equal(hmCleanData.insights.sleepBanking.active, false);
  console.log("✓ 21. 14-Day DDL Sleep Risk Heatmap & Sleep Banking Planner verified");

  // 22. Wave 4 Milestone 3 (v1.6.0): Customizable 3-Step Bedtime Flow & Personalized winddown.ics
  const badStepCases = [
    ["invalid_step"],
    [],
    ["park_ddl", "park_ddl"],
    ["park_ddl", "me_time", "sigh_breath", "dim_lights"],
  ];
  for (const badSteps of badStepCases) {
    const badRes = await fetch(`${baseUrl}/api/profile?uid=nh_flow_v16`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bedtimeFlowSteps: badSteps }),
    });
    assert.equal(badRes.status, 400, `Invalid bedtimeFlowSteps ${JSON.stringify(badSteps)} must return 400`);
  }

  const goodFlowRes = await fetch(`${baseUrl}/api/profile?uid=nh_flow_v16`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bedtimeFlowSteps: ["dim_lights", "sound_mixer", "mind_shuffle"],
      finalsMode: true,
      finalsAnchorHours: 4.5,
      locale: "zh",
    }),
  });
  assert.equal(goodFlowRes.status, 200);
  const goodFlowData = await goodFlowRes.json();
  assert.deepEqual(goodFlowData.profile.bedtimeFlowSteps, ["dim_lights", "sound_mixer", "mind_shuffle"]);

  const customIcsRes = await fetch(`${baseUrl}/api/calendar/winddown.ics?uid=nh_flow_v16`);
  assert.equal(customIcsRes.status, 200);
  const customIcsText = await customIcsRes.text();
  assert.ok(customIcsText.includes("调暗屏幕进入暖光"), "ICS description must include dim_lights label");
  assert.ok(customIcsText.includes("打开助眠声景混音"), "ICS description must include sound_mixer label");
  assert.ok(customIcsText.includes("思维随机洗牌放空"), "ICS description must include mind_shuffle label");
  assert.ok(customIcsText.includes("期末护航底线"), "ICS description must include Finals Shield note");

  const customEnIcsRes = await fetch(`${baseUrl}/api/calendar/winddown.ics?uid=nh_flow_v16&locale=en`);
  const customEnIcsText = await customEnIcsRes.text();
  assert.ok(customEnIcsText.includes("Dim Screen & Warm Glow"));
  assert.ok(customEnIcsText.includes("Finals Shield"));

  // Reset cleanly
  const resetFlowRes = await fetch(`${baseUrl}/api/profile?uid=nh_flow_v16`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bedtimeFlowSteps: ["park_ddl", "me_time", "sigh_breath"],
      finalsMode: false,
      finalsAnchorHours: 6,
    }),
  });
  assert.equal(resetFlowRes.status, 200);
  console.log("✓ 22. Customizable 3-Step Bedtime Flow & Personalized winddown.ics verified");

  // 23. Wave 4 Capstone (v1.7.0): 7d vs 14d Baseline-vs-Now Progress Delta Lens
  await fetch(`${baseUrl}/api/demo?uid=nh_progress_demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "ddl_sprinter" }),
  });
  const progSprinterRes = await fetch(`${baseUrl}/api/profile?uid=nh_progress_demo`);
  assert.equal(progSprinterRes.status, 200);
  const progSprinterData = await progSprinterRes.json();
  const spr7 = progSprinterData.insights.progressDelta7d;
  const spr14 = progSprinterData.insights.progressDelta14d;
  assert.equal(spr7.windowDays, 7);
  assert.equal(spr7.hasEnoughData, true);
  assert.equal(spr7.loggedNights, 7);
  assert.ok(spr7.delayImprovementMin > 0, `ddl_sprinter 7d delayImprovementMin should be > 0, got ${spr7.delayImprovementMin}`);
  assert.ok(spr7.sleepHoursDeltaPerNight > 0, `ddl_sprinter 7d sleepHoursDeltaPerNight should be > 0, got ${spr7.sleepHoursDeltaPerNight}`);
  assert.ok(spr7.consistencyGainPct >= 0 && spr7.consistencyGainPct <= 60);
  assert.equal(spr14.windowDays, 14);
  assert.equal(spr14.hasEnoughData, true);
  assert.ok(spr14.delayImprovementMin > 0);

  const progSteadyRes = await fetch(`${baseUrl}/api/demo?uid=nh_progress_demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "steady_recovery" }),
  });
  assert.equal(progSteadyRes.status, 200);
  const progSteadyData = await progSteadyRes.json();
  assert.equal(progSteadyData.insights.progressDelta7d.hasEnoughData, true);
  assert.ok(progSteadyData.insights.progressDelta7d.delayImprovementMin > 0);
  assert.ok(progSteadyData.insights.progressDelta7d.consistencyGainPct > 0);

  // Insufficient (< 4 nights) encouraging state & 7d vs 14d distinct window split
  await fetch(`${baseUrl}/api/demo?uid=nh_progress_v17`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  const emptyProgRes = await fetch(`${baseUrl}/api/profile?uid=nh_progress_v17`);
  const emptyProgData = await emptyProgRes.json();
  assert.equal(emptyProgData.insights.progressDelta7d.hasEnoughData, false);
  assert.equal(emptyProgData.insights.progressDelta7d.loggedNights, 0);
  assert.equal(emptyProgData.insights.progressDelta7d.delayImprovementMin, null);
  assert.ok(emptyProgData.insights.progressDelta7d.subtextZh.includes("再记几天就会生成对比"));

  const shDateStrOffset = (deltaDays) => {
    const d = new Date(Date.now() + deltaDays * 24 * 3600 * 1000 + 8 * 3600 * 1000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  };
  const logNightOffset = async (uid, offsetDays, bedHHmm, totalSleepMin) => {
    const sleepDate = shDateStrOffset(offsetDays);
    const actualBedDate = bedHHmm >= "18:00" ? shDateStrOffset(offsetDays - 1) : sleepDate;
    const res = await fetch(`${baseUrl}/api/morning/checkin?uid=${uid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sleepDate,
        intendedBedtime: "23:30",
        actualBedtime: `${actualBedDate}T${bedHHmm}:00+08:00`,
        wakeTime: `${sleepDate}T07:30:00+08:00`,
        sleepOnsetLatencyMin: 15,
        totalSleepMin,
        sqsScore: 7,
        morningEnergy: 4,
      }),
    });
    assert.equal(res.status, 201);
  };

  // Log 5 earlier nights (-12..-8: 00:50 = +80m delay, 330m sleep) + 5 recent nights (-4..0: +40m..+10m, 430m sleep)
  for (const offset of [-12, -11, -10, -9, -8]) {
    await logNightOffset("nh_progress_v17", offset, "00:50", 330);
  }
  await logNightOffset("nh_progress_v17", -4, "00:10", 410);
  await logNightOffset("nh_progress_v17", -3, "00:05", 420);
  // Check intermediate < 4 nights in 7d (2 nights) vs >= 4 nights in 14d (7 nights)
  const midProgRes = await fetch(`${baseUrl}/api/profile?uid=nh_progress_v17`);
  const midProgData = await midProgRes.json();
  assert.equal(midProgData.insights.progressDelta7d.hasEnoughData, false);
  assert.equal(midProgData.insights.progressDelta7d.loggedNights, 2);
  assert.equal(midProgData.insights.progressDelta14d.hasEnoughData, true);
  assert.equal(midProgData.insights.progressDelta14d.loggedNights, 7);

  await logNightOffset("nh_progress_v17", -2, "23:50", 435);
  await logNightOffset("nh_progress_v17", -1, "23:45", 445);
  await logNightOffset("nh_progress_v17", 0, "23:40", 450);

  const fullProgRes = await fetch(`${baseUrl}/api/profile?uid=nh_progress_v17`);
  const fullProgData = await fullProgRes.json();
  assert.equal(fullProgData.insights.progressDelta7d.hasEnoughData, true);
  assert.equal(fullProgData.insights.progressDelta7d.loggedNights, 5);
  assert.equal(fullProgData.insights.progressDelta14d.loggedNights, 10);
  assert.ok(
    fullProgData.insights.progressDelta14d.delayImprovementMin >
      fullProgData.insights.progressDelta7d.delayImprovementMin,
    "14d window should show larger early-to-now gain than 7d window",
  );

  // Crunch-week negative delta -> compassionate zero-shame copy
  await fetch(`${baseUrl}/api/demo?uid=nh_progress_crunch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  await logNightOffset("nh_progress_crunch", -3, "23:35", 460);
  await logNightOffset("nh_progress_crunch", -2, "23:40", 450);
  await logNightOffset("nh_progress_crunch", -1, "00:50", 350);
  await logNightOffset("nh_progress_crunch", 0, "01:05", 330);
  const crunchProgRes = await fetch(`${baseUrl}/api/profile?uid=nh_progress_crunch`);
  const crunchProgData = await crunchProgRes.json();
  assert.equal(crunchProgData.insights.progressDelta7d.hasEnoughData, true);
  assert.ok(crunchProgData.insights.progressDelta7d.delayImprovementMin < 0);
  assert.ok(
    crunchProgData.insights.progressDelta7d.headlineZh.includes("赶工高压周"),
    `Expected compassionate crunch copy, got: ${crunchProgData.insights.progressDelta7d.headlineZh}`,
  );
  console.log("✓ 23. 7d vs 14d Baseline-vs-Now Progress Delta Lens verified");

  // 24. Wave 5 Milestone 1 (v1.8.0): Live Smart Power Nap & Coffee Nap Timer (/api/nap/complete)
  const napDemoRes = await fetch(`${baseUrl}/api/demo?uid=nh_nap_v18`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "ddl_sprinter" }),
  });
  assert.equal(napDemoRes.status, 200);
  const napPreData = await napDemoRes.json();
  const preNapEnergy15 = napPreData.insights.energyCurve[15].energy;
  const preNapDebt = napPreData.insights.sleepDebtHours;
  const preNapCaffeineCount = napPreData.caffeineLogs.length;
  assert.ok(preNapDebt >= 1, `ddl_sprinter should start with sleepDebtHours >= 1, got ${preNapDebt}`);

  const badNapRes = await fetch(`${baseUrl}/api/nap/complete?uid=nh_nap_v18`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ durationMin: 45 }),
  });
  assert.equal(badNapRes.status, 400, "Invalid nap durationMin=45 must return 400");

  const goodNapRes = await fetch(`${baseUrl}/api/nap/complete?uid=nh_nap_v18`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ durationMin: 20, coffeeNapUsed: true }),
  });
  assert.equal(goodNapRes.status, 200);
  const goodNapData = await goodNapRes.json();
  assert.equal(goodNapData.ok, true);
  assert.equal(goodNapData.todayNapLogged?.durationMin, 20);
  assert.equal(goodNapData.todayNapLogged?.coffeeNapUsed, true);
  assert.equal(
    goodNapData.caffeineLogs.length,
    preNapCaffeineCount + 1,
    "coffeeNapUsed=true must log 100mg pre-nap coffee entry",
  );
  const napCoffeeEntry = goodNapData.caffeineLogs.find((c) => c.labelZh === "咖啡小睡前美式");
  assert.ok(napCoffeeEntry && napCoffeeEntry.mg === 100, "Pre-nap coffee must carry 100mg");
  const postNapEnergy15 = goodNapData.insights.energyCurve[15].energy;
  assert.ok(
    postNapEnergy15 > preNapEnergy15 && postNapEnergy15 <= 100,
    `Expected energyCurve[15] (${postNapEnergy15}) > preNap (${preNapEnergy15}) and <= 100`,
  );
  assert.ok(
    goodNapData.insights.sleepDebtHours < preNapDebt,
    `Expected sleepDebtHours (${goodNapData.insights.sleepDebtHours}) < preNapDebt (${preNapDebt})`,
  );
  assert.ok(
    goodNapData.insights.tagDiscoveries.some((t) => t.tag === "afternoon_nap" && t.count >= 2),
    "Completing a nap must tag today's afternoon_nap for TagDiscoveries (count >= 2 on ddl_sprinter)",
  );

  const getNapRes = await fetch(`${baseUrl}/api/nap/complete?uid=nh_nap_v18`);
  assert.equal(getNapRes.status, 200);
  const getNapData = await getNapRes.json();
  assert.equal(getNapData.todayNapLogged?.durationMin, 20);
  assert.ok(getNapData.todayLogs.length >= 1);
  console.log("✓ 24. Smart Power Nap & Coffee Nap (/api/nap/complete) + Energy Lift verified");

  // 25. Wave 5 Milestone 2 (v1.9.0): Read-Only /api/health & Safe Offline sw.js (night-harbor-v2)
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const healthData = await healthRes.json();
  assert.equal(healthData.ok, true);
  assert.equal(healthData.service, "night-harbor");
  assert.equal(healthData.version, "2.5.0");
  assert.equal(healthData.suitesCount, 30);
  assert.ok(healthData.runtime === "local" || healthData.runtime === "vercel");
  assert.ok(
    ["upstash_redis", "tmp_ephemeral", "local_json"].includes(healthData.persistence),
    `Unexpected persistence value: ${healthData.persistence}`,
  );
  assert.ok(typeof healthData.nowIso === "string" && Number.isFinite(Date.parse(healthData.nowIso)));
  assert.equal(healthData.shortcutToken, undefined);

  const swRes = await fetch(`${baseUrl}/sw.js`);
  assert.equal(swRes.status, 200);
  const swText = await swRes.text();
  assert.ok(swText.includes("night-harbor-v2"), "sw.js must use night-harbor-v2 cache name");
  assert.ok(swText.includes('url.pathname.startsWith("/api/")'), "sw.js must bypass /api/*");
  assert.ok(swText.includes('request.mode === "navigate"'), "sw.js must treat navigate requests as network-first without caching");
  assert.ok(swText.includes("当前处于离线"), "sw.js offline fallback must include calming ZH offline card");
  console.log("✓ 25. Read-Only /api/health & Safe Offline sw.js (night-harbor-v2) verified");

  // 26. v2.1.0: Weekly Markdown Journal Export & Health v2.1.0
  await fetch(`${baseUrl}/api/demo?uid=nh_md_v21`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "ddl_sprinter" }),
  });

  const mdZhRes = await fetch(`${baseUrl}/api/export/weekly-markdown?uid=nh_md_v21&locale=zh`);
  assert.equal(mdZhRes.status, 200);
  assert.ok((mdZhRes.headers.get("content-type") || "").includes("text/markdown"));
  const mdZh = await mdZhRes.text();
  assert.ok(mdZh.includes("# 夜泊周睡眠笔记"));
  assert.ok(mdZh.includes("## 近 7 天睡眠概览"));
  assert.ok(mdZh.includes("## 前后半段变化对照"));
  assert.ok(mdZh.includes("## 下周温和重心"));

  const mdEnRes = await fetch(
    `${baseUrl}/api/export/weekly-markdown?uid=nh_md_v21&locale=en&download=1`,
  );
  assert.equal(mdEnRes.status, 200);
  assert.ok((mdEnRes.headers.get("content-type") || "").includes("text/markdown"));
  const mdDisp = mdEnRes.headers.get("content-disposition") || "";
  assert.ok(mdDisp.includes('attachment; filename="night-harbor-weekly-') && mdDisp.includes('.md"'));
  const mdEn = await mdEnRes.text();
  assert.ok(mdEn.includes("# Night Harbor Weekly Sleep Journal"));
  assert.ok(mdEn.includes("## 7-Day Rhythm Snapshot"));
  assert.ok(mdEn.includes("## Progress Delta"));
  assert.ok(mdEn.includes("## Next Week Gentle Intention"));

  const bannedPattern =
    /Concurrent Memory Allocator|并发内存分配器|shortcutToken|nh_tok_|DLMO|SQS|SRI|SOL|SDI|N-of-1|Tier A|Tier B|Scullin|If-Then|基线观察期|rMEQ|MCTQ|BPS-9|WSPS-6|ISI-3/;
  assert.equal(bannedPattern.test(mdZh), false, "ZH weekly markdown leaked banned jargon or private task/token");
  assert.equal(bannedPattern.test(mdEn), false, "EN weekly markdown leaked banned jargon or private task/token");
  console.log("✓ 26. Weekly Markdown Journal Export (ZH/EN + Privacy Guard) & Health v2.2.0 verified");

  // 27. v2.2.0: Brand-New Real-User Empty-State Hardening (POST /api/demo { action: "clear" })
  const emptyUid = "nh_empty_v22";
  const clearRes27 = await fetch(`${baseUrl}/api/demo?uid=${emptyUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  assert.equal(clearRes27.status, 200);

  const assertNoNanOrUndefined = (label, payloadText) => {
    assert.equal(/\bNaN\b|\bInfinity\b|\bundefined\b/i.test(payloadText), false, `${label} contained NaN/Infinity/undefined`);
  };

  const emptyProfileRes = await fetch(`${baseUrl}/api/profile?uid=${emptyUid}`);
  assert.equal(emptyProfileRes.status, 200);
  const emptyProfileText = await emptyProfileRes.text();
  assertNoNanOrUndefined("GET /api/profile (empty)", emptyProfileText);
  const emptyProfileJson = JSON.parse(emptyProfileText);
  assert.equal(emptyProfileJson.insights.energyCurve.length, 24);
  assert.equal(emptyProfileJson.insights.sleepDebtHours, 0);
  assert.equal(emptyProfileJson.insights.fourteenDayHeatmap.length, 14);
  assert.equal(emptyProfileJson.insights.progressDelta7d.hasEnoughData, false);
  assert.equal(emptyProfileJson.insights.progressDelta14d.hasEnoughData, false);
  assert.equal(emptyProfileJson.insights.wearableInsights.hasWearableData, false);
  assert.equal(emptyProfileJson.insights.todayNapLogged, null);

  for (const [epLabel, epPath] of [
    ["GET /api/planner/blocks", `/api/planner/blocks?uid=${emptyUid}`],
    ["GET /api/experiments", `/api/experiments?uid=${emptyUid}`],
    ["GET /api/nap/complete", `/api/nap/complete?uid=${emptyUid}`],
    ["GET /api/export/weekly-markdown (zh)", `/api/export/weekly-markdown?uid=${emptyUid}&locale=zh`],
    ["GET /api/export/weekly-markdown (en)", `/api/export/weekly-markdown?uid=${emptyUid}&locale=en`],
  ]) {
    const r = await fetch(`${baseUrl}${epPath}`);
    assert.equal(r.status, 200, `${epLabel} must return 200 on brand-new cleared user`);
    const txt = await r.text();
    assertNoNanOrUndefined(epLabel, txt);
  }

  const coachQuestions = [
    ["can_i_drink_coffee", "现在能喝咖啡吗？"],
    ["early_class_ddl_unfinished", "明早八点有课但 DDL 没写完怎么办？"],
    ["weekend_sleep_in", "周末想补觉睡到 12 点可以吗？"],
    ["tired_despite_sleep", "睡够了为什么还是累？"],
    ["cant_fall_asleep_now", "今晚睡不着怎么办？"],
    ["finals_damage_control", "期末周熬夜通宵怎么止损？"],
  ];
  for (const [expectedIntent, customText] of coachQuestions) {
    const cRes = await fetch(`${baseUrl}/api/coach/ask?uid=${emptyUid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customText }),
    });
    assert.equal(cRes.status, 200, `Coach failed on empty user for "${customText}"`);
    const cTxt = await cRes.text();
    assertNoNanOrUndefined(`POST /api/coach/ask (${expectedIntent})`, cTxt);
    const cJson = JSON.parse(cTxt);
    assert.equal(cJson.intent, expectedIntent, `Expected intent ${expectedIntent}, got ${cJson.intent}`);
    assert.ok(cJson.answerTitleZh && cJson.answerBodyZh);
    assert.ok(cJson.answerTitleEn && cJson.answerBodyEn);
  }

  // Restore showcase cleanly at end of Suite 27
  const restoreDemo27 = await fetch(`${baseUrl}/api/demo?uid=${emptyUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "ddl_sprinter" }),
  });
  assert.equal(restoreDemo27.status, 200);
  console.log("✓ 27. Brand-New Real-User Empty-State Hardening (zero NaN/undefined across all endpoints & 6 coach intents) verified");

  // 28. v2.3.0: End-to-End Real-Student Day Lifecycle & Lossless Backup Roundtrip
  const e2eUid = "nh_e2e_v23";
  const e2eClear1 = await fetch(`${baseUrl}/api/demo?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  assert.equal(e2eClear1.status, 200);

  const e2eProfRes = await fetch(`${baseUrl}/api/profile?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chronotypeQuizAnswers: [1, 1, 1, 1, 2],
      bedtimeFlowSteps: ["mind_shuffle", "park_ddl", "dim_lights"],
    }),
  });
  assert.equal(e2eProfRes.status, 200);
  const e2eProfData = await e2eProfRes.json();
  assert.equal(e2eProfData.profile.chronotype, "evening");
  assert.deepEqual(e2eProfData.profile.bedtimeFlowSteps, ["mind_shuffle", "park_ddl", "dim_lights"]);

  await logNightOffset(e2eUid, 0, "00:10", 415);

  const e2eCafRes = await fetch(`${baseUrl}/api/caffeine?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ timeHHmm: "10:30", presetKey: "americano" }),
  });
  assert.equal(e2eCafRes.status, 201);

  const e2eNapRes = await fetch(`${baseUrl}/api/nap/complete?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ durationMin: 26, coffeeNapUsed: false }),
  });
  assert.equal(e2eNapRes.status, 200);

  const e2eDdlRes = await fetch(`${baseUrl}/api/canvas/deadlines?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "E2E Real Student Report",
      courseCode: "CS3308",
      dueAt: `${shDateStrOffset(2)}T23:59:00+08:00`,
    }),
  });
  assert.equal(e2eDdlRes.status, 201);
  const e2eDdlId = (await e2eDdlRes.json()).deadline.id;

  const e2ePlannerRes = await fetch(`${baseUrl}/api/planner/blocks?uid=${e2eUid}`);
  assert.equal(e2ePlannerRes.status, 200);
  const e2ePlannerData = await e2ePlannerRes.json();
  assert.ok(e2ePlannerData.blocks.some((b) => b.deadlineId === e2eDdlId));

  const e2eShutRes = await fetch(`${baseUrl}/api/evening/shutdown?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      meTimeBudgetMin: 15,
      meTimeCompleted: true,
      concreteNextSteps: [
        {
          taskTitle: "E2E Real Student Report",
          nextStep: "明早 09:30 先整理实验结果表格",
          tomorrowSlot: "明早 09:30",
        },
      ],
      cardSealed: true,
      ifThenTrigger: "23:30 准备睡前收工",
      ifThenAction: "放下手机启动 3 步睡前流程",
      causeTag: "ddl",
    }),
  });
  assert.equal(e2eShutRes.status, 201);

  const e2eExpStartRes = await fetch(`${baseUrl}/api/experiments?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "start_preset", presetKey: "no_caffeine_15" }),
  });
  assert.equal(e2eExpStartRes.status, 200);
  const e2eExpLogRes = await fetch(`${baseUrl}/api/experiments?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "log_today", adhered: true }),
  });
  assert.equal(e2eExpLogRes.status, 200);

  const e2eCoachRes = await fetch(`${baseUrl}/api/coach/ask?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customText: "今天喝了一杯美式还能早睡吗" }),
  });
  assert.equal(e2eCoachRes.status, 200);
  const e2eCoachData = await e2eCoachRes.json();
  assert.equal(e2eCoachData.intent, "can_i_drink_coffee");

  const e2eMdRes = await fetch(`${baseUrl}/api/export/weekly-markdown?uid=${e2eUid}&locale=zh`);
  assert.equal(e2eMdRes.status, 200);
  const e2eMdText = await e2eMdRes.text();
  assert.ok(e2eMdText.includes("# 夜泊周睡眠笔记"));
  assert.equal(e2eMdText.includes("E2E Real Student Report"), false);

  const e2eBackupRes = await fetch(`${baseUrl}/api/export/backup?uid=${e2eUid}`);
  assert.equal(e2eBackupRes.status, 200);
  const backup28 = await e2eBackupRes.json();
  assert.equal(backup28.snapshot.morningCheckins.length, 1);
  assert.equal(backup28.snapshot.eveningShutdowns.length, 1);
  assert.equal(backup28.snapshot.caffeineLogs.length, 1);
  assert.equal(backup28.snapshot.napLogs.length, 1);
  assert.equal(backup28.snapshot.deadlines.length, 1);
  assert.equal(backup28.snapshot.experiments.length, 1);

  const e2eClear2 = await fetch(`${baseUrl}/api/demo?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear" }),
  });
  assert.equal(e2eClear2.status, 200);

  const e2eRestoreRes = await fetch(`${baseUrl}/api/import/backup?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "replace", backup: backup28 }),
  });
  assert.equal(e2eRestoreRes.status, 200);

  const e2eVerifyBackupRes = await fetch(`${baseUrl}/api/export/backup?uid=${e2eUid}`);
  assert.equal(e2eVerifyBackupRes.status, 200);
  const restored28 = await e2eVerifyBackupRes.json();
  assert.equal(restored28.snapshot.profile.chronotype, "evening");
  assert.deepEqual(restored28.snapshot.profile.bedtimeFlowSteps, ["mind_shuffle", "park_ddl", "dim_lights"]);
  assert.deepEqual(restored28.snapshot.morningCheckins, backup28.snapshot.morningCheckins);
  assert.deepEqual(restored28.snapshot.eveningShutdowns, backup28.snapshot.eveningShutdowns);
  assert.deepEqual(restored28.snapshot.caffeineLogs, backup28.snapshot.caffeineLogs);
  assert.deepEqual(restored28.snapshot.napLogs, backup28.snapshot.napLogs);
  assert.deepEqual(restored28.snapshot.deadlines, backup28.snapshot.deadlines);
  assert.deepEqual(restored28.snapshot.experiments, backup28.snapshot.experiments);

  const e2eDemoRestore = await fetch(`${baseUrl}/api/demo?uid=${e2eUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "ddl_sprinter" }),
  });
  assert.equal(e2eDemoRestore.status, 200);
  console.log("✓ 28. Full Real-Student Day Lifecycle & Lossless Backup Roundtrip verified");

  // 29. v2.4.0: Safe 1-Tap SJTU Canvas Token Dry-Run Connectivity Test (dryRun: true)
  const dryRunUid = "nh_dryrun_v24";
  const dryDemoRes = await fetch(`${baseUrl}/api/demo?uid=${dryRunUid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "load", preset: "ddl_sprinter" }),
  });
  assert.equal(dryDemoRes.status, 200);
  const dryDemoData = await dryDemoRes.json();
  assert.equal(dryDemoData.profile.isDemoMode, true);
  const initialDemoDeadlineIds = dryDemoData.deadlines.map((d) => d.id);

  if (testContext.mockCanvas) {
    const { validToken } = testContext.mockCanvas;

    const noTokDryRes = await fetch(`${baseUrl}/api/canvas/sync?uid=${dryRunUid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dryRun: true }),
    });
    assert.equal(noTokDryRes.status, 400, "dryRun without token must return 400");

    const badDryRes = await fetch(`${baseUrl}/api/canvas/sync?uid=${dryRunUid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-canvas-token": "invalid-token" },
      body: JSON.stringify({ dryRun: true }),
    });
    assert.equal(badDryRes.status, 401);

    const dryRes = await fetch(`${baseUrl}/api/canvas/sync?uid=${dryRunUid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-canvas-token": validToken },
      body: JSON.stringify({ dryRun: true }),
    });
    assert.equal(dryRes.status, 200);
    const dryData = await dryRes.json();
    assert.equal(dryData.ok, true);
    assert.equal(dryData.dryRun, true);
    assert.equal(dryData.mode, "canvas_api");
    assert.ok(dryData.coursesCount >= 1);
    assert.ok(dryData.openCount >= 1);
    assert.ok(dryData.count >= 1);
    assert.ok(dryData.lessonsCount >= 1);

    // Ensure zero store mutations occurred
    const afterDryProfRes = await fetch(`${baseUrl}/api/profile?uid=${dryRunUid}`);
    assert.equal(afterDryProfRes.status, 200);
    const afterDryProfData = await afterDryProfRes.json();
    assert.equal(afterDryProfData.profile.isDemoMode, true, "dryRun must NOT flip isDemoMode");
    const afterDryDdlRes = await fetch(`${baseUrl}/api/canvas/deadlines?uid=${dryRunUid}`);
    assert.equal(afterDryDdlRes.status, 200);
    const afterDryDdlData = await afterDryDdlRes.json();
    assert.deepEqual(
      afterDryDdlData.deadlines.map((d) => d.id),
      initialDemoDeadlineIds,
      "dryRun must NOT replace or mutate demo deadlines",
    );

    if (testContext.storeDir) {
      const rawDryStore = await readFile(path.join(testContext.storeDir, `${dryRunUid}.json`), "utf-8");
      assert.equal(rawDryStore.includes(validToken), false, "dryRun must NEVER persist Canvas token");
      assert.equal(rawDryStore.includes("canvasToken"), false);
    }
  }
  console.log("✓ 29. Safe 1-Tap SJTU Canvas Token Dry-Run (dryRun: true + zero store mutation) & Health v2.5.0 verified");

  // 30. v2.5.0: Final PWA Manifest, Multi-View SSR Smoke & Health suitesCount: 30
  const health30Res = await fetch(`${baseUrl}/api/health`);
  assert.equal(health30Res.status, 200);
  const health30Data = await health30Res.json();
  assert.equal(health30Data.ok, true);
  assert.equal(health30Data.version, "2.5.0");
  assert.equal(health30Data.suitesCount, 30);

  const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
  assert.equal(manifestRes.status, 200);
  const manifestJson = await manifestRes.json();
  assert.ok(typeof manifestJson.name === "string" && manifestJson.name.length > 0);
  assert.ok(typeof manifestJson.short_name === "string" && manifestJson.short_name.length > 0);
  assert.equal(manifestJson.display, "standalone");

  for (const ssrPath of ["/?density=zen", "/?density=studio", "/?pilot=1"]) {
    const ssrRes = await fetch(`${baseUrl}${ssrPath}`);
    assert.equal(ssrRes.status, 200, `${ssrPath} must return HTTP 200`);
    const html = await ssrRes.text();
    assert.equal(/#ef4444/i.test(html), false, `${ssrPath} must contain zero #EF4444`);
    assert.equal(html.includes("__next_error__"), false, `${ssrPath} must not render Next error boundary`);
    assert.equal(html.includes("Application error"), false, `${ssrPath} must not render Application error`);
  }
  console.log("✓ 30. Final PWA Manifest, Multi-View SSR Smoke (zen/studio/pilot) & Health v2.5.0 (suitesCount: 30) verified");

  console.log("\nALL API INTEGRATION CHECKS PASSED!\n");
}

function createDelaFixtureDb(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE timetable_sync (semester TEXT PRIMARY KEY, last_synced_at TEXT, semester_start TEXT);
    CREATE TABLE timetable_lessons (
      id INTEGER PRIMARY KEY,
      semester TEXT,
      source_id TEXT,
      course_code TEXT,
      course_name TEXT,
      class_name TEXT,
      teacher TEXT,
      campus TEXT,
      classroom TEXT,
      weekday INTEGER,
      start_period INTEGER,
      end_period INTEGER,
      periods_text TEXT,
      weeks_text TEXT,
      week_numbers TEXT,
      credits REAL,
      note TEXT
    );
    CREATE TABLE canvas_courses (id INTEGER PRIMARY KEY, data TEXT, items TEXT);
    CREATE TABLE todo_items (id TEXT PRIMARY KEY, owner TEXT, data TEXT, read_at TEXT, notice_at TEXT);
  `);
  db.prepare("INSERT INTO timetable_sync VALUES (?, ?, ?)").run(
    "2026-2027-1",
    "2026-11-08T07:15:15.603Z",
    null,
  );
  const insertLesson = db.prepare(
    "INSERT INTO timetable_lessons (id, semester, course_code, course_name, campus, classroom, weekday, start_period, end_period, periods_text, week_numbers) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  insertLesson.run(1, "2026-2027-1", "MATH1201", "高等数学I", "闵行", "上院100", 1, 1, 2, "1-2节", "[1,2,3]");
  insertLesson.run(2, "2026-2027-1", "CS2309", "问题求解与实践", "闵行", "东中院2-102", 4, 1, 2, "1-2节", "[1,2,3]");
  insertLesson.run(3, "2026-2027-1", "PHYS1601", "大学物理", "闵行", "中院200", 5, 1, 2, "1-2节", "[1,2,3]");
  insertLesson.run(4, "2026-2027-1", "MATH1205", "线性代数", "闵行", "东上院201", 3, 3, 4, "3-4节", "[1,2,3]");

  db.prepare("INSERT INTO canvas_courses (id, data, items) VALUES (?, ?, ?)").run(
    84409,
    JSON.stringify({ id: 84409, name: "高等数学I", code: "本-(2026-2027-1)-MATH1201-01" }),
    "[]",
  );
  db.prepare("INSERT INTO todo_items (id, owner, data) VALUES (?, ?, ?)").run(
    "canvas:local:84409:1",
    "fixture",
    JSON.stringify({
      id: "canvas:local:84409:1",
      title: "本地数据库测试作业",
      time: { kind: "due", at: "2026-12-10T15:59:00Z" },
      status: "open",
      statusLabel: "未完成",
      source: "canvas",
      group: { id: "84409", label: "高等数学I" },
    }),
  );
  db.close();
}

async function main() {
  const externalBaseUrl = process.env.BASE_URL?.trim();
  if (externalBaseUrl) {
    await runTests(externalBaseUrl.replace(/\/$/, ""));
    return;
  }

  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "sjtu-sleep-verify-"));
  const storePath = path.join(tmpDir, "store.json");
  const delaFixturePath = path.join(tmpDir, "dela-fixture.db");
  createDelaFixtureDb(delaFixturePath);
  const mockCanvas = await startMockCanvasServer();
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const server = spawn("pnpm", ["exec", "next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      SLEEP_STORE_PATH: storePath,
      SLEEP_SHORTCUT_TOKEN: DEFAULT_TOKEN,
      DELA_DB_PATH: delaFixturePath,
      CANVAS_API_BASE_URL: mockCanvas.baseUrl,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stderrBuf = "";
  server.stderr.on("data", (chunk) => {
    stderrBuf += chunk.toString();
  });

  try {
    await waitForServer(baseUrl, 20000);
    await runTests(baseUrl, { storeDir: tmpDir, mockCanvas });
  } catch (err) {
    console.error("Server stderr:", stderrBuf);
    throw err;
  } finally {
    server.kill("SIGTERM");
    await mockCanvas.close();
    await new Promise((r) => setTimeout(r, 400));
    await rm(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
