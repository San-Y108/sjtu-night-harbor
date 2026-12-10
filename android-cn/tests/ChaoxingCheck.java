package com.sjtu.wananxiaoji;
import org.json.*;
import java.net.*;
import java.nio.file.*;
import java.util.*;
public class ChaoxingCheck {
    static int checks;static void check(boolean b,String label){checks++;if(!b)throw new AssertionError(label);}
    public static void main(String[] args)throws Exception{
        String raw="http://mooc1.chaoxing.com/mooc-ans/mooc2/work/task?courseId=123&classId=456&workId=789&enc=plus%2Bsignature";
        check(ChaoxingData.link(raw).endsWith("enc=plus%2Bsignature"),"Raw signed query never double decoded");
        check(ChaoxingData.link(URLEncoder.encode(raw,"UTF-8")).equals(raw.replace("http:","https:")),"Fully encoded data links upgraded to https");
        String html="<li onclick='goTask(this);' data='"+raw.replace("&","&amp;")+"'><p>合成作业</p><p class='status fl'>已批阅</p><span>截止时间 2026-12-20 23:59</span></li>";
        CampusData.Batch b=ChaoxingData.fromListHtml(html);check(b.ddls.length()==1&&b.ddls.getJSONObject(0).optBoolean("completed"),"Direct official list imports reviewed status");
        check(b.ddls.getJSONObject(0).optString("sourceCourseId").equals("123:456"),"Own list retains stable course/class identity");
        check(b.partial&&b.successfulCourses.isEmpty()&&!b.ddls.toString().contains("signature")&&!b.ddls.toString().contains("readUrl"),"Partial page import never marks unseen tasks missing or persists signed links");
        check(b.ddls.getJSONObject(0).optString("dueAt").equals("2026-12-20T15:59:00Z"),"Absolute deadline from actual list row");
        check(ChaoxingData.courses("<a href='/visit/stucoursemiddle?courseid=123&amp;clazzid=456&amp;cpi=7'><span class='course-name' title='合成课程'>name</span></a>").get(0).optString("title").equals("合成课程"),"Desktop list course names and entities");
        check(ChaoxingData.courses("<li onclick=\"go('/visit/stucoursemiddle?courseid=123&clazzid=456&cpi=7')\"><span class='course-name' title='内联课程'>内联课程</span></li>").get(0).optString("title").equals("内联课程"),"Desktop onclick links supported without an anchor");
        boolean denied=false;try{ChaoxingData.courses("<form id=\"loginForm\">用户登录</form>");}catch(Exception e){denied=true;}check(denied,"Login HTML never accepted as courses");
        denied=false;try{ChaoxingData.fromListHtml("<title>官方首页</title>");}catch(Exception e){denied=true;}check(denied,"Homepage not accepted as empty assignments");
        check(ChaoxingPageScript.listUrl("https://mooc1-api.chaoxing.com/mooc-ans/mooc2/work/all-task"),"Official task list fallback allowed");
        check(!ChaoxingPageScript.listUrl("https://passport2.chaoxing.com/login")&&!ChaoxingPageScript.listUrl("https://mooc1-api.chaoxing.com.evil.example/work/stu-work"),"No login form or deceptive host DOM read");
        JSONObject paths=new JSONObject().put("mooc1.chaoxing.com",new JSONObject().put("/","root=fixture; sid=old").put("/work/","root=fixture; sid=path-old; removed=stale"));
        CampusCookies jar=new CampusCookies(new JSONObject().put("mooc1.chaoxing.com","root=fixture; sid=old").put("_pathCookies",paths));URI uri=URI.create("https://mooc1.chaoxing.com/work/list");
        check(jar.header(uri).contains("sid=path-old")&&!jar.header(URI.create("https://mooc1.chaoxing.com/visit/")).contains("path-old"),"Browser path-scoped session preserved");
        jar.receive(uri,Map.of("Set-Cookie",List.of("sid=new; Path=/work/; Secure; HttpOnly","removed=; Path=/work/; Max-Age=0","cross=bad; Domain=evil.example; Path=/")));
        check(jar.header(uri).contains("sid=new")&&!jar.header(uri).contains("path-old")&&!jar.header(uri).contains("removed="),"Renewed session and cookie expiry applied");
        check(!jar.header(URI.create("https://i.sjtu.edu.cn/work/list")).contains("sid")&&!jar.header(uri).contains("cross="),"Cookie domain boundary enforced");
        check(new CampusCookies(jar.snapshot()).header(uri).contains("sid=new"),"Refreshed session snapshot survives next read");
        if(args.length>0)Files.writeString(Path.of(args[0]),ChaoxingPageScript.build());
        System.out.println("PASS Chaoxing parsers/cookies: "+checks+" assertions; signed queries, reviewed status, current-page partial import, login/host boundaries, path cookies, renewal/expiry and persisted session");
    }
}
