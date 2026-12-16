import {strFromU8} from 'fflate';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {hash,readExifCapture,type Archive} from './soundArchive';
import {galleryFileUri,putGalleryFile,readGalleryBytes} from './galleryFiles';
import {MAX_GALLERY_BYTES,MAX_AUDIO_BYTES,mediaType,mergeRecord,isFileKey,validatePhoto,type GalleryRecord,type GalleryInput,type GalleryStatus,type GalleryFile} from './galleryModel';
const PREFIX='liplay-gallery-v1:';
let tail:Promise<unknown>=Promise.resolve();
function exclusive<T>(work:()=>Promise<T>):Promise<T>{const next=tail.then(work,work);tail=next.catch(()=>{});return next;}
function fileValid(f:GalleryFile){return !!f&&typeof f.key==='string'&&isFileKey(f.key)&&typeof f.name==='string'&&typeof f.mime==='string'&&Number.isFinite(f.size)&&f.size>0;}
function parseRecord(raw:string|null):GalleryRecord|undefined{
  if(!raw)return undefined;
  const r=JSON.parse(raw) as GalleryRecord;
  if(!r||!/^([a-f0-9]{64})$/.test(r.id)||!fileValid(r.photo)||!Array.isArray(r.audio)||!r.audio.every(fileValid)||!Array.isArray(r.manifests)||!r.manifests.every(fileValid)||!Array.isArray(r.statuses)||!Number.isFinite(r.addedAt))throw Error('A Gallery metadata record is damaged.');
  return r;
}
export async function listGallery():Promise<GalleryRecord[]>{
  await tail;
  const keys=(await AsyncStorage.getAllKeys()).filter(k=>k.startsWith(PREFIX));
  const results:GalleryRecord[]=[];
  for(let i=0;i<keys.length;i+=100){const rows=await AsyncStorage.multiGet(keys.slice(i,i+100));for(const [,raw] of rows){const r=parseRecord(raw);if(r)results.push(r);}}
  return results.sort((a,b)=>b.addedAt-a.addedAt||a.id.localeCompare(b.id));
}
async function preserve(input:GalleryInput,kind:'photo'|'audio'|'manifest'):Promise<GalleryFile>{
  const max=kind==='photo'?MAX_GALLERY_BYTES:kind==='audio'?MAX_AUDIO_BYTES:128*1024;
  if(!input.bytes.length||input.bytes.length>max)throw Error('Media exceeds Gallery storage limits.');
  const type=mediaType(input.name,input.mime,kind),key=hash(input.bytes)+'.'+type.ext;
  if(kind==='photo')validatePhoto(input.bytes,type.ext);
  await putGalleryFile(key,input.bytes,type.mime);
  return {key,name:input.name,mime:type.mime,size:input.bytes.length};
}
async function commit(input:GalleryInput,statuses:GalleryStatus[],audioInput?:GalleryInput,manifestInput?:GalleryInput):Promise<GalleryRecord>{
  const photo=await preserve(input,'photo'),id=photo.key.split('.')[0];
  const previous=parseRecord(await AsyncStorage.getItem(PREFIX+id));
  const audio=audioInput?[await preserve(audioInput,'audio')]:[];
  const manifests=manifestInput?[await preserve(manifestInput,'manifest')]:[];
  const record=mergeRecord(previous,{id,photo,statuses,addedAt:Date.now(),audio,manifests,
    capture:input.capture||readExifCapture(input.bytes)||undefined,modifiedAt:input.modifiedAt,libraryDate:input.libraryDate,width:input.width,height:input.height});
  await AsyncStorage.setItem(PREFIX+id,JSON.stringify(record));return record;
}
export function addGalleryImage(input:GalleryInput,statuses:GalleryStatus[]){return exclusive(()=>commit(input,statuses));}
export async function importGalleryImage(uri:string,meta:Omit<GalleryInput,'bytes'>,statuses:GalleryStatus[]){
  return addGalleryImage({...meta,bytes:await readGalleryBytes(uri,MAX_GALLERY_BYTES)},statuses);
}
export function addGalleryArchive(a:Archive){return exclusive(async()=>{
  const p=a.files.find(f=>f.role==='photo'),s=a.files.find(f=>f.role==='sound'),m=a.files.find(f=>f.role==='manifest');
  if(!p||!s||!m)throw Error('Sound Archive is missing original media.');
  const manifest=JSON.parse(strFromU8(m.bytes));
  return commit({...p,name:manifest.photo.originalName,capture:a.capture},[],{...s,name:manifest.audio.originalName},m);
});}
export function attachGalleryAudio(id:string,input:GalleryInput){return exclusive(async()=>{
  const previous=parseRecord(await AsyncStorage.getItem(PREFIX+id));if(!previous)throw Error('Gallery photo no longer exists.');
  const audio=await preserve(input,'audio'),record=mergeRecord(previous,{...previous,audio:[audio]});
  await AsyncStorage.setItem(PREFIX+id,JSON.stringify(record));return record;
});}
export {galleryFileUri,readGalleryBytes};
