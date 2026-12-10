import type {AppDdlItem} from './types';
type Item=Partial<AppDdlItem>;
export function examWeekEnabled(){return typeof window==='undefined'||(window as any).WananNative?.examWeekReminderEnabled?.()!==false;}
export const imported=(e:Item)=>e.source==='chaoxing'||e.origin==='exams'||e.origin==='venues'||e.kind==='exam'||e.kind==='reservation';
export const ranged=(e:Item)=>e.kind==='exam'||e.kind==='reservation';
export function needsReview(e:Item){
  if(!imported(e))return false;
  const a=Date.parse(ranged(e)?e.startsAt||'':e.dueAt||''),z=Date.parse(e.endsAt||'');
  return !e.title?.trim()||['作业','考试','预约','场馆预约','名称未读取'].includes(e.title.trim())||/^[\d\s:年月日./-]+$/.test(e.title)||!Number.isFinite(a)||(ranged(e)&&(!Number.isFinite(z)||z<=a))||!e.reviewedAt||!e.reviewSource||e.reviewSource!==e.reviewedSource;
}
export function localClock(iso?:string){const n=Date.parse(iso||'');return Number.isFinite(n)?new Date(n+8*3600000).toISOString().slice(0,16):'';}
export function fullTime(iso?:string){return localClock(iso).replace('T',' ');}
export function importedTime(e:Item){
  if(ranged(e))return (e.kind==='exam'?'考试时间：':'预约时间：')+(e.startsAt?fullTime(e.startsAt):e.eventDate?e.eventDate+'（开始时间缺失）':'完整日期与开始时间缺失')+(e.endsAt?' — '+(localClock(e.endsAt).slice(0,10)===localClock(e.startsAt).slice(0,10)?localClock(e.endsAt).slice(11):fullTime(e.endsAt)):'（结束时间缺失）');
  return '截止时间：'+(e.dueAt?fullTime(e.dueAt):'来源未提供完整日期与时间');
}
export function itemLabel(e:Item){return e.kind==='exam'?'考试':e.kind==='reservation'?'预约':e.source==='chaoxing'?'作业':'';}
export function displayTitle(e:Item){return e.title?.trim()||`${itemLabel(e)||'校园事项'}名称未读取，请核对` ;}
