package com.sjtu.wananxiaoji;
import org.json.JSONObject;
import java.nio.file.*;
public class CampusNavigationCheck {
    static int assertions;
    static void check(boolean b,String label){assertions++;if(!b)throw new AssertionError(label);}
    public static void main(String[] args)throws Exception {
        check(CampusNavigation.https("http://i.sjtu.edu.cn:80/index?ticket=%2Fab%3D&x=1#t").equals("https://i.sjtu.edu.cn/index?ticket=%2Fab%3D&x=1#t"),"Upgrade without corrupting encoded callback parameters");
        check(CampusNavigation.https("http://i.chaoxing.com/?enc=%2Fabc").equals("https://i.chaoxing.com/?enc=%2Fabc"),"Chaoxing post-login HTTP redirect upgraded");
        check(CampusNavigation.https("https://j.sjtu.edu.cn/app/ui/exam").equals("https://j.sjtu.edu.cn/app/ui/exam"),"User supplied Study at SJTU route allowed");
        check(CampusNavigation.https("https://my.sjtu.edu.cn/ui/app/").equals("https://my.sjtu.edu.cn/ui/app/"),"Official portal allowed");
        check(CampusNavigation.https("https://i.sjtu.edu.cn.evil.example/").isEmpty(),"Deceptive host blocked");
        check(CampusNavigation.https("https://user@i.sjtu.edu.cn/").isEmpty(),"Credentials in URL blocked");
        check(CampusNavigation.https("http://evil.example/").isEmpty()&&CampusNavigation.https("http://i.sjtu.edu.cn:8080/").isEmpty(),"Never enable arbitrary cleartext");
        String link="jaccount://login?uuid=820ccfb6-7553-47f5-83a1-aabf32cfc11e";
        check(CampusNavigation.appLogin("https://jaccount.sjtu.edu.cn/jaccount/jalogin",link),"Observed official app confirmation link");
        check(!CampusNavigation.appLogin("https://my.sjtu.edu.cn/",link),"Only the authentication origin can launch app login");
        check(!CampusNavigation.appLogin("https://jaccount.sjtu.edu.cn/","intent://anything"),"Arbitrary intents blocked");
        check(!CampusNavigation.appLogin("https://jaccount.sjtu.edu.cn/","jaccount://delete?uuid=820ccfb6-7553-47f5-83a1-aabf32cfc11e"),"App routes other than login blocked");
        if(args.length>0){JSONObject term=new JSONObject().put("year",2026).put("semester","3");Files.writeString(Path.of(args[0]),CampusPageScript.build("fixture_read", "courses",term));Files.writeString(Path.of(args[0]+".exams"),CampusPageScript.build("fixture_read","exams",term));}
        System.out.println("PASS official navigation policy: "+assertions+" assertions, including encoded callback preservation and app login origin boundary");
    }
}
