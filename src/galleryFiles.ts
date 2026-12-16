// Browser/Electron storage: preserve Blobs in IndexedDB, not base64 in localStorage.
import {isFileKey} from './galleryModel';
const urls=new Map<string,string>();
function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
  if(typeof indexedDB==='undefined'){reject(Error('Persistent Gallery storage is unavailable.'));return;}
  const request=indexedDB.open('liplay-gallery-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('files');
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
});}
export async function putGalleryFile(key:string,bytes:Uint8Array,mime:string){
  if(!isFileKey(key))throw Error('Invalid Gallery file key.');
  const db=await openDb();
  try{await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('files','readwrite'),store=tx.objectStore('files');
    store.put(new Blob([Uint8Array.from(bytes).buffer],{type:mime}),key);
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });}finally{db.close();}
}
export async function galleryFileUri(key:string):Promise<string>{
  if(!isFileKey(key))throw Error('Invalid Gallery file key.');
  const existing=urls.get(key);if(existing)return existing;
  const db=await openDb();
  try{const blob=await new Promise<Blob>((resolve,reject)=>{
    const request=db.transaction('files','readonly').objectStore('files').get(key);
    request.onsuccess=()=>request.result?resolve(request.result):reject(Error('Original Gallery file is missing.'));
    request.onerror=()=>reject(request.error);
  });const cached=urls.get(key);if(cached)return cached;const uri=URL.createObjectURL(blob);urls.set(key,uri);return uri;}
  finally{db.close();}
}
export async function readGalleryBytes(uri:string,max:number){const r=await fetch(uri);if(!r.ok)throw Error('Could not read selected file.');const blob=await r.blob();if(!blob.size||blob.size>max)throw Error('Choose a nonempty file no larger than '+Math.floor(max/1048576)+' MB.');return new Uint8Array(await blob.arrayBuffer());}
export async function exportGalleryFile(uri:string,name:string,_mime:string){const anchor=document.createElement('a');anchor.href=uri;anchor.download=name;anchor.click();}
