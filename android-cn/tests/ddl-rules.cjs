const assert=require("node:assert/strict");
const path=require("node:path");
const fs=require("node:fs");
const os=require("node:os");
const esbuild=require("../web/node_modules/esbuild");
const directory=fs.mkdtempSync(path.join(os.tmpdir(),"wanan-rules-"));
try {
  const source=path.resolve(__dirname,"../web/src");
  esbuild.buildSync({entryPoints:[source+"/native/store.ts",source+"/lib/sleep-app/ddl-sections.ts",source+"/lib/sleep-app/copy-engine.ts",source+"/lib/sleep-app/campus-todos.ts",source+"/lib/sleep-app/early-classes.ts"],
    bundle:true,platform:"node",outdir:directory,outbase:source,format:"cjs",alias:{"@":source}});
  const {groupDdlItems}=require(directory+"/lib/sleep-app/ddl-sections.js");
  const {formatDueRelativeLabel}=require(directory+"/lib/sleep-app/copy-engine.js");
  const {rollStateToTodayIfNeeded}=require(directory+"/native/store.js");
  const now=new Date("2026-12-08T21:00:00+08:00");
  const task=(id,dueAt,completed=false)=>({id,title:id,dueAt,completed,completedAt:null,scheduledToday:false});
  const items=[task("old","2026-12-01T21:00:00+08:00"),task("near","2026-12-09T21:00:00+08:00"),task("far","2027-01-01T21:00:00+08:00"),task("done","2026-12-08T22:00:00+08:00",true),task("earlier-today","2026-12-08T20:00:00+08:00")];
  const groups=groupDdlItems(items,now);
  assert.deepEqual(groups.map(g=>g.key),["twoDays","later","previous","completed"]);
  assert.deepEqual(groups.find(g=>g.key==="previous").items.map(t=>t.id),["earlier-today","old"]);
  assert.equal(groups.at(-1).items[0].id,"done");
  assert.equal(formatDueRelativeLabel(items[0].dueAt,now),"12-01 21:00");
  const scheduled={...items[1],scheduledToday:true};
  const state={tonightPlan:{date:"2026-12-07"},calendarDays:[],reasonPresets:[],ddlItems:[scheduled],tonightCapsule:null,pendingMorningCapsule:null};
  const next=rollStateToTodayIfNeeded(state,now);
  assert.equal(next.ddlItems[0].scheduledToday,false);
  assert.equal(next.ddlItems[0].dueAt,scheduled.dueAt);
  assert.equal(scheduled.scheduledToday,true);
  const {displayTodos}=require(directory+"/lib/sleep-app/campus-todos.js");
  const unified=displayTodos({...state,ddlItems:[...items, {...items[0],id:"hidden-work",hidden:true}],campusTerm:{year:2026,semester:"3",confirmed:true},campusEvents:[
    {id:"lesson",title:"合成考试",kind:"exam",reviewSource:"fixture",reviewedSource:"fixture",reviewedAt:"2026-12-08T00:00:00Z",status:"active",timeConfirmed:true,startsAt:"2026-12-08T12:00:00Z",endsAt:"2026-12-08T14:00:00Z",scheduledToday:true,scheduledForDate:"2026-12-08"},
    {id:"ended",title:"已结束课程",status:"active",endsAt:"2026-12-07T14:00:00Z"},
    {id:"cancelled",title:"取消预约",status:"cancelled"},
    {id:"deleted",title:"已删除考试",status:"active",hidden:true}
  ]},now);
  assert.equal(unified.length,items.length+1);
  assert.equal(unified.find(i=>i.id==="lesson").scheduledToday,true);
  assert.ok(groupDdlItems(unified,now).find(g=>g.key==="today").items.some(i=>i.id==="lesson"));
  assert.equal(displayTodos({...state,ddlItems:[],campusEvents:[],campusTerm:{year:2026,semester:"3",confirmed:false},campusCoursePatterns:[{id:"week",title:"周次课程",termKey:"2026-3",weekday:1,weeks:"1-16",periods:"1-2"}]},now).length,0);
  const undated=displayTodos({...state,ddlItems:[],campusEvents:[
    {id:"old-clock-unknown",title:"旧未知节次课",status:"active",date:"2026-12-07",timeConfirmed:false},
    {id:"next-clock-unknown",title:"未来未知节次课",status:"active",date:"2026-12-09",timeConfirmed:false}
  ]},now);
  assert.equal(undated.length,1);assert.equal(undated[0].eventDate,"2026-12-09");assert.equal(undated[0].dueAt,"");
  assert.equal(groupDdlItems(undated,now)[0].key,"twoDays");
  const {tomorrowEarlyClass}=require(directory+"/lib/sleep-app/early-classes.js");
  const early={id:"early",title:"早八",origin:"courses",kind:"class",status:"active",startsAt:"2026-12-09T00:00:00Z"};
  const earlyState={...state,ddlItems:[],campusEvents:[early,{...early,id:"nine",startsAt:"2026-12-09T00:55:00Z"}]};
  assert.deepEqual(displayTodos(earlyState,now),[]);
  assert.equal(tomorrowEarlyClass(earlyState,now).id,"early");
  for(const value of [{hidden:true},{userMuted:true},{status:"cancelled"},{startsAt:"2026-12-08T00:00:00Z"},{startsAt:"2026-12-09T00:55:00Z"}])assert.equal(tomorrowEarlyClass({...earlyState,campusEvents:[{...early,...value}]},now),undefined);
  assert.equal(tomorrowEarlyClass(earlyState,new Date("2026-12-09T00:00:00+08:00")),undefined);
  const {buildDdlProactivePrompt}=require(directory+"/lib/sleep-app/copy-engine.js");
  const pendingCx={...items[1],source:'chaoxing',reviewSource:'v'};
  assert.equal(buildDdlProactivePrompt([pendingCx],now).hasUrgent,false);
  assert.equal(groupDdlItems([pendingCx],now)[0].key,'review');
  assert.equal(buildDdlProactivePrompt([{...pendingCx,reviewedSource:'v',reviewedAt:now.toISOString()}],now).hasUrgent,true);
  assert.equal(displayTodos({...state,ddlItems:[{...items[1],id:'course-old'}]},now).length,0);
  console.log("PASS future-only ranges, prior unfinished separation, completed at bottom, honest dates and next-day planning reset without deadline mutation; unified campus list, ongoing events and tombstone filtering");
} finally {fs.rmSync(directory,{recursive:true,force:true});}
