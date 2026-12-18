import type {PhotoMetadata,LocationTag} from './metadata';
import {orientedImageDimensions,type PreviewRotation} from '../previewOrientation';
// Gallery entries are content-addressed. Categories are independent, not mutually exclusive.
export const GALLERY_KINDS = ['printed', 'sound', 'transferred', 'edited'] as const;
export type GalleryKind = typeof GALLERY_KINDS[number];
export type GallerySource = 'camera-export' | 'device-import' | 'studio-export' | 'sound-archive' | 'camera-session' | 'remote-postview' | 'hm1-print' | 'hm1-printed-transfer';
export type MediaFile = { hash: string; name: string; mime: string; extension: string; size: number };
export type GalleryCapture = { local: string; offset: string | null; source: 'exif' | 'user-confirmed' };
export type GalleryRecord = {
  id: string; photo: MediaFile; audio?: MediaFile; kinds: GalleryKind[]; sources: GallerySource[];
  deviceCopy?:'saved'|'already-device'|'failed'|'unsupported'; metadata?:PhotoMetadata; sourceMetadata?:PhotoMetadata; location?:LocationTag;
  postviewRotation?: PreviewRotation; displayPhoto?: MediaFile;
  addedAt: number; sourceDate?: number; capture?: GalleryCapture; archiveManifest?: string; width?: number; height?: number;
};
export type GalleryItem = GalleryRecord & { uri: string; displayUri?: string; orientationUnavailable?: boolean; audioUri?: string; audioUnavailable?: boolean };
export type DevicePhoto = { id: string; uri: string; name: string; width: number; height: number; date?: number };
export type GalleryPhoto = { id: string; uri: string; name: string; kinds: GalleryKind[]; date?: number; local?: GalleryItem; device?: DevicePhoto };
export type MediaInput = { uri: string; name: string; mime?: string | null; size?: number | null; metadata?:PhotoMetadata };
export function isPostviewRotation(value:unknown):value is PreviewRotation{return value===0||value===90||value===180||value===270;}
// Keep the existing on-disk postviewRotation key for both scoped camera sources.
export const hasCameraOrientation=(sources:readonly GallerySource[])=>sources.includes('remote-postview')||sources.includes('hm1-printed-transfer');
export function postviewDimensions(rotation:PreviewRotation,width=800,height=600){return orientedImageDimensions(width,height,rotation);}
export const MAX_MEDIA_BYTES = 64 * 1024 * 1024;
const images: Record<string, string> = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',heif:'image/heif',gif:'image/gif',bmp:'image/bmp',avif:'image/avif',tif:'image/tiff',tiff:'image/tiff'};
const sounds: Record<string, string> = {wav:'audio/wav',m4a:'audio/mp4',mp3:'audio/mpeg',aac:'audio/aac',ogg:'audio/ogg',opus:'audio/opus',flac:'audio/flac',amr:'audio/amr','3gp':'audio/3gpp',mp4:'audio/mp4'};
export function mediaFormat(name: string, mime: string | null | undefined, role: 'photo' | 'audio') {
  const formats = role === 'photo' ? images : sounds;
  const extension = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  const inferred = extension && Object.prototype.hasOwnProperty.call(formats,extension) ? extension : Object.keys(formats).find(k => formats[k] === mime);
  if (!inferred || !formats[inferred]) throw Error('Unsupported ' + role + ' file format.');
  if (mime && mime !== 'application/octet-stream' && !mime.startsWith(role === 'photo' ? 'image/' : 'audio/') &&
      !(role === 'audio' && ['video/mp4','video/3gpp'].includes(mime))) throw Error('File type does not match ' + role + '.');
  return { extension: inferred === 'jpeg' ? 'jpg' : inferred, mime: formats[inferred] };
}
/** Bounded signature check before an original is published to the image grid. */
export function assertPhotoHeader(bytes:Uint8Array,extension:string){
  const prefix=(...values:number[])=>values.every((value,i)=>bytes[i]===value);
  const at=(n:number,value:string)=>bytes.length>=n+value.length&&Array.from(value).every((v,i)=>bytes[n+i]===v.charCodeAt(0));
  const formats:Record<string,boolean>={
    jpg:prefix(255,216,255),png:prefix(137,80,78,71,13,10,26,10),
    gif:at(0,'GIF87a')||at(0,'GIF89a'),webp:at(0,'RIFF')&&at(8,'WEBP'),bmp:at(0,'BM'),
    tif:prefix(73,73,42,0)||prefix(77,77,0,42),tiff:prefix(73,73,42,0)||prefix(77,77,0,42),
    heic:at(4,'ftyp'),heif:at(4,'ftyp'),avif:at(4,'ftyp')
  };
  if(!formats[extension])throw Error('The selected image header does not match its file format.');
}
export function assertMediaSize(size: number) {
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_MEDIA_BYTES) throw Error('Select a nonempty file under 64 MB.');
}
export function mergeRecord(old: GalleryRecord | undefined, next: GalleryRecord): GalleryRecord {
  if (old && old.id !== next.id) throw Error('Photo identity mismatch.');
  if (old?.audio && next.audio && old.audio.hash !== next.audio.hash) throw Error('This photo already has a different recording. The original pair was not changed.');
  const audio = old?.audio || next.audio;
  const kinds = GALLERY_KINDS.filter(k => k === 'sound' ? !!audio : old?.kinds.includes(k) || next.kinds.includes(k));
  return {...next, ...old, audio, kinds, sources:[...new Set([...(old?.sources || []), ...next.sources])],
    metadata:next.metadata?.version===2?next.metadata:old?.metadata??next.metadata, sourceMetadata:old?.sourceMetadata??next.sourceMetadata,
    capture:old?.capture || next.capture, archiveManifest:old?.archiveManifest || next.archiveManifest, sourceDate:old?.sourceDate ?? next.sourceDate,
    width:old?.width ?? next.width, height:old?.height ?? next.height};
}
export const isHash = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
export function fileKey(file: MediaFile) {
  if (!isHash(file.hash) || !/^[a-z0-9]{2,5}$/.test(file.extension)) throw Error('Invalid gallery file reference.');
  return file.hash + '.' + file.extension;
}
export function visibleKinds(record: GalleryRecord): GalleryKind[] {return GALLERY_KINDS.filter(k => record.kinds.includes(k));}
export function isGalleryRecord(value: unknown): value is GalleryRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as GalleryRecord;
  const file = (f: MediaFile | undefined, role: 'photo' | 'audio') => {
    if (!f || typeof f.name !== 'string' || typeof f.mime !== 'string' || !isHash(f.hash)) return false;
    try { assertMediaSize(f.size); return mediaFormat(f.name, f.mime, role).extension === f.extension; } catch { return false; }
  };
  return isHash(r.id) && r.photo?.hash === r.id && file(r.photo,'photo') &&
    (!r.audio || file(r.audio,'audio')) && Array.isArray(r.kinds) && r.kinds.every(k => GALLERY_KINDS.includes(k)) &&
    r.kinds.includes('sound') === !!r.audio && Array.isArray(r.sources) &&
    r.sources.every(s => ['camera-export','device-import','studio-export','sound-archive','camera-session','remote-postview','hm1-print','hm1-printed-transfer'].includes(s)) &&
    (r.postviewRotation===undefined? r.displayPhoto===undefined :
      isPostviewRotation(r.postviewRotation)&&hasCameraOrientation(r.sources)&&r.photo.extension==='jpg'&&
      (r.postviewRotation===0?r.displayPhoto===undefined:!!r.displayPhoto&&r.displayPhoto.extension==='png'&&file(r.displayPhoto,'photo'))) &&
    Number.isFinite(r.addedAt) && (r.archiveManifest===undefined||(typeof r.archiveManifest==='string'&&r.archiveManifest.length<=65536)) && (!r.capture || (typeof r.capture.local === 'string' &&
      (r.capture.offset === null || typeof r.capture.offset === 'string') &&
      ['exif','user-confirmed'].includes(r.capture.source)));
}
export function localPhoto(item: GalleryItem): GalleryPhoto {
  return {id:item.id, uri:item.displayUri||item.uri, name:item.photo.name, kinds:visibleKinds(item), date:item.sourceDate || item.addedAt, local:item};
}
export function devicePhoto(item: DevicePhoto): GalleryPhoto {
  return {id:'device:'+item.id, uri:item.uri, name:item.name, kinds:[], date:item.date, device:item};
}

export function deviceCopyMessage(item:GalleryItem):string {
 if(item.deviceCopy==='saved')return 'Saved to Gallery and device photos.';
 if(item.deviceCopy==='already-device')return 'Saved to Gallery. Original is already in device photos.';
 if(item.deviceCopy==='failed')return 'Saved to Gallery. Device copy failed — retry in photo details.';
 return 'Saved to Gallery. Use Export original to download or share.';
}
