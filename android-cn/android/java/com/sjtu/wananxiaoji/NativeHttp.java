package com.sjtu.wananxiaoji;

import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import javax.net.ssl.HttpsURLConnection;

final class NativeHttp {
    static String read(InputStream input,int maximum) throws Exception {
        ByteArrayOutputStream result=new ByteArrayOutputStream();
        byte[] buffer=new byte[8192];
        for(int n;(n=input.read(buffer))!=-1;){
            if(result.size()+n>maximum)throw new IllegalArgumentException("Response too large");
            result.write(buffer,0,n);
        }
        return new String(result.toByteArray(),StandardCharsets.UTF_8);
    }

    static URI publicHttps(String raw) throws Exception {
        URI uri=new URI(raw);
        String host=uri.getHost();
        if(!"https".equalsIgnoreCase(uri.getScheme())||host==null||uri.getRawUserInfo()!=null||uri.getFragment()!=null||(uri.getPort()!=-1&&uri.getPort()!=443))
            throw new SecurityException("HTTPS required");
        for(InetAddress address:InetAddress.getAllByName(host)){
            if(address.isAnyLocalAddress()||address.isLoopbackAddress()||address.isLinkLocalAddress()||address.isSiteLocalAddress()||address.isMulticastAddress())
                throw new SecurityException("Public service required");
        }
        return uri;
    }

    static JSONObject perform(String target,String method,String rawHeaders,String body,String state) throws Exception {
        URI uri=publicHttps(target);
        String host=uri.getHost();
        boolean campus="oc.sjtu.edu.cn".equals(host), notification="ntfy.sh".equals(host);
        if(!campus&&!notification){
            JSONObject records=new JSONObject(state);
            String configured=records.getJSONObject("profile").getJSONObject("pushChannels").optString("barkUrl");
            URI allowed=publicHttps(configured);
            if(!allowed.getHost().equals(host)||!uri.getPath().startsWith(allowed.getPath().replaceAll("/+$","")+"/"))throw new SecurityException("Unknown service");
        }
        if(!"GET".equals(method)&&!("POST".equals(method)&&notification))throw new SecurityException("Unsupported operation");
        HttpsURLConnection connection=(HttpsURLConnection)uri.toURL().openConnection();
        connection.setInstanceFollowRedirects(false);connection.setRequestMethod(method);connection.setConnectTimeout(9000);connection.setReadTimeout(12000);
        JSONObject headers=new JSONObject(rawHeaders);
        for(Iterator<String> keys=headers.keys();keys.hasNext();){
            String key=keys.next();
            if("accept".equalsIgnoreCase(key)||"content-type".equalsIgnoreCase(key)||notification&&("title".equalsIgnoreCase(key)||"tags".equalsIgnoreCase(key))
                    ||campus&&"authorization".equalsIgnoreCase(key))connection.setRequestProperty(key,headers.getString(key));
        }
        try{
            if("POST".equals(method)){
                connection.setDoOutput(true);connection.getOutputStream().write(body.getBytes(StandardCharsets.UTF_8));
            }
            int code=connection.getResponseCode();
            JSONObject result=new JSONObject().put("status",code);
            JSONObject responseHeaders=new JSONObject();
            for(String name:new String[]{"Link","Content-Type"})if(connection.getHeaderField(name)!=null)responseHeaders.put(name,connection.getHeaderField(name));
            result.put("headers",responseHeaders);
            InputStream in=code<400?connection.getInputStream():connection.getErrorStream();
            try(InputStream input=in){result.put("body",input==null?"":read(input,4_000_000));}
            return result;
        }finally{connection.disconnect();}
    }
}
