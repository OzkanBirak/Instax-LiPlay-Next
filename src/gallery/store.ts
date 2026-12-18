import {readPhotoMetadata,combineMetadata,validCoordinates,type PhotoMetadata,type Coordinates,type LocationTag} from './metadata';
import {copyToDevice} from './deviceCopy';
import {strFromU8} from 'fflate';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {hash,readExifCapture,type Archive} from '../soundArchive';
import {copyReceivedHm1Photo,type ReceivedHm1Photo} from '../protocol/hm1PrintedPhoto';
import {copyCompletedHm1Print,type PrintResult} from '../protocol/hm1Print';
import {copyCompletedHm1Postview,type CompletedHm1Postview} from '../protocol/hm1Preview';
import {DEFAULT_PREVIEW_ROTATION,defaultPrintedTransferRotation,rotatePreview,type PreviewRotation} from '../previewOrientation';
import {renderPostview} from './postviewPresentation';
import {requireVerified} from '../protocol/capabilities';
import {originalBytes,persistFile,fileUri} from './files';
import {assertMediaSize,assertPhotoHeader,mediaFormat,isGalleryRecord,isPostviewRotation,hasCameraOrientation,mergeRecord,type GalleryKind,type GallerySource,type GalleryRecord,type GalleryItem,type GalleryCapture,type MediaFile,type MediaInput} from './model';
const INDEX = 'instax-gallery-index-v1';
type ImportOptions = {deferDeviceCopy?:boolean;deferOrientation?:boolean;location?:LocationTag;nativeMetadata?:PhotoMetadata;alreadyOnDevice?:boolean;sourceMetadata?:PhotoMetadata;source:GallerySource;kinds:GalleryKind[];sourceDate?:number;capture?:GalleryCapture;archiveManifest?:string;width?:number;height?:number;postviewRotation?:PreviewRotation};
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
  let displayUri:string|undefined,orientationUnavailable=hasCameraOrientation(r.sources)&&r.postviewRotation===undefined;
  if(r.displayPhoto){try{displayUri=await fileUri(r.displayPhoto);}catch{orientationUnavailable=true;}}
  let audioUri:string|undefined,audioUnavailable=false;
  if(r.audio){try{audioUri=await fileUri(r.audio);}catch{audioUnavailable=true;}}
  return {...r,uri,displayUri,orientationUnavailable,audioUri,audioUnavailable};
}
function cameraDimensions(r:GalleryRecord):{width:number;height:number}{
  if(r.sources.includes('remote-postview'))return {width:800,height:600};
  const {width,height}=r;
  if(width===undefined||height===undefined||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>1600||height>1600||width*height>1280000)throw Error('Invalid received camera dimensions.');
  return {width,height};
}
function defaultCameraRotation(r:GalleryRecord):PreviewRotation{
  if(r.sources.includes('remote-postview'))return DEFAULT_PREVIEW_ROTATION;
  const {width,height}=cameraDimensions(r);
  return defaultPrintedTransferRotation(width,height);
}
/** Always rotate the original, never rotate or recompress an earlier derivative. */
async function orientPostview(r:GalleryRecord,rotation:PreviewRotation):Promise<GalleryRecord>{
  if(!hasCameraOrientation(r.sources)||r.photo.extension!=='jpg'||!isPostviewRotation(rotation))throw Error('Unsupported camera photo orientation.');
  if(rotation===0)return r.postviewRotation===0&&!r.displayPhoto?r:{...r,postviewRotation:0,displayPhoto:undefined};
  if(r.postviewRotation===rotation&&r.displayPhoto){
    try{await fileUri(r.displayPhoto);return r;}catch{/* Rebuild missing presentation from original. */}
  }
  const {width,height}=cameraDimensions(r);
  const bytes=await renderPostview(await fileUri(r.photo),rotation,width,height);
  const displayPhoto=describe({bytes,name:r.photo.name.replace(/\.jpe?g$/i,'')+'-oriented.png',mime:'image/png'},'photo');
  await persistFile(displayPhoto,bytes);
  return {...r,postviewRotation:rotation,displayPhoto};
}
async function save(photo:ByteInput,options:ImportOptions,audio?:ByteInput):Promise<GalleryItem> {
  return serialize(async()=>{
    const p=describe(photo,'photo'), a=audio?describe(audio,'audio'):undefined;
    const rows=await index();
    let r=mergeRecord(rows.find(x=>x.id===p.hash),{id:p.hash,photo:p,audio:a,kinds:options.kinds,sources:[options.source],
      addedAt:Date.now(),metadata:combineMetadata(readPhotoMetadata(photo.bytes),options.nativeMetadata),sourceMetadata:options.sourceMetadata,sourceDate:options.sourceDate,capture:options.capture||readExifCapture(photo.bytes)||undefined,archiveManifest:options.archiveManifest,width:options.width,height:options.height});
    if(options.location&&!r.location&&!r.metadata?.gps)r={...r,location:options.location};
    await persistFile(p,photo.bytes);if(audio&&a)await persistFile(a,audio.bytes);
    if(options.source==='remote-postview'&&options.postviewRotation!==undefined)r=await orientPostview(r,options.postviewRotation);
    if(options.source==='hm1-printed-transfer'&&!options.deferOrientation){
      // The scoped result has validated the actual JPEG's raw dimensions.
      r={...r,width:options.width,height:options.height};
      r=await orientPostview(r,options.postviewRotation??r.postviewRotation??defaultCameraRotation(r));
    }
    // Commit the app original first. A failed device export never loses it.
    const others=rows.filter(x=>x.id!==r.id);
    await AsyncStorage.setItem(INDEX,JSON.stringify([r,...others]));
    if(!options.deferDeviceCopy&&r.deviceCopy!=='saved'&&r.deviceCopy!=='already-device'){
      if(options.alreadyOnDevice)r={...r,deviceCopy:'already-device'};
      else{try{r={...r,deviceCopy:await copyToDevice(r,photo.bytes)};}catch{r={...r,deviceCopy:'failed'};}}
      await AsyncStorage.setItem(INDEX,JSON.stringify([r,...others]));
    }
    return hydrate(r);
  });
}
export async function importGalleryPhoto(input:MediaInput,options:Omit<ImportOptions,'source'>&{source:Exclude<GallerySource,'camera-session'|'remote-postview'|'hm1-print'|'hm1-printed-transfer'>}):Promise<GalleryItem> {
  return save({...input,bytes:await originalBytes(input)},{...options,nativeMetadata:input.metadata});
}
// Separate capture-backed trial: never accepts arbitrary bytes or implies archive support.
export async function saveHm1Postview(photo:CompletedHm1Postview,rotation:PreviewRotation=DEFAULT_PREVIEW_ROTATION,location?:LocationTag):Promise<GalleryItem>{
  const bytes=copyCompletedHm1Postview(photo);
  if(!isPostviewRotation(rotation))throw Error('Invalid post-view rotation.');
  const name='HM1-postview-'+new Date(photo.shutterTimeMs).toISOString().replace(/[:.]/g,'-')+'.jpg';
  return save({name,mime:'image/jpeg',bytes},{source:'remote-postview',location,kinds:['transferred'],width:photo.width,height:photo.height,sourceDate:photo.shutterTimeMs,postviewRotation:rotation});
}
/** Called only after the owner confirms the physical ejected print. */
export async function saveHm1PrintedCopy(result:PrintResult,sourceMetadata?:PhotoMetadata):Promise<GalleryItem>{
  const bytes=copyCompletedHm1Print(result);
  return save({bytes,name:'HM1-print-'+new Date().toISOString().replace(/[:.]/g,'-')+'.jpg',mime:'image/jpeg'},{source:'hm1-print',sourceMetadata,kinds:['edited','printed'],width:600,height:800});
}
/** Persist the received original and index before acknowledging camera delivery.
 * Orientation, GPS and public device copy are completed from the review screen. */
export async function stageHm1PrintedTransfer(photo:ReceivedHm1Photo):Promise<GalleryItem>{
 const bytes=copyReceivedHm1Photo(photo);
 return save({bytes,name:'HM1-printed-transfer-'+new Date().toISOString().replace(/[:.]/g,'-')+'.jpg',mime:'image/jpeg'},{source:'hm1-printed-transfer',kinds:['printed','transferred'],width:photo.width,height:photo.height,deferDeviceCopy:true,deferOrientation:true});
}
/** Preserve exact received JPEG bytes; never call this for an uploaded print or an arbitrary file. */
export async function saveHm1PrintedTransfer(photo:ReceivedHm1Photo,rotation?:PreviewRotation,location?:LocationTag):Promise<GalleryItem>{
 const bytes=copyReceivedHm1Photo(photo);
 if(rotation!==undefined&&!isPostviewRotation(rotation))throw Error('Invalid printed-photo rotation.');
 return save({bytes,name:'HM1-printed-transfer-'+new Date().toISOString().replace(/[:.]/g,'-')+'.jpg',mime:'image/jpeg'},{source:'hm1-printed-transfer',location,kinds:['printed','transferred'],width:photo.width,height:photo.height,postviewRotation:rotation});
}
export async function rotateGalleryPostview(id:string):Promise<GalleryItem>{
  return serialize(async()=>{
    const rows=await index(),old=rows.find(r=>r.id===id);
    if(!old||!hasCameraOrientation(old.sources))throw Error('Camera photo not found.');
    const r=await orientPostview(old,old.postviewRotation===undefined?defaultCameraRotation(old):rotatePreview(old.postviewRotation));
    const item=await hydrate(r);
    if(item.orientationUnavailable)throw Error('Could not read rotated view. Original preserved.');
    await AsyncStorage.setItem(INDEX,JSON.stringify(rows.map(row=>row.id===id?r:row)));
    return item;
  });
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
export async function listGallery():Promise<{items:GalleryItem[];unavailable:number;orientationUnavailable:number}> {
  return serialize(async()=>{
    const rows=await index();
    // Pre-rotation camera saves have no orientation metadata. Migrate these
    // only, using the confirmed post-view default and landscape-only printed-transfer default. Other originals never change.
    let changed=false;
    for(let i=0;i<rows.length;i++){
      const r=rows[i];if(!hasCameraOrientation(r.sources))continue;
      try{
        const oriented=await orientPostview(r,r.postviewRotation??defaultCameraRotation(r));
        if(oriented!==r){rows[i]=oriented;changed=true;}
      }catch{/* Keep the original accessible; viewer offers a manual retry. */}
    }
    if(changed)await AsyncStorage.setItem(INDEX,JSON.stringify(rows));
    const results=await Promise.allSettled(rows.map(hydrate));
    const items=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]).sort((a,b)=>b.addedAt-a.addedAt);
    return {items,unavailable:results.length-items.length+items.filter(x=>x.audioUnavailable).length,orientationUnavailable:items.filter(x=>x.orientationUnavailable).length};
  });
}

export async function retryDeviceCopy(id:string):Promise<GalleryItem>{
 return serialize(async()=>{
  const rows=await index();let r=rows.find(r=>r.id===id);if(!r)throw Error('Photo not found.');
  if(r.deviceCopy==='saved'||r.deviceCopy==='already-device')return hydrate(r);
  const bytes=await originalBytes({uri:await fileUri(r.photo),name:r.photo.name,size:r.photo.size});
  if(hash(bytes)!==r.photo.hash)throw Error('Original failed integrity check.');
  try{r={...r,deviceCopy:await copyToDevice(r,bytes)};}catch{r={...r,deviceCopy:'failed'};}
  const record=r;await AsyncStorage.setItem(INDEX,JSON.stringify(rows.map(row=>row.id===id?record:row)));return hydrate(record);
 });
}
export async function tagGalleryLocation(id:string,coordinates:Coordinates|null):Promise<GalleryItem>{
 if(coordinates&&!validCoordinates(coordinates))throw Error('Invalid latitude or longitude.');
 return serialize(async()=>{
  const rows=await index(),old=rows.find(r=>r.id===id);if(!old)throw Error('Photo not found.');
  const r={...old,location:coordinates?{...coordinates,taggedAt:Date.now()}:undefined};
  await AsyncStorage.setItem(INDEX,JSON.stringify(rows.map(row=>row.id===id?r:row)));return hydrate(r);
 });
}
