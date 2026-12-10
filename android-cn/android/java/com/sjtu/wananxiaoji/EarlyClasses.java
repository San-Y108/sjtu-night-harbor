package com.sjtu.wananxiaoji;
import org.json.*;
import java.time.*;
import java.util.*;

/** Courses are bedtime context, never tasks. Keep only classes beginning at 08:00 in Shanghai. */
final class EarlyClasses {
    static boolean course(JSONObject e){return "courses".equals(e.optString("origin"))||"class".equals(e.optString("kind"))||"courses".equals(e.optString("campusOrigin"))||e.optString("id").startsWith("course-")||e.optString("id").startsWith("course-pattern-");}
    static boolean eight(JSONObject e){
        try{LocalTime clock=Instant.parse(e.optString("startsAt")).atZone(CampusData.CN).toLocalTime();return clock.getHour()==8&&clock.getMinute()==0;}
        catch(Exception ignored){return false;}
    }
    static boolean firstPeriod(JSONObject p){SortedSet<Integer> n=CampusData.numbers(p.optString("periods"),18);return !n.isEmpty()&&n.first()==1;}
    static void limit(CampusData.Batch batch){
        if(!batch.source.equals("courses"))return;
        for(int i=batch.events.length()-1;i>=0;i--)if(!eight(batch.events.optJSONObject(i)))batch.events.remove(i);
        for(int i=batch.patterns.length()-1;i>=0;i--)if(!firstPeriod(batch.patterns.optJSONObject(i)))batch.patterns.remove(i);
    }
    static boolean normalize(JSONObject root)throws Exception{
        boolean changed=false;JSONArray events=root.optJSONArray("campusEvents");
        if(events!=null){JSONArray keep=new JSONArray();for(int i=0;i<events.length();i++){
            JSONObject e=events.getJSONObject(i);if(course(e)&&!eight(e)){changed=true;continue;}
            if(course(e))for(String k:new String[]{"completed","completedAt","scheduledToday","scheduledForDate"})if(e.has(k)){e.remove(k);changed=true;}
            keep.put(e);
        }if(changed)root.put("campusEvents",keep);}
        JSONArray patterns=root.optJSONArray("campusCoursePatterns");
        if(patterns!=null){JSONArray keep=new JSONArray();for(int i=0;i<patterns.length();i++)if(firstPeriod(patterns.getJSONObject(i)))keep.put(patterns.getJSONObject(i));else changed=true;
            if(keep.length()!=patterns.length())root.put("campusCoursePatterns",keep);
        }
        return changed;
    }
    static JSONObject tomorrow(JSONObject root,LocalDate night){
        JSONArray events=root.optJSONArray("campusEvents");if(events==null)return null;LocalDate next=night.plusDays(1);
        for(int i=0;i<events.length();i++){
            JSONObject e=events.optJSONObject(i);if(e==null||!course(e)||!eight(e)||e.optBoolean("hidden")||e.optBoolean("userMuted")||"cancelled".equals(e.optString("status")))continue;
            try{if(Instant.parse(e.optString("startsAt")).atZone(CampusData.CN).toLocalDate().equals(next))return e;}catch(Exception ignored){}
        }return null;
    }
}
