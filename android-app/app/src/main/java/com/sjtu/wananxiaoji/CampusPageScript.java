package com.sjtu.wananxiaoji;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * Fixed read-only fetch script executed in the official authenticated academic page.
 */
final class CampusPageScript {

    private CampusPageScript() {
    }

    static String build(String key, String source, JSONObject term) {
        boolean isCourses = CampusData.SOURCE_COURSES.equals(CampusData.canonicalSourceId(source));
        JSONObject scriptTerm = new JSONObject();
        try {
            JSONObject norm = CampusData.normalizeTerm(term, System.currentTimeMillis());
            scriptTerm.put("year", norm.optInt("year", 2026));
            scriptTerm.put("semester", CampusData.legacySemesterCode(norm));
        } catch (JSONException ignored) {
            // Fallback empty object
        }
        return "(()=>{const key=" + JSONObject.quote(key)
                + ",term=" + scriptTerm.toString()
                + ",courses=" + isCourses + ";"
                + """
            const study=location.origin==='https://j.sjtu.edu.cn';
            if(!study&&location.origin!=='https://i.sjtu.edu.cn')return;
            window[key]={state:'reading'};
            (async()=>{
              async function request(path,values){
                const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
                try{
                  const options={credentials:'same-origin',redirect:'follow',signal:controller.signal};
                  if(values)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest'},body:new URLSearchParams(values)});
                  const r=await fetch(path,options);
                  if(!r.ok||new URL(r.url,location.href).origin!==location.origin)throw Error('auth');
                  const text=await r.text();if(text.length>4000000)throw Error('size');
                  const data=JSON.parse(text);if(data.success===false||data.errno&&String(data.errno)!=='0')throw Error('auth');return data;
                }finally{clearTimeout(timer);}
              }
              async function get(path){const r=await request(path);if(String(r.errno)!=='0'||r.data===undefined)throw Error('auth');return r.data;}
              let data;
              if(study){
                const info=await get('/app/stu/school/calendar/info');
                const query='?locale=zh&year='+encodeURIComponent(info.year)+'&semester='+encodeURIComponent(info.semester);
                data={_study:true,info};
                if(courses){
                  const [rows,calendar]=await Promise.all([get('/app/stu/lesson/listBySemester'+query),get('/app/stu/school/semester/calendar')]);
                  if(!Array.isArray(rows)||!Array.isArray(calendar))throw Error('shape');Object.assign(data,{rows,calendar});
                }else{
                  data.rows=await get('/app/stu/exam/semester/list'+query);
                  if(!data.rows||Array.isArray(data.rows)||typeof data.rows!=='object')throw Error('shape');
                }
              }else if(courses){
                data=await request('/kbcx/xskbcx_cxXsgrkb.html?gnmkdm=N2151',{xnm:String(term.year),xqm:String(term.semester),kzlx:'ck',xsdm:''});
                if(!Array.isArray(data.kbList))throw Error('shape');
              }else{
                data={items:[],partial:false};
                for(let page=1;page<=10;page++){
                  const batch=await request('/kwgl/kscx_cxXsksxxIndex.html?doType=query&gnmkdm=N358105',{xnm:String(term.year),xqm:String(term.semester),_search:'false','queryModel.showCount':'100','queryModel.currentPage':String(page),'queryModel.sortName':'','queryModel.sortOrder':'asc',time:'5'});
                  if(!Array.isArray(batch.items))throw Error('shape');data.items.push(...batch.items);
                  if(batch.items.length<100||Number(batch.totalPage)>0&&page>=Number(batch.totalPage))break;
                  if(page===10)data.partial=true;
                }
              }
              window[key]={state:'ready',data};
            })().catch(()=>{window[key]={state:'error',message:'当前网页登录尚未完成，或数据结构有变化。请确认已看到自己的课表/考试，再试一次。原有记录保留。'};});
            })();
            """;
    }
}
