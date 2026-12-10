package com.sjtu.wananxiaoji;

import java.net.URI;

/**
 * Explicit read-only DOM snapshot script for official Chaoxing assignment list pages.
 * Never reads password/login inputs.
 */
final class ChaoxingPageScript {

    private ChaoxingPageScript() {
    }

    static boolean listUrl(String raw) {
        if (raw == null || raw.isEmpty()) {
            return false;
        }
        try {
            URI u = URI.create(raw);
            if (!"https".equalsIgnoreCase(u.getScheme())
                    || u.getRawUserInfo() != null
                    || (u.getPort() != -1 && u.getPort() != 443)) {
                return false;
            }
            String h = NativeHttp.normalizeHost(u.getHost());
            String p = u.getPath() == null ? "" : u.getPath();
            return ("mooc1.chaoxing.com".equals(h) || "mooc1-api.chaoxing.com".equals(h))
                    && ("/mooc-ans/mooc2/work/all-task".equals(p)
                            || "/work/stu-work".equals(p)
                            || "/mooc2/work/list".equals(p)
                            || "/mooc-ans/mooc2/work/list".equals(p));
        } catch (Exception e) {
            return false;
        }
    }

    static String build() {
        return "(function(){try{"
                + "var rows=Array.from(document.querySelectorAll('li[data]')).filter(function(n){return /(?:work|task)/i.test(n.getAttribute('data')||'');});"
                + "if(rows.length>1000)throw Error('当前列表过长，请分次加载');"
                + "var box=document.createElement('ul');"
                + "rows.forEach(function(n){"
                + "var li=document.createElement('li');"
                + "['data','data1'].forEach(function(k){if(n.hasAttribute(k))li.setAttribute(k,n.getAttribute(k));});"
                + "li.setAttribute('onclick','goTask(this)');"
                + "var parts=Array.from(n.querySelectorAll('p,span'));"
                + "if(!parts.length)parts=[n];"
                + "parts.forEach(function(p,i){var child=document.createElement(i===0?'p':'span');child.textContent=(p.textContent||'').slice(0,2000);li.appendChild(child);});"
                + "box.appendChild(li);"
                + "});"
                + "if(!rows.length){var text=(document.body.innerText||'');if(/暂无作业|没有作业/.test(text))box.textContent='暂无作业';else throw Error('当前页面还没有可识别的作业列表，请等待加载完成后再读取');}"
                + "var html=box.outerHTML;"
                + "if(html.length>2000000)throw Error('当前列表过长，请分次加载');"
                + "return JSON.stringify({html:html});"
                + "}catch(e){return JSON.stringify({error:e.message||'当前列表读取失败'});}})()";
    }
}
