import {api,hasToken,needsReauth} from './api';
const DB='kinetic-cut-offline';let running=null;
function database(){return new Promise((resolve,reject)=>{const request=indexedDB.open(DB,1);request.onupgradeneeded=()=>request.result.createObjectStore('meals',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
async function run(mode,action){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('meals',mode);const request=action(tx.objectStore('meals'));let result;request.onsuccess=()=>{result=request.result};tx.oncomplete=()=>{db.close();resolve(result)};tx.onerror=()=>{db.close();reject(tx.error)};tx.onabort=()=>{db.close();reject(tx.error||new Error('Storage failed'))}})}
export const owner=()=>localStorage.getItem('kc_owner');
export async function listQueued(){const user=owner();if(!user)return [];const all=await run('readonly',s=>s.getAll());return all.filter(x=>x.owner===user).sort((a,b)=>a.createdAt-b.createdAt)}
export async function addQueued({source='text',text='',blob=null,date,kind='meal',action,payload=null}){if(!owner())throw new Error('Sign in online once before saving offline entries.');const item={id:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),owner:owner(),kind,action:action||(kind==='smart'?'smart':'parse'),source,text,blob,date,payload,createdAt:Date.now(),status:'pending'};await run('readwrite',s=>s.put(item));window.dispatchEvent(new Event('kc-queue-change'));return item}
export async function updateQueued(id,changes,allowed=['pending','ready','failed','uncertain','sent']){const user=owner();if(!user)throw new Error('Sign in to manage this queue.');const result=await transition({id,owner:user},allowed,changes);if(!result)throw new Error('This entry changed or is already being sent. Refresh the queue.');return result}
export async function removeQueued(id){const user=owner();if(!user)return;const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('meals','readwrite'),store=tx.objectStore('meals');let blocked=false,removed=false;const request=store.get(id);request.onsuccess=()=>{const item=request.result;if(item&&item.owner===user&&owner()===user){if(item.status==='sending')blocked=true;else{store.delete(id);removed=true}}};tx.oncomplete=()=>{db.close();if(removed)window.dispatchEvent(new Event('kc-queue-change'));if(blocked)reject(new Error('This entry is being sent and cannot be removed yet.'));else resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})}
// Atomically claim writes across tabs. A record left in "sending" after a crash is
// deliberately not retried: without server idempotency, it might already be saved.
async function transition(item,from,changes){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction('meals','readwrite'),store=tx.objectStore('meals');let updated=null;const request=store.get(item.id);request.onsuccess=()=>{const current=request.result;if(current&&current.owner===item.owner&&owner()===item.owner&&from.includes(current.status)){updated={...current,...changes,id:current.id,owner:current.owner};store.put(updated)}};tx.oncomplete=()=>{db.close();if(updated)window.dispatchEvent(new Event('kc-queue-change'));resolve(updated)};tx.onerror=()=>{db.close();reject(tx.error)};tx.onabort=()=>{db.close();reject(tx.error||new Error('Storage failed'))}})}
async function refreshSnapshots(date,id){try{await api('/dashboard?date='+encodeURIComponent(date))}catch{}try{await api('/logs/history?page=1&limit=20')}catch{}window.dispatchEvent(new CustomEvent('kc-logs-changed',{detail:{date,id}}))}
export async function syncQueued(){if(running)return running;if(!navigator.onLine||!owner()||!hasToken()||needsReauth())return;running=(async()=>{for(const original of await listQueued()){
 if(owner()!==original.owner||!navigator.onLine||needsReauth())break;if(original.status!=='pending'||(original.retryAfter&&original.retryAfter>Date.now()))continue;
 const action=original.action||(original.kind==='smart'?'smart':'parse');
 if(action==='parse'){
  try{let data;const base=original.kind==='activity'?'/logs/activity':'/logs';if(original.source==='voice'){const form=new FormData();form.append('file',original.blob,original.blob.type.includes('mp4')?'recording.mp4':'recording.webm');data=await api(base+'/parse-voice',{method:'POST',body:form})}else data=await api(base+'/parse-text',{method:'POST',body:{text:original.text}});await transition(original,['pending'],{status:'ready',preview:data,error:null})}
  catch(e){await transition(original,['pending'],{status:e.status===422?'failed':'pending',error:e.message,retryAfter:e.status===429?Date.now()+60000:null});if(!e.status||e.status===429||e.status===401||owner()!==original.owner)break}continue
 }
 const item=await transition(original,['pending'],{status:'sending',startedAt:Date.now(),error:null});if(!item)continue;
 try{
  if(action==='smart'){if(item.source==='voice'){const form=new FormData();form.append('file',item.blob,item.blob.type.includes('mp4')?'recording.mp4':'recording.webm');form.append('date',item.date);await api('/logs/smart/voice',{method:'POST',body:form})}else await api('/logs/smart/text',{method:'POST',body:{text:item.text,date:item.date}})}
  else if(action==='confirm'){const base=item.kind==='activity'?'/logs/activity':'/logs';await api(base+'/confirm',{method:'POST',body:item.payload})}
  else if(action==='delete'){await api(item.payload.path,{method:'DELETE'})}
  else{await transition(item,['sending'],{status:'failed',error:'Unknown queued action.'});continue}
  const marked=await transition(item,['sending'],{status:'sent',error:null});if(marked){try{await removeQueued(item.id)}catch{}await refreshSnapshots(item.date,item.id)}
 }catch(e){
  // Explicit client errors normally mean the write was rejected. A network error or
  // server error may have happened after a successful commit, so never auto-retry it.
  const uncertain=!e.status||e.status>=500||e.status===408;const retryable=e.status===401||e.status===429;
  await transition(item,['sending'],{status:uncertain?'uncertain':retryable?'pending':'failed',error:uncertain?'This may already have been saved. Check the dashboard before retrying.':e.message,retryAfter:e.status===429?Date.now()+60000:null});
  if(uncertain||retryable||owner()!==item.owner)break
 }
 }})().finally(()=>{running=null});return running}
