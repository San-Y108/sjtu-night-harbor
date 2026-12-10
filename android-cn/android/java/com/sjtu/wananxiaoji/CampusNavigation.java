package com.sjtu.wananxiaoji;

import java.net.URI;
import java.util.regex.Pattern;

/** Navigation policy shared by the main login window and new-window requests. */
final class CampusNavigation {
    static String https(String raw){
        try{
            URI u=URI.create(raw);String host=u.getHost();
            if(host==null||u.getUserInfo()!=null)return "";
            boolean official=host.equals("sjtu.edu.cn")||host.endsWith(".sjtu.edu.cn")||host.equals("chaoxing.com")||host.endsWith(".chaoxing.com");
            if(!official)return "";
            if(u.getScheme().equalsIgnoreCase("https")&&(u.getPort()==-1||u.getPort()==443))return raw;
            // The academic service can return an HTTP Location. Upgrade before any request is sent.
            if(u.getScheme().equalsIgnoreCase("http")&&(u.getPort()==-1||u.getPort()==80)&&official)return "https://"+host+(u.getRawPath()==null?"":u.getRawPath())+(u.getRawQuery()==null?"":"?"+u.getRawQuery())+(u.getRawFragment()==null?"":"#"+u.getRawFragment());
        }catch(Exception ignored){}
        return "";
    }
    static boolean appLogin(String current,String target){
        try{
            URI page=URI.create(current),app=URI.create(target);
            return "https".equals(page.getScheme())&&"jaccount.sjtu.edu.cn".equals(page.getHost())
                    &&"jaccount".equals(app.getScheme())&&"login".equals(app.getHost())&&app.getUserInfo()==null&&app.getPort()==-1
                    &&app.getRawQuery()!=null&&Pattern.compile("(?:^|&)uuid=[a-zA-Z0-9-]{20,80}(?:&|$)").matcher(app.getRawQuery()).find();
        }catch(Exception invalid){return false;}
    }
}
