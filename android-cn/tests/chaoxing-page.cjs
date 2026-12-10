const fs=require('node:fs'),assert=require('node:assert/strict');
let browserTools;try{browserTools=require('playwright');}catch{browserTools=require('/opt/codex/cua_node/lib/node_modules/playwright');}
(async()=>{
 const browser=await browserTools.chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
  const p=await browser.newPage(),script=fs.readFileSync(process.argv[2],'utf8');
  await p.setContent(`<form><input name="password" value="credential-fixture"><input value="phone-fixture"></form><ul><li data="https%3A%2F%2Fmooc1.chaoxing.com%2Fmooc-ans%2Fmooc2%2Fwork%2Ftask%3FcourseId%3D1%26classId%3D2%26workId%3D3" data1="3"><p>合成作业</p><p>未交</p><span>截止时间 2026-12-20 23:59</span></li></ul>`);
  let result=JSON.parse(await p.evaluate(script));assert.ok(result.html.includes('合成作业')&&result.html.includes('未交'));
  assert.ok(!result.html.includes('credential-fixture')&&!result.html.includes('phone-fixture')&&!result.html.includes('<input'));
  await p.setContent('<main>暂无作业</main>');result=JSON.parse(await p.evaluate(script));assert.ok(result.html.includes('暂无作业'));
  await p.setContent('<form><input value="credential-fixture"></form><h1>用户登录</h1>');result=JSON.parse(await p.evaluate(script));assert.ok(result.error&&!result.html);
  console.log('PASS owner-initiated Chaoxing list script: current rows, statuses/deadlines, no credential fields, recognized empty and login-page failure');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
