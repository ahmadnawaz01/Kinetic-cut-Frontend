import {cacheable,readSnapshot,writeSnapshot} from './cache';
const LEGACY_BASE='https://kinetic-cut-backend-fastapi.vercel.app/api/v1';
// Route the default backend through the same-origin proxy, including older deployments
// that still set VITE_API_BASE_URL to the old direct backend URL. This keeps the
// refresh cookie first-party in Safari. Other explicitly configured APIs are unchanged.
const configuredBase=(import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/,'');
const BASE=configuredBase===LEGACY_BASE?'/api/v1':configuredBase;
// Preserve previously cached data when migrating the default backend to the proxy.
const CACHE_BASE=BASE==='/api/v1'?LEGACY_BASE:BASE;
let token=localStorage.getItem('kc_token');let refreshPromise;
window.addEventListener('storage',event=>{if(event.key==='kc_token'){token=event.newValue;window.dispatchEvent(new Event('kc-session-change'))}});
export function setToken(value){token=value;if(value){localStorage.setItem('kc_token',value);localStorage.removeItem('kc_reauth_required')}else{localStorage.removeItem('kc_token');localStorage.removeItem('kc_reauth_required')}window.dispatchEvent(new Event('kc-session-change'))}
export function hasToken(){return !!token}
export function needsReauth(){return localStorage.getItem('kc_reauth_required')==='1'}
function markReauth(){localStorage.setItem('kc_reauth_required','1');window.dispatchEvent(new Event('kc-session-change'))}
async function cached(path,reason){try{const snapshot=await readSnapshot(CACHE_BASE,path);if(snapshot&&snapshot.data&&typeof snapshot.data==='object')return {...snapshot.data,__offline:true,__cacheReason:reason,__cachedAt:snapshot.savedAt}}catch{}return null}
async function refresh(){if(!refreshPromise){const previous=token;const user=localStorage.getItem('kc_owner');const attempt=async()=>{const latest=localStorage.getItem('kc_token');if(localStorage.getItem('kc_owner')!==user||!latest){const e=new Error('Session changed');e.status=401;throw e}if(latest!==previous){setToken(latest);return latest}const r=await fetch(BASE+'/auth/refresh',{method:'POST',credentials:'include'});if(!r.ok){const e=new Error('Session expired');e.status=r.status;throw e}const d=await r.json();if(localStorage.getItem('kc_owner')!==user||!localStorage.getItem('kc_token')){const e=new Error('Session changed');e.status=401;throw e}if(!d.access_token)throw new Error('Invalid refresh response');setToken(d.access_token);return d.access_token};refreshPromise=(navigator.locks?.request?navigator.locks.request('kc-auth-refresh',attempt):attempt()).finally(()=>{refreshPromise=null})}return refreshPromise}
// Retry a stale local reauthentication flag and renew near-expiry access tokens while
// the app is open. Server expiration/revocation still requires a real sign-in.
let nextMaintenance=0;
function expiresSoon(value){try{const payload=value.split('.')[1];if(!payload)return false;const normalized=payload.replace(/-/g,'+').replace(/_/g,'/');const data=JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,'=')));return Number.isFinite(data.exp)&&data.exp*1000<=Date.now()+5*60*1000}catch{return false}}
export async function maintainSession(){if(!navigator.onLine||!token||!localStorage.getItem('kc_owner'))return;if(!needsReauth()&&!expiresSoon(token))return;if(Date.now()<nextMaintenance)return;nextMaintenance=Date.now()+5*60*1000;try{await refresh()}catch{/* Keep local data and let protected requests report a genuinely expired session. */}}
export async function api(path,opts={},retry=true){
 const requestOwner=localStorage.getItem('kc_owner'),requestToken=token;const method=(opts.method||'GET').toUpperCase(),canCache=cacheable(path,method),headers=new Headers(opts.headers||{});if(token)headers.set('Authorization','Bearer '+token);if(opts.body&&!(opts.body instanceof FormData)){if(!headers.has('Content-Type'))headers.set('Content-Type','application/json');if(typeof opts.body!=='string')opts={...opts,body:JSON.stringify(opts.body)}}
 if(canCache&&!navigator.onLine){const snapshot=await cached(path,'offline');if(snapshot)return snapshot;throw new Error('No offline copy is available for this view yet. Open it while online to save it for later.')}
 let response;try{response=await fetch(BASE+path,{...opts,headers,credentials:'include'})}catch{if(canCache){const snapshot=await cached(path,'offline');if(snapshot)return snapshot}throw new Error('Could not reach the server. Check your connection and try again.')}
 if(response.status===401&&!path.startsWith('/auth/')){
  if(retry){try{await refresh();return api(path,opts,false)}catch(e){if(e.status===401||e.status===403){markReauth();if(canCache){const snapshot=await cached(path,'reauth');if(snapshot)return snapshot}const err=new Error('Your server session has expired. Sign in again to sync; your offline data remains on this device.');err.status=401;throw err}if(canCache){const snapshot=await cached(path,'offline');if(snapshot)return snapshot}throw new Error('Could not refresh your session. Check your connection and try again.')}}
  markReauth();if(canCache){const snapshot=await cached(path,'reauth');if(snapshot)return snapshot}const err=new Error('Your server session has expired. Sign in again to sync; your offline data remains on this device.');err.status=401;throw err
 }
 let data;try{data=await response.json()}catch{data={}}if(!response.ok){let msg=data.detail||data.message||'Something went wrong. Please try again.';if(Array.isArray(msg))msg=msg.map(x=>typeof x==='string'?x:(x?.msg||'Invalid input')).join(', ');else if(typeof msg!=='string')msg=typeof msg?.message==='string'?msg.message:'Something went wrong. Please try again.';if(response.status===429)msg='Too many requests. Give it a moment and try again.';if(response.status===409)msg='An account with this email already exists.';if(response.status===422&&path.includes('parse-voice'))msg='We couldn’t hear any speech. Please try again.';const e=new Error(msg);e.status=response.status;throw e}
 if(!path.startsWith('/auth/')&&requestToken&&requestToken===token&&requestOwner===localStorage.getItem('kc_owner')&&needsReauth()){localStorage.removeItem('kc_reauth_required');window.dispatchEvent(new Event('kc-session-change'))}
 if(canCache&&!data?.__offline&&requestOwner===localStorage.getItem('kc_owner')){try{await writeSnapshot(CACHE_BASE,path,data)}catch{/* The online app remains usable if offline storage is unavailable. */}}
 return data
}
