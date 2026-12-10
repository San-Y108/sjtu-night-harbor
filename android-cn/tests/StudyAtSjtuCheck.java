package com.sjtu.wananxiaoji;
import org.json.*;
import java.time.*;
public class StudyAtSjtuCheck {
    static int count;
    static void check(boolean b,String text){count++;if(!b)throw new AssertionError(text);}
    static JSONObject day(String date,int week,int weekday){return new JSONObject().put("day",date).put("week",String.valueOf(week)).put("weekDay",String.valueOf(weekday)).put("year","2026-2027").put("semester","1").put("startDay","2026-09-07");}
    static JSONObject lesson(String id,String time,String suffix,int first,int last){return new JSONObject().put("name","合成课程").put("jxbId",id).put("lessonClassCode","synthetic").put("time",time).put("day","1").put("duration",new JSONArray().put(String.valueOf(first)).put(String.valueOf(last))).put("suffix",suffix.isEmpty()?new JSONArray():new JSONArray().put(suffix)).put("address","合成教室");}
    static JSONObject payload(JSONArray rows){
        JSONArray calendar=new JSONArray().put(day("2026-09-07",0,1));
        for(int w=1;w<=16;w++)for(int d=1;d<=7;d++)calendar.put(day(LocalDate.of(2026,9,14).plusWeeks(w-1).plusDays(d-1).toString(),w,d));
        return new JSONObject().put("_study",true).put("info",new JSONObject().put("year","2026-2027").put("semester","1")).put("rows",rows).put("calendar",calendar);
    }
    public static void main(String[] args)throws Exception {
        CampusData.Batch b=StudyAtSjtu.parse("courses",payload(new JSONArray().put(lesson("c1","1-16周","",1,2))),new JSONObject());
        check(b.patterns.length()==1&&b.events.length()==16,"Whole-semester course expansion");
        check(b.term.getString("weekOneMonday").equals("2026-09-14"),"Week zero startDay cannot shift all classes by seven days");
        check(b.events.getJSONObject(0).getString("startsAt").equals("2026-09-14T00:00:00Z"),"Uses explicit first teaching week");
        JSONObject p=payload(new JSONArray().put(lesson("c2","5周,9周,13-15周","单周",11,14)));
        b=StudyAtSjtu.parse("courses",p,new JSONObject());
        check(b.events.length()==4,"Semester suffix odd-week applies to compressed ranges");
        check(!b.events.getJSONObject(0).optBoolean("timeConfirmed")&&!b.events.getJSONObject(0).has("endsAt"),"Display-only period14 compression cannot invent a precise end time");
        JSONArray cal=p.getJSONArray("calendar");for(int i=0;i<cal.length();i++)if(cal.getJSONObject(i).optInt("week")==13&&cal.getJSONObject(i).optInt("weekDay")==1)cal.getJSONObject(i).put("day","2026-12-08");
        b=StudyAtSjtu.parse("courses",p,new JSONObject());
        boolean found=false;for(int i=0;i<b.events.length();i++)if(b.events.getJSONObject(i).optString("date").equals("2026-12-08"))found=true;
        check(found,"Explicit school calendar day overrides arithmetic date");
        JSONObject exam=new JSONObject().put("name","合成期末考试").put("address","合成考场").put("day","2027-01-13").put("startTime","10:30").put("endTime","12:30");
        JSONObject info=new JSONObject().put("year","2026-2027").put("semester","1");
        CampusData.Batch exams=StudyAtSjtu.parse("exams",new JSONObject().put("info",info).put("rows",new JSONObject().put("期末考试",new JSONArray().put(exam))),new JSONObject());
        check(exams.events.getJSONObject(0).getString("startsAt").equals("2027-01-13T02:30:00Z"),"Cross-year exam uses full source date");
        check(exams.events.getJSONObject(0).getString("endsAt").equals("2027-01-13T04:30:00Z"),"Exam end time retained");
        check(exams.termKey.equals("2026-3"),"Study semester1 maps to compatible local fall term3");
        b=StudyAtSjtu.parse("courses",payload(new JSONArray().put(lesson("early","1-16周","",1,2))),new JSONObject());
        JSONObject state=CampusData.merge(new JSONObject().put("profile",new JSONObject()).put("ddlItems",new JSONArray()),b,new JSONObject(),System.currentTimeMillis());
        check(state.getJSONObject("campusTerm").getString("dateSource").equals("study-calendar"),"Official calendar provenance persisted");
        String id=b.events.getJSONObject(0).getString("id");state=CampusData.changeItem(state,id,"delete",System.currentTimeMillis());state=CampusData.merge(state,b,new JSONObject(),System.currentTimeMillis());
        boolean hidden=false;for(int i=0;i<state.getJSONArray("campusEvents").length();i++){JSONObject e=state.getJSONArray("campusEvents").getJSONObject(i);if(e.optString("id").equals(id))hidden=e.optBoolean("hidden");}
        check(hidden,"Official-source resync respects local deletion");
        boolean denied=false;try{StudyAtSjtu.envelope("{\"errno\":\"10002\",\"data\":[]}");}catch(Exception e){denied=true;}check(denied,"Signed-in HTML or business auth denial is never success");
        check(StudyAtSjtu.envelope("{\"errno\":\"0\",\"data\":[]}").has("data"),"String zero errno from actual API supported");
        System.out.println("PASS Study at SJTU adapter: "+count+" assertions; observed live schema, week0, odd-week suffix, official calendar dates, unknown period14 guard, cross-year exams and local reconciliation");
    }
}
