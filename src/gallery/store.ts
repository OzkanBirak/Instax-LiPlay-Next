import {strFromU8} from 'fflate';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {hash,readExifCapture,type Archive} from '../soundArchive';
import {copyCompletedHm1Postview,type CompletedHm1Postview} from '../protocol/hm1Preview';
import {requireVerified} from '../protocol/capabilities';
import {originalBytes,persistFile,fileUri} from './files';
import {assertMediaSize,assertPhotoHeader,mediaFormat,isGalleryRecord,mergeRecord,type GalleryKind,type GallerySource,type GalleryRecord,type GalleryItem,type GalleryCapture,type MediaFile,type MediaInput} from './model';
const INDEX = 'instax-gallery-index-v1';
type ImportOptions = {source:GallerySource;kinds:GalleryKind[];sourceDate?:number;capture?:GalleryCapture;archiveManifest?:string;width?:number;height?:number};
type ByteInput = { name:string; mime?:string|null; bytes:Uint8Array };
let tail:Promise<unknown> = Promise.resolve();
function serialize<T>(operation:()=>Promise<T>):Promise<T> {
  const result = tail.then(operation,operation); tail=result.catch(()=>{}); return result;
}
async function index():Promise<GalleryRecord[]> {
  const raw=await AsyncStorage.getItem(INDEX);if(!raw)return [];
  const entries:unknown=JSON.parse(raw);
  if(!Array.isArray(entries)||!entries.every(isGalleryRecord))throw Error('Gallery index could not be read. Originals have not been removed.');
  return entries;
}
function describe(input:ByteInput,role:'photo'|'audio'):MediaFile {
  assertMediaSize(input.bytes.length);
  const format=mediaFormat(input.name,input.mime,role);if(role==='photo')assertPhotoHeader(input.bytes,format.extension);
  return {hash:hash(input.bytes),name:input.name,mime:format.mime,extension:format.extension,size:input.bytes.length};
}
async function hydrate(r:GalleryRecord):Promise<GalleryItem> {
  const uri=await fileUri(r.photo);
  let audioUri:string|undefined,audioUnavailable=false;
  if(r.audio){try{audioUri=await fileUri(r.audio);}catch{audioUnavailable=true;}}
  return {...r,uri,audioUri,audioUnavailable};
}
async function save(photo:ByteInput,options:ImportOptions,audio?:ByteInput):Promise<GalleryItem> {
  return serialize(async()=>{
    const p=describe(photo,'photo'), a=audio?describe(audio,'audio'):undefined;
    const rows=await index();
    const r=mergeRecord(rows.find(x=>x.id===p.hash),{id:p.hash,photo:p,audio:a,kinds:options.kinds,sources:[options.source],
      addedAt:Date.now(),sourceDate:options.sourceDate,capture:options.capture||readExifCapture(photo.bytes)||undefined,archiveManifest:options.archiveManifest,width:options.width,height:options.height});
    await persistFile(p,photo.bytes);if(audio&&a)await persistFile(a,audio.bytes);
    const item=await hydrate(r);
    await AsyncStorage.setItem(INDEX,JSON.stringify([r,...rows.filter(x=>x.id!==r.id)]));
    return item;
  });
}
export async function importGalleryPhoto(input:MediaInput,options:Omit<ImportOptions,'source'>&{source:Exclude<GallerySource,'camera-session'|'remote-postview'>}):Promise<GalleryItem> {
  return save({...input,bytes:await originalBytes(input)},options);
}
// Separate capture-backed trial: never accepts arbitrary bytes or implies archive support.
export async function saveHm1Postview(photo:CompletedHm1Postview):Promise<GalleryItem>{
  const bytes=copyCompletedHm1Postview(photo);
  const name='HM1-postview-'+new Date(photo.shutterTimeMs).toISOString().replace(/[:.]/g,'-')+'.jpg';
  return save({name,mime:'image/jpeg',bytes},{source:'remote-postview',kinds:['transferred'],width:photo.width,height:photo.height,sourceDate:photo.shutterTimeMs});
}
export async function attachGalleryAudio(id:string,input:MediaInput):Promise<GalleryItem> {
  const bytes=await originalBytes(input), audio=describe({...input,bytes},'audio');
  return serialize(async()=>{
    const rows=await index(), old=rows.find(r=>r.id===id);if(!old)throw Error('Photo no longer exists in Gallery.');
    const r=mergeRecord(old,{...old,audio,kinds:[...old.kinds,'sound']});
    await persistFile(audio,bytes);const item=await hydrate(r);
    await AsyncStorage.setItem(INDEX,JSON.stringify(rows.map(row=>row.id===id?r:row)));
    return item;
  });
}
export async function importGalleryArchive(archive:Archive):Promise<GalleryItem> {
  const photo=archive.files.find(f=>f.role==='photo'), audio=archive.files.find(f=>f.role==='sound');
  if(!photo||!audio||hash(photo.bytes)!==photo.sha256||hash(audio.bytes)!==audio.sha256)throw Error('Archive media failed verified pairing or integrity checks.');
  const manifest=archive.files.find(f=>f.role==='manifest');
  if(!manifest||manifest.bytes.length>65536||hash(manifest.bytes)!==manifest.sha256)throw Error('Archive manifest failed integrity checks.');
  const raw=strFromU8(manifest.bytes),info=JSON.parse(raw);
  if(info.photo?.sha256!==photo.sha256||info.audio?.sha256!==audio.sha256||typeof info.photo.originalName!=='string'||typeof info.audio.originalName!=='string')throw Error('Archive pairing metadata did not match its originals.');
  return save({...photo,name:info.photo.originalName},{source:'sound-archive',kinds:['sound'],capture:archive.capture,archiveManifest:raw},{...audio,name:info.audio.originalName});
}
/** Integration boundary for a future verified camera media receiver, never a guessed command.
 * Call only with complete confirmed capture bytes, not partial chunks or previews. */
export async function receiveCompletedCameraMedia(photo:ByteInput, options:{printed:boolean;capture?:GalleryCapture},audio?:ByteInput):Promise<GalleryItem> {
  requireVerified('transport');requireVerified('framing');requireVerified('mediaDatabase');requireVerified('imageReceive');
  if(audio)requireVerified('audioRead');
  return save(photo,{source:'camera-session',kinds:options.printed?['printed','transferred']:['transferred'],capture:options.capture},audio);
}
export async function listGallery():Promise<{items:GalleryItem[];unavailable:number}> {
  await tail;
  const rows=await index();const results=await Promise.allSettled(rows.map(hydrate));
  const items=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]).sort((a,b)=>b.addedAt-a.addedAt);
  return {items,unavailable:results.length-items.length+items.filter(x=>x.audioUnavailable).length};
}
