const {chromium}=require('/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const file=process.argv[2];if(!file)throw Error('Pass the script fixture emitted by CampusNavigationCheck');
const courseScript=fs.readFileSync(file,'utf8'),examScript=fs.readFileSync(file+'.exams','utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
  const context=await browser.newContext(),page=await context.newPage();let mode='study',fail=false,calls=[];
  await context.addCookies([{name:'session',value:'synthetic-only',url:'https://j.sjtu.edu.cn/app/'}]);
  await page.route('**/*',route=>{
   const r=route.request(),u=new URL(r.url());
   if(u.pathname.startsWith('/app/ui/')||u.pathname==='/synthetic')return route.fulfill({contentType:'text/html',body:'<title>Local test fixture</title><main>synthetic</main>'});
   calls.push({url:u.href,method:r.method(),data:r.postData()});
   if(fail)return route.fulfill({status:401,contentType:'application/json',body:'{"errno":"10002"}'});
   let data;
   if(u.pathname.endsWith('/school/calendar/info'))data={year:'2026-2027',semester:'1'};
   else if(u.pathname.endsWith('/school/semester/calendar'))data=[{day:'2026-09-14',week:'1',weekDay:'1',year:'2026-2027',semester:'1'}];
   else if(u.pathname.endsWith('/lesson/listBySemester'))data=[{name:'合成课程',day:'1',time:'1-16周',duration:['1','2']}];
   else if(u.pathname.endsWith('/exam/semester/list'))data={'期末考试':[{name:'合成考试',day:'2027-01-13',startTime:'10:30',endTime:'12:30'}]};
   else if(u.pathname.includes('xskbcx'))return route.fulfill({contentType:'application/json',body:'{"kbList":[]}'});
   else if(u.pathname.includes('kscx'))return route.fulfill({contentType:'application/json',body:'{"items":[],"totalPage":0}'});
   else return route.abort();
   return route.fulfill({contentType:'application/json',body:JSON.stringify({errno:'0',data})});
  });
  const run=async(script)=>{await page.evaluate(script);await page.waitForFunction(()=>window.fixture_read?.state!=='reading'&&!!window.fixture_read);return page.evaluate(()=>window.fixture_read);};
  await page.goto('https://j.sjtu.edu.cn/app/ui/timetable');
  let r=await run(courseScript);assert.equal(r.state,'ready');assert.equal(r.data._study,true);assert.equal(r.data.rows.length,1);assert.equal(r.data.calendar[0].day,'2026-09-14');
  assert.equal(calls.length,3);assert.ok(calls.every(r=>r.method==='GET'));
  calls=[];await page.goto('https://j.sjtu.edu.cn/app/ui/exam');r=await run(examScript);assert.equal(r.data.rows['期末考试'][0].day,'2027-01-13');assert.equal(calls.length,2);
  assert.ok(calls.some(r=>r.url.includes('year=2026-2027')&&r.url.includes('semester=1')&&r.url.includes('locale=zh')));
  assert.ok(calls.every(r=>!r.url.includes('userId')&&!r.url.includes('behavior')));
  fail=true;await page.goto('https://j.sjtu.edu.cn/app/ui/exam');r=await run(examScript);assert.equal(r.state,'error');assert.equal(r.data,undefined);
  fail=false;calls=[];await page.goto('https://i.sjtu.edu.cn/synthetic');r=await run(courseScript);assert.equal(r.state,'ready');assert.deepEqual(r.data.kbList,[]);assert.equal(calls[0].method,'POST');assert.ok(calls[0].data.includes('xnm=2026')&&calls[0].data.includes('xqm=3'));
  console.log('PASS official-page reader JS with synthetic HTTPS: primary Study course/exam GETs, whole-semester payload, same-session fetch, cross-year dates, auth failure and legacy form fallback');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
