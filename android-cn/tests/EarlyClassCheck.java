package com.sjtu.wananxiaoji;
import org.json.*;
import java.time.*;
import java.util.*;
public class EarlyClassCheck {
    static int checks;
    static void check(boolean b,String label){checks++;if(!b)throw new AssertionError(label);}
    static JSONObject event(String id,String start){return new JSONObject().put("id",id).put("kind","class").put("origin","courses").put("startsAt",start).put("status","active").put("timeConfirmed",true).put("title",id);}
    public static void main(String[] args)throws Exception{
        JSONObject early=event("early","2026-12-09T00:00:00Z").put("termKey","2026-3").put("completed",true).put("scheduledToday",true),later=event("later","2026-12-09T00:55:00Z"),exam=event("exam","2026-12-09T01:00:00Z").put("kind","exam").put("origin","exams");
        JSONObject root=new JSONObject().put("profile",new JSONObject().put("windDownTime","23:00").put("targetBedtime","23:30")).put("ddlItems",new JSONArray()).put("campusEvents",new JSONArray().put(early).put(later).put(exam))
          .put("campusCoursePatterns",new JSONArray().put(new JSONObject().put("periods","1-2")).put(new JSONObject().put("periods","3-4")));
        check(EarlyClasses.normalize(root),"Migrate old full timetable");
        check(root.getJSONArray("campusEvents").length()==2&&root.getJSONArray("campusCoursePatterns").length()==1,"Only early8 retained alongside noncourse data");
        check(!early.has("completed")&&!early.has("scheduledToday"),"Course no longer carries task completion or arrangement");
        check(!EarlyClasses.normalize(root),"Migration is idempotent");
        LocalDate night=LocalDate.of(2026,12,8);check(EarlyClasses.tomorrow(root,night)==early,"Previous evening finds tomorrow8");
        check(EarlyClasses.tomorrow(root,night.plusDays(1))==null,"After midnight tomorrow changes");
        for(String flag:new String[]{"hidden","userMuted"}){early.put(flag,true);check(EarlyClasses.tomorrow(root,night)==null,flag+" suppresses hint");early.remove(flag);}
        early.put("status","cancelled");check(EarlyClasses.tomorrow(root,night)==null,"Cancelled class not used");early.put("status","active");
        long now=Instant.parse("2026-12-08T13:00:00Z").toEpochMilli();ZoneId sh=ZoneId.of("Asia/Shanghai");JSONObject options=new JSONObject().put("sleepEnabled",true).put("bedtimeEnabled",true).put("campusEnabled",true);
        List<ReminderPlan.Entry> plan=ReminderPlan.build(root.toString(),options,now,sh,0);
        check(plan.stream().filter(e->e.at<Instant.parse("2026-12-08T16:00:00Z").toEpochMilli()).filter(e->e.kind.equals("winddown")||e.kind.equals("bedtime")).allMatch(e->e.body.contains("明早8:00")),"Existing evening notifications carry early8 context");
        check(plan.stream().noneMatch(e->e.key.contains("campus:early:")),"No separate course-start notification");
        check(ReminderPlan.agenda(root.toString(),now).stream().noneMatch(e->e.optString("id").equals("early")),"No course in schedule widget");
        check(ReminderPlan.build(root.toString(),new JSONObject(),now,sh,0).isEmpty(),"Import never opts user into notifications");
        options.put("earlyClassEnabled",false);check(ReminderPlan.build(root.toString(),options,now,sh,0).stream().noneMatch(e->e.body.contains("明早8:00")),"Early8 copy separately optional");
        CampusData.Batch batch=new CampusData.Batch("courses");batch.termKey="2026-3";batch.events.put(later);
        JSONObject merged=CampusData.merge(root,batch,new JSONObject().put("year",2026).put("semester","3"),now);
        check(merged.getJSONArray("campusEvents").length()==1&&!EarlyClasses.course(merged.getJSONArray("campusEvents").getJSONObject(0)),"Confirmed no early8 removes obsolete early8; preserves exam");
        System.out.println("PASS early8 behavior: "+checks+" assertions; migration, only08:00, previous evening, midnight, mute/cancel, notifications opt-in and no Todo/widget course alarms");
    }
}
