import type {CampusEvent,SleepAppState} from './types';
import {getShanghaiDateStr} from '@/lib/sleep-metrics';
export function isCourse(event:{kind?:string;origin?:string;campusOrigin?:string;id?:string}){return event.kind==='class'||event.origin==='courses'||event.campusOrigin==='courses'||/^course-(?:pattern-)?/.test(event.id||'');}
export function isEight(event:CampusEvent){
  const ms=Date.parse(event.startsAt||'');if(!Number.isFinite(ms))return false;
  const clock=new Date(ms+8*3_600_000);return clock.getUTCHours()===8&&clock.getUTCMinutes()===0;
}
export function tomorrowEarlyClass(state:SleepAppState,now=new Date()):CampusEvent|undefined{
  const tomorrow=getShanghaiDateStr(new Date(now.getTime()+86_400_000));
  return state.campusEvents?.find(e=>isCourse(e)&&isEight(e)&&!e.hidden&&!e.userMuted&&e.status!=='cancelled'&&getShanghaiDateStr(new Date(e.startsAt!))===tomorrow);
}
