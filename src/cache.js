// Authenticated API snapshots are kept separate from the service-worker asset cache.
// They are keyed by API origin and account so another signed-in account cannot see them.
const DB='kinetic-cut-snapshots', STORE='responses';
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function key(base,path){const user=localStorage.getItem('kc_owner');return user?JSON.stringify([base,user,path]):null}
export function cacheable(path,method='GET'){return method.toUpperCase()==='GET'&&(path==='/goals/active'||path.startsWith('/dashboard?date=')||path.startsWith('/logs/history?'))}
export async function writeSnapshot(base,path,data){const k=key(base,path);if(!k)return;const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).put({key:k,data,savedAt:Date.now()});tx.oncomplete=()=>{d.close();resolve()};tx.onerror=()=>{d.close();reject(tx.error)}})}
export async function readSnapshot(base,path){const k=key(base,path);if(!k)return null;const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction(STORE,'readonly');let value;const r=tx.objectStore(STORE).get(k);r.onsuccess=()=>{value=r.result};tx.oncomplete=()=>{d.close();resolve(value||null)};tx.onerror=()=>{d.close();reject(tx.error)}})}
