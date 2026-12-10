package com.sjtu.wananxiaoji;
import android.app.Activity;
import android.os.*;
import android.webkit.WebView;
import org.json.*;
import java.util.UUID;

/** No JS-to-native interface is exposed to the login page. Read is owner-initiated. */
final class CampusPageReader {
    interface Done {void done(JSONObject payload,String error);}
    static void read(Activity activity,WebView web,String source,JSONObject term,Done done){
        String key="__wanan_read_"+UUID.randomUUID().toString().replace("-","");
        Handler handler=new Handler(Looper.getMainLooper());long until=System.currentTimeMillis()+200_000;
        web.evaluateJavascript(CampusPageScript.build(key,source,term),null);
        Runnable poll=new Runnable(){public void run(){
            if(activity.isDestroyed()||activity.isFinishing())return;
            String current=web.getUrl();if(current==null||!(current.startsWith("https://i.sjtu.edu.cn/")||current.startsWith("https://j.sjtu.edu.cn/"))){done.done(null,"读取过程中页面发生跳转，请先完成官方登录再读取。");return;}
            if(System.currentTimeMillis()>until){web.evaluateJavascript("delete window["+JSONObject.quote(key)+"]",null);done.done(null,"这次读取超时，原有记录保留。请稍后重试。");return;}
            web.evaluateJavascript("JSON.stringify(window["+JSONObject.quote(key)+"]||null)",value->{
                if(activity.isDestroyed()||activity.isFinishing())return;
                try{
                    Object decoded=new JSONTokener(value==null?"null":value).nextValue();
                    JSONObject result=decoded instanceof String&&!decoded.equals("null")?new JSONObject((String)decoded):null;
                    if(result==null||result.optString("state").equals("reading")){handler.postDelayed(this,350);return;}
                    web.evaluateJavascript("delete window["+JSONObject.quote(key)+"]",null);
                    if(result.optString("state").equals("ready"))done.done(result.getJSONObject("data"),"");
                    else done.done(null,result.optString("message","当前页面未返回有效数据，原有记录保留。"));
                }catch(Exception invalid){done.done(null,"当前页面返回的数据无法识别，原有记录保留。");}
            });
        }};handler.postDelayed(poll,350);
    }
}
