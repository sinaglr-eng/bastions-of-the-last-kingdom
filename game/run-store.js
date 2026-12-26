const resultKey=(owner,runId)=>['finished',owner,runId];
const ownsResult=(key,owner)=>Array.isArray(key)&&key[0]==='finished'&&key[1]===owner;

export class RunStore{
 constructor({indexedDB=globalThis.indexedDB}={}){this.indexedDB=indexedDB;this.connection=null;}
 async open(){if(this.connection)return this.connection;if(!this.indexedDB)throw Error('Browser save storage is unavailable.');this.connection=await new Promise((resolve,reject)=>{const r=this.indexedDB.open('forged-alliances-0.7',1);r.onupgradeneeded=()=>{r.result.createObjectStore('saves');r.result.createObjectStore('outbox');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return this.connection;}
 async read(store,key){const db=await this.open();return new Promise((resolve,reject)=>{const r=db.transaction(store).objectStore(store).get(key);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);});}
 get(owner){return this.read('saves',owner);}
 batch(runId,sequence){return this.read('outbox',`${runId}:${sequence}`);}
 async pendingResults(owner){
  const db=await this.open();
  return new Promise((resolve,reject)=>{const request=db.transaction('saves').objectStore('saves').getAllKeys();request.onsuccess=()=>resolve(request.result.filter(key=>ownsResult(key,owner)).map(key=>key[2]));request.onerror=()=>reject(request.error);});
 }
 finished(owner,runId){return this.read('saves',resultKey(owner,runId));}
 async preserveFinished(owner,runId){
  const db=await this.open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('saves','readwrite'),s=tx.objectStore('saves'),request=s.get(owner);
   let error;
   request.onsuccess=()=>{
    const save=request.result;
    if(save?.meta.runId!==runId||save.meta.accountId!==owner||!['won','lost'].includes(save.meta.phase)){error=Error('Save changed in another tab. Reopen the game before starting a new defense.');tx.abort();return;}
    s.put(save,resultKey(owner,runId));s.delete(owner);
   };
   tx.oncomplete=()=>resolve();tx.onabort=()=>reject(error||tx.error);tx.onerror=()=>{};
  });
 }
 async removeFinished(owner,runId){
  const db=await this.open();
  return new Promise((resolve,reject)=>{const tx=db.transaction('saves','readwrite');tx.objectStore('saves').delete(resultKey(owner,runId));tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});
 }
 async discardClosedRun(owner,runId){
  const db=await this.open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(['saves','outbox'],'readwrite'),s=tx.objectStore('saves'),read=s.get(owner);
   s.delete(resultKey(owner,runId));
   read.onsuccess=()=>{if(read.result?.meta.runId===runId)s.delete(owner);};
   const outbox=tx.objectStore('outbox').openCursor();
   outbox.onsuccess=()=>{const item=outbox.result;if(item){if(item.value.runId===runId&&item.value.accountId===owner)item.delete();item.continue();}};
   tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
  });
 }
 async put(owner,envelope,batches=[],{discardRun=null}={}){
  const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction(['saves','outbox'],'readwrite'),s=tx.objectStore('saves'),r=s.get(owner);let saved,error;r.onsuccess=()=>{const prior=r.result;if((prior?.revision||0)!==(envelope.revision||0)){error=Error('Save changed in another tab. Return to the menu and choose which save to continue.');tx.abort();return;}saved={...(prior?.meta.runId===envelope.meta.runId&&prior.recovery?{recovery:prior.recovery}:{}),...envelope,revision:(prior?.revision||0)+1,savedAt:Date.now()};s.put(saved,owner);const outbox=tx.objectStore('outbox');if(discardRun){const cursor=outbox.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){if(c.value.runId===discardRun)c.delete();c.continue();}};}for(const b of batches)outbox.put(b,`${b.runId}:${b.sequence+1}`);};tx.oncomplete=()=>resolve(saved);tx.onabort=()=>reject(error||tx.error||Error('Could not save this run.'));tx.onerror=()=>{};});
 }
 async updateRecovery(owner,prior,recovery,sequence=null){
  const id=prior.meta.runId,db=await this.open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(['saves','outbox'],'readwrite'),saves=tx.objectStore('saves');
   let saved,error;
   const update=(record,key)=>{
    if(record?.meta.accountId!==owner||record.meta.runId!==id||record.revision!==prior.revision){
     error=Error('Save changed in another tab. The pending result is retained.');tx.abort();return;
    }
    saved={...record,recovery,revision:record.revision+1,...(sequence===null?{}:{sync:{sequence,nextSequence:sequence}})};
    saves.put(saved,key);
    if(sequence===null)return;
    const cursor=tx.objectStore('outbox').openCursor();
    cursor.onsuccess=()=>{const c=cursor.result;if(c){if(c.value.accountId===owner&&c.value.runId===id)c.delete();c.continue();}};
   };
   const active=saves.get(owner);active.onsuccess=()=>{
    if(active.result?.meta.runId===id)return update(active.result,owner);
    const key=resultKey(owner,id),archive=saves.get(key);archive.onsuccess=()=>update(archive.result,key);
   };
   tx.oncomplete=()=>resolve(saved);tx.onabort=()=>reject(error||tx.error);tx.onerror=()=>{};
  });
 }
 async acknowledge(owner,revision,runId,sequence){
  const db=await this.open();return new Promise((resolve,reject)=>{
   const tx=db.transaction(['saves','outbox'],'readwrite'),s=tx.objectStore('saves'),request=s.get(owner);let saved,error;
   const acknowledge=(prior,key)=>{
    if(!prior||prior.revision!==revision||prior.meta.runId!==runId){error=Error('Save changed in another tab.');tx.abort();return;}
    saved={...prior,revision:revision+1,sync:{...prior.sync,sequence:Math.max(sequence,prior.sync.sequence)}};
    s.put(saved,key);tx.objectStore('outbox').delete(`${runId}:${sequence}`);
   };
   request.onsuccess=()=>{
    if(request.result?.meta.runId===runId){acknowledge(request.result,owner);return;}
    const key=resultKey(owner,runId),finished=s.get(key);finished.onsuccess=()=>acknowledge(finished.result,key);
   };
   tx.oncomplete=()=>resolve(saved);tx.onabort=()=>reject(error||tx.error);tx.onerror=()=>{};
  });
 }
 close(){this.connection?.close();this.connection=null;}
 async deleteOwner(owner){const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction(['saves','outbox'],'readwrite'),s=tx.objectStore('saves'),r=s.get(owner);r.onsuccess=()=>{const runId=r.result?.meta?.runId;s.delete(owner);const results=s.openCursor();results.onsuccess=()=>{const c=results.result;if(c){if(ownsResult(c.key,owner))c.delete();c.continue();}};const q=tx.objectStore('outbox').openCursor();q.onsuccess=()=>{const c=q.result;if(c){if(c.value.accountId===owner||c.value.runId===runId)c.delete();c.continue();}};};tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});}
}
