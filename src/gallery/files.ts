// Browser/Electron fallback: persist original blobs in IndexedDB, never data URLs in the index.
import {assertMediaSize,fileKey,type MediaFile,type MediaInput} from './model';
const urls = new Map<string,string>();
let database: Promise<IDBDatabase> | undefined;
function db() {
  if (!database) database = new Promise((resolve,reject) => {
    const req = indexedDB.open('instax-gallery-files-v1',1);
    req.onupgradeneeded = () => req.result.createObjectStore('originals');
    req.onsuccess = () => {const result=req.result; result.onversionchange=()=>{result.close();database=undefined;};resolve(result);};
    req.onerror = () => {database=undefined;reject(req.error || Error('Gallery storage unavailable.'));};
  });
  return database;
}
export async function originalBytes(input: MediaInput): Promise<Uint8Array> {
  if (input.size != null) assertMediaSize(input.size);
  if (!/^(blob:|data:)/.test(input.uri)) throw Error('Select a local file using the browser picker.');
  const res = await fetch(input.uri);
  if (!res.ok) throw Error('Unable to read selected original.');
  const blob = await res.blob(); assertMediaSize(blob.size);
  return new Uint8Array(await blob.arrayBuffer());
}
export async function persistFile(file: MediaFile, bytes: Uint8Array): Promise<void> {
  const database = await db();
  await new Promise<void>((resolve,reject) => {
    const tx = database.transaction('originals','readwrite');
    tx.objectStore('originals').put(new Blob([Uint8Array.from(bytes).buffer],{type:file.mime}),fileKey(file));
    tx.oncomplete=()=>resolve(); tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error || Error('Original was not saved.'));
  });
}
export async function fileUri(file: MediaFile): Promise<string> {
  const key=fileKey(file), old=urls.get(key); if (old) return old;
  const database=await db();
  const blob=await new Promise<Blob>((resolve,reject)=>{
    const req=database.transaction('originals').objectStore('originals').get(key);
    req.onsuccess=()=>{const result=req.result;if (!(result instanceof Blob)||result.size!==file.size) reject(Error('Stored original is missing.'));else resolve(result);};
    req.onerror=()=>reject(req.error);
  });
  const existing=urls.get(key);if(existing)return existing;
  const uri=URL.createObjectURL(blob);urls.set(key,uri);return uri;
}
