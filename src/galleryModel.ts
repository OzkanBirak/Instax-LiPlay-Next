// The record stores original bytes separately from metadata. Statuses describe confirmed
// provenance, never inferred from a filename or an RFCOMM connection.
export const GALLERY_STATUSES = ['printed', 'sound', 'transferred', 'edited'] as const;
export type GalleryStatus = typeof GALLERY_STATUSES[number];
export type GalleryCapture = { local: string; offset: string | null; source: 'exif' | 'user-confirmed' };
export type GalleryFile = { key: string; name: string; mime: string; size: number };
export type GalleryRecord = {
  id: string; photo: GalleryFile; statuses: GalleryStatus[]; addedAt: number;
  capture?: GalleryCapture; modifiedAt?: number; libraryDate?: number; width?: number; height?: number;
  audio: GalleryFile[]; manifests: GalleryFile[];
};
export type GalleryInput = {
  name: string; mime: string; bytes: Uint8Array;
  modifiedAt?: number; libraryDate?: number; width?: number; height?: number; capture?: GalleryCapture;
};
export const MAX_GALLERY_BYTES = 64 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 32 * 1024 * 1024;
export const PAGE_SIZE = 60;
export const STATUS_LABEL: Record<GalleryStatus,string> = {printed:'Printed image',sound:'Sound-recorded image',transferred:'Transferred image',edited:'Edited image'};
const imageTypes: Record<string,string> = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',heic:'image/heic',heif:'image/heif',webp:'image/webp',gif:'image/gif',bmp:'image/bmp',avif:'image/avif'};
const audioTypes: Record<string,string> = {wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',ogg:'audio/ogg',opus:'audio/ogg',flac:'audio/flac',amr:'audio/amr','3gp':'audio/3gpp',mp4:'audio/mp4'};
export function mediaType(name:string,mime:string,kind:'photo'|'audio'|'manifest'){
  const table:Record<string,string>=kind==='photo'?imageTypes:kind==='audio'?audioTypes:{json:'application/json'};
  const ext=name.toLowerCase().match(/\.([a-z0-9]{1,8})$/)?.[1]||Object.keys(table).find(k=>table[k]===mime)||'';
  const inferred=table[ext];
  if(!inferred|| (mime && mime!=='application/octet-stream' && !mime.startsWith(kind==='photo'?'image/':kind==='audio'?'audio/':'application/json') && !(kind==='audio'&&['video/mp4','video/3gpp'].includes(mime))))
    throw Error('Unsupported '+kind+' file. Select an original supported media file.');
  return {ext,mime:inferred};
}
export function mergeStatuses(previous:GalleryStatus[],incoming:GalleryStatus[]):GalleryStatus[]{
  return GALLERY_STATUSES.filter(x=>previous.includes(x)||incoming.includes(x));
}
export function mergeFiles(previous:GalleryFile[],incoming:GalleryFile[]):GalleryFile[]{
  const result=[...previous]; const keys=new Set(result.map(x=>x.key));
  for(const item of incoming)if(!keys.has(item.key)){result.push(item);keys.add(item.key);}
  return result;
}
export function mergeRecord(previous:GalleryRecord|undefined,incoming:GalleryRecord):GalleryRecord{
  const audio=mergeFiles(previous?.audio||[],incoming.audio);
  const statuses=mergeStatuses(previous?.statuses||[],incoming.statuses.filter(x=>x!=='sound'));
  return {...incoming,...previous, capture:previous?.capture||incoming.capture, modifiedAt:previous?.modifiedAt??incoming.modifiedAt,
    libraryDate:previous?.libraryDate??incoming.libraryDate,width:previous?.width??incoming.width,height:previous?.height??incoming.height,
    statuses:mergeStatuses(statuses,audio.length?['sound']:[]), audio, manifests:mergeFiles(previous?.manifests||[],incoming.manifests)};
}
export function galleryColumns(width:number){return Math.max(1,Math.min(7,Math.floor((width+6)/128)));}
export function swipeDirection(dx:number,dy:number,vx:number,width:number): -1|0|1 {
  if(Math.abs(dx)<=Math.abs(dy)*1.3||Math.abs(dx)<20)return 0;
  if(Math.abs(dx)<Math.min(100,width*.23)&&Math.abs(vx)<.45)return 0;
  return dx<0?1:-1;
}
export function isFileKey(key:string){return /^[a-f0-9]{64}\.[a-z0-9]{1,8}$/.test(key);}

// Check common container signatures without decoding or resizing the original.
export function validatePhoto(bytes:Uint8Array,ext:string){
  const text=(p:number,n:number)=>String.fromCharCode(...bytes.subarray(p,p+n));
  const iso=/^(heic|heif|avif)$/.test(ext);
  const valid=bytes.length>=12&&(
    (['jpg','jpeg'].includes(ext)&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||
    (ext==='png'&&bytes[0]===137&&text(1,3)==='PNG'&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)||
    (ext==='webp'&&text(0,4)==='RIFF'&&text(8,4)==='WEBP')||
    (ext==='gif'&&['GIF87a','GIF89a'].includes(text(0,6)))||
    (ext==='bmp'&&text(0,2)==='BM')||(iso&&text(4,4)==='ftyp'));
  if(!valid)throw Error('Image header does not match its file type.');
}
