import {api,hasToken,needsReauth} from './api';
import {owner} from './queue';
let running=null,latest={state:'idle',saved:0};
const emit=(state,extra={})=>{latest={...latest,...extra,state};window.dispatchEvent(new CustomEvent('kc-offline-sync',{detail:latest}))};
export const offlineSyncStatus=()=>latest;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Cache all previously logged dates gradually while the app is foregrounded.
// A persisted cursor resumes after a connection loss, 429, or application restart.
export function warmOfflineHistory(force=false){if(running)return running;const user=owner();if(!user||!hasToken()||!navigator.onLine||needsReauth())return;const key='kc_offline_history_'+user+'|'+(import.meta.env.VITE_API_BASE_URL||'default');let progress={};try{progress=JSON.parse(localStorage.getItem(key)||'{}')}catch{}if(!force&&progress.completedAt&&Date.now()-progress.completedAt<6*60*60*1000)return;if(progress.retryAfter&&progress.retryAfter>Date.now())return;
 running=(async()=>{let page=progress.page||1,index=progress.index||0,saved=progress.saved||0;emit('syncing',{saved});try{while(navigator.onLine&&owner()===user&&!needsReauth()){
  const history=await api(`/logs/history?page=${page}&limit=20`);if(history.__offline)throw new Error('Offline');const days=Array.isArray(history.items)?history.items:[];const totalPages=Number(history.total_pages)||0;
  for(let i=index;i<days.length;i++){if(!navigator.onLine||owner()!==user||needsReauth())throw new Error('Paused');const date=days[i]?.date;if(/^\d{4}-\d{2}-\d{2}$/.test(date||'')){const snapshot=await api('/dashboard?date='+date);if(snapshot.__offline)throw new Error('Offline');saved++;emit('syncing',{saved});await pause(1250)}index=i+1;progress={page,index,saved};localStorage.setItem(key,JSON.stringify(progress))}
  if(page>=totalPages||!days.length){localStorage.setItem(key,JSON.stringify({completedAt:Date.now(),saved}));emit('complete',{saved});return}page++;index=0;progress={page,index,saved};localStorage.setItem(key,JSON.stringify(progress))
 }emit('paused',{saved})}catch(e){progress={page,index,saved,...(e.status===429?{retryAfter:Date.now()+65000}:{})};try{localStorage.setItem(key,JSON.stringify(progress))}catch{}emit('paused',{saved})}})().finally(()=>{running=null});return running
}
