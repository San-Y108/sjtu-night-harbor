package com.sjtu.wananxiaoji;
import android.content.SharedPreferences;
import java.io.*;
import java.lang.reflect.*;
import java.net.*;
import java.security.cert.Certificate;
import java.util.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

public class CloudFlowCheck {
    static String remote,version="v1";
    static boolean race,noEtag;
    static int getCode=200,writes;
    static JSONObject credentials=new JSONObject().put("account","fixture@example.com").put("password","fixture-app-password");
    static void check(boolean condition){if(!condition)throw new AssertionError("Cloud consistency check failed");}
    static SharedPreferences prefs(Map<String,Object> values){
        Object editor=java.lang.reflect.Proxy.newProxyInstance(CloudFlowCheck.class.getClassLoader(),new Class[]{SharedPreferences.Editor.class},(proxy,method,args)->{
            if(method.getName().equals("putString")||method.getName().equals("putLong")){values.put((String)args[0],args[1]);return proxy;}
            if(method.getName().equals("remove")){values.remove(args[0]);return proxy;}
            if(method.getName().equals("commit"))return true;
            if(method.getReturnType()==SharedPreferences.Editor.class)return proxy;
            return null;
        });
        return (SharedPreferences)java.lang.reflect.Proxy.newProxyInstance(CloudFlowCheck.class.getClassLoader(),new Class[]{SharedPreferences.class},(proxy,method,args)->{
            switch(method.getName()){
                case "getString":case "getLong":return values.getOrDefault(args[0],args[1]);
                case "edit":return editor;
                case "toString":return "synthetic-memory";
                case "hashCode":return System.identityHashCode(proxy);
                case "equals":return proxy==args[0];
                default:return null;
            }
        });
    }
    static String document(String text){
        return new JSONObject().put("profile",new JSONObject().put("displayName",text)).put("tonightPlan",new JSONObject())
                .put("latestWakeEvent",new JSONObject()).put("calendarDays",new org.json.JSONArray())
                .put("ddlItems",new org.json.JSONArray()).put("reasonPresets",new org.json.JSONArray()).toString();
    }
    static void sync(CloudConnection cloud)throws Exception{
        Method method=CloudConnection.class.getDeclaredMethod("reconcile",JSONObject.class,boolean.class);method.setAccessible(true);method.invoke(cloud,credentials,false);
    }
    static class Connection extends HttpsURLConnection {
        final ByteArrayOutputStream payload=new ByteArrayOutputStream();
        Connection(URL url){super(url);}
        public void connect(){}public void disconnect(){}public boolean usingProxy(){return false;}
        public String getCipherSuite(){return "fixture";}public Certificate[] getLocalCertificates(){return null;}
        public Certificate[] getServerCertificates(){return null;}
        public OutputStream getOutputStream(){return payload;}
        public InputStream getInputStream(){return new ByteArrayInputStream((remote==null?"":remote).getBytes(java.nio.charset.StandardCharsets.UTF_8));}
        public String getHeaderField(String name){return name.equals("ETag")&&!noEtag?version:null;}
        public int getResponseCode(){
            if("GET".equals(method))return getCode==200&&remote==null?404:getCode;
            if(race){version="someone-else";remote=document("other device");race=false;}
            if("*".equals(getRequestProperty("If-None-Match"))&&remote!=null)return 412;
            if(getRequestProperty("If-Match")!=null&&!version.equals(getRequestProperty("If-Match")))return 412;
            remote=payload.toString(java.nio.charset.StandardCharsets.UTF_8);version="v"+(++writes+1);return 201;
        }
    }
    public static void main(String[] args)throws Exception{
        URL.setURLStreamHandlerFactory(protocol->protocol.equals("https")?new URLStreamHandler(){protected URLConnection openConnection(URL url){return new Connection(url);}}:null);
        Map<String,Object> phone=new HashMap<>();phone.put("records",document("phone one"));
        CloudConnection first=new CloudConnection(null,prefs(phone),null,null,()->{});
        sync(first);check(remote.equals(phone.get("records")));check(writes==1);
        phone.put("records",document("phone change"));sync(first);check(remote.equals(phone.get("records")));check(writes==2);
        Map<String,Object> second=new HashMap<>();second.put("records","");
        CloudConnection replacement=new CloudConnection(null,prefs(second),null,null,()->{});sync(replacement);
        check(remote.equals(second.get("records")));check(writes==2);
        String cloudChange=document("cloud edit");remote=cloudChange;version="cloud-v2";phone.put("records",document("different local edit"));
        String local=(String)phone.get("records");sync(first);check(remote.equals(cloudChange));check(local.equals(phone.get("records")));check(writes==2);
        Map<String,Object> racing=new HashMap<>();racing.put("records","");
        CloudConnection racer=new CloudConnection(null,prefs(racing),null,null,()->{});sync(racer);
        racing.put("records",document("racing local edit"));race=true;sync(racer);check(remote.equals(document("other device")));check(writes==2);
        String saved=(String)racing.get("records");getCode=401;sync(racer);check(saved.equals(racing.get("records")));check(writes==2);
        getCode=200;
        Map<String,Object> missing=new HashMap<>();missing.put("records","");
        CloudConnection noVersion=new CloudConnection(null,prefs(missing),null,null,()->{});sync(noVersion);
        missing.put("records",document("new local edit"));noEtag=true;
        String server=remote;sync(noVersion);check(remote.equals(server));check(writes==2);
        System.out.println("PASS cloud create/update, conditional writes, second-device restore, divergence preservation, concurrent-write rejection, missing ETag and denied-account preservation");
    }
}
