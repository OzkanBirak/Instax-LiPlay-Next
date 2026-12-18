import {load} from 'exifreader';
import type {PreviewRotation} from '../previewOrientation';
export type Coordinates={latitude:number;longitude:number};
export type PhotoMetadata={version?:2;make?:string;model?:string;iso?:string;exposure?:string;aperture?:string;focalLength?:string;flash?:string;whiteBalance?:string;captureTime?:string;exposureBias?:string;gps?:Coordinates;orientation?:string;exifPresent:boolean;unreadable?:boolean};
export type LocationTag=Coordinates&{taggedAt:number;source?:'transfer'|'manual'};
export const validCoordinates=(p:unknown):p is Coordinates=>{
 const v=p as Coordinates|undefined;
 return !!v&&Number.isFinite(v.latitude)&&Math.abs(v.latitude)<=90&&Number.isFinite(v.longitude)&&Math.abs(v.longitude)<=180;
};
const aliases:Record<string,string[]>={make:['Make','CameraMake','tiff:Make'],model:['Model','CameraModel','tiff:Model'],iso:['ISOSpeedRatings','PhotographicSensitivity','ISO','ISO Speed Ratings','exif:ISOSpeedRatings'],exposure:['ExposureTime','Exposure Time','exif:ExposureTime'],aperture:['FNumber','F-Number','ApertureValue','exif:FNumber'],focalLength:['FocalLength','Focal Length','exif:FocalLength'],flash:['Flash','exif:Flash'],whiteBalance:['WhiteBalance','White Balance','exif:WhiteBalance'],captureTime:['DateTimeOriginal','DateTimeDigitized','DateTime','exif:DateTimeOriginal'],exposureBias:['ExposureBiasValue','Exposure Bias','ExposureCompensation'],orientation:['Orientation']};
function asText(value:unknown):string|undefined{
 if(typeof value==='number'&&Number.isFinite(value))return String(value);
 if(typeof value==='string'&&value.trim())return value.trim().slice(0,180);
 if(Array.isArray(value)){
  if(value.length===1)return asText(value[0]);
  if(value.length<=4&&value.every(v=>typeof v==='number'&&Number.isFinite(v)))return value.join('/');
 }
 return undefined;
}
function normalize(groups:unknown[]):PhotoMetadata{
 const values:Record<string,unknown>={};
 for(const group of groups)if(group&&typeof group==='object'){
  for(const [key,value] of Object.entries(group as Record<string,unknown>))if(!(key in values))values[key]=value;
 }
 const find=(keys:string[])=>{for(const key of keys){const tag=values[key];const obj=tag as {description?:unknown;value?:unknown}|undefined;const text=asText(obj?.description)??asText(obj?.value)??asText(tag);if(text)return text;}return undefined;};
 const result:PhotoMetadata={version:2,exifPresent:Object.keys(values).length>0};
 for(const [key,keys] of Object.entries(aliases)){const v=find(keys);if(v)(result as Record<string,unknown>)[key]=v;}
 return result;
}
export function nativePhotoMetadata(exif:unknown,location?:unknown):PhotoMetadata{
 const n=exif as Record<string,unknown>|undefined;
 const result=normalize([n,n?.['{Exif}'],n?.['{TIFF}'],n?.['{GPS}'],n?.Exif,n?.TIFF]);
 if(validCoordinates(location))result.gps=location;
 return result;
}
export function combineMetadata(primary:PhotoMetadata,secondary?:PhotoMetadata):PhotoMetadata{
 const result={...secondary,...Object.fromEntries(Object.entries(primary).filter(([,value])=>value!==undefined)),version:2 as const,exifPresent:primary.exifPresent||!!secondary?.exifPresent};
 if(secondary?.exifPresent)result.unreadable=false;
 return result;
}
export function readPhotoMetadata(bytes:Uint8Array):PhotoMetadata{
 try{
  // Use a zero-offset ArrayBuffer: some decoders/JS runtimes mishandle sliced typed arrays.
  const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer;
  const tags=load(buffer,{expanded:true,decompress:{maxDecompressedSize:1024*1024}});
  const exif=normalize([tags.exif,tags.xmp]);
  exif.exifPresent=!!tags.exif&&Object.keys(tags.exif).length>0;
  const gps=tags.gps?{latitude:tags.gps.Latitude,longitude:tags.gps.Longitude}:undefined;
  if(validCoordinates(gps))exif.gps=gps;
  return exif;
 }catch{return {version:2,exifPresent:false,unreadable:true};}
}
/** Copy JPEG losslessly, changing only its EXIF orientation. Preserve all existing
 * metadata segments, TIFF offsets, thumbnails and compressed scan data. */
export function jpegWithOrientation(bytes:Uint8Array,rotation:PreviewRotation):Uint8Array{
 if(rotation===0)return bytes.slice();
 if(bytes[0]!==255||bytes[1]!==216)throw Error('Expected JPEG.');
 const orientation=rotation===90?6:rotation===180?3:rotation===270?8:0;
 if(!orientation)throw Error('Invalid rotation.');
 const join=(...parts:Uint8Array[])=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const part of parts){out.set(part,i);i+=part.length;}return out;};
 const exifHeader=Uint8Array.of(69,120,105,102,0,0);
 const segment=(tiff:Uint8Array)=>{const len=tiff.length+8;if(len>65535)throw Error('EXIF too large to add orientation.');return join(Uint8Array.of(255,225,len>>8,len&255),exifHeader,tiff);};
 const makeEntry=(v:DataView,at:number,little:boolean)=>{v.setUint16(at,0x112,little);v.setUint16(at+2,3,little);v.setUint32(at+4,1,little);v.setUint16(at+8,orientation,little);v.setUint16(at+10,0,little);};
 for(let at=2;at+4<=bytes.length;){
  if(bytes[at]!==255)throw Error('Invalid JPEG marker.');
  const marker=bytes[at+1];if(marker===218||marker===217)break;
  if(marker===255){at++;continue;}
  const len=bytes[at+2]*256+bytes[at+3],end=at+2+len;
  if(len<2||end>bytes.length)throw Error('Invalid JPEG segment.');
  if(marker===225&&exifHeader.every((b,i)=>bytes[at+4+i]===b)){
   const tiff=Uint8Array.from(bytes.subarray(at+10,end)),v=new DataView(tiff.buffer,tiff.byteOffset,tiff.byteLength);
   const little=v.getUint16(0)===0x4949;
   if((!little&&v.getUint16(0)!==0x4d4d)||v.getUint16(2,little)!==42)throw Error('Invalid EXIF TIFF.');
   const offset=v.getUint32(4,little),count=v.getUint16(offset,little),next=offset+2+count*12;
   if(offset<8||count>4096||next+4>tiff.length)throw Error('Invalid EXIF directory.');
   for(let i=0;i<count;i++){const entry=offset+2+i*12;if(v.getUint16(entry,little)===0x112){
    if(v.getUint16(entry+2,little)!==3||v.getUint32(entry+4,little)!==1)throw Error('Unsupported EXIF orientation.');
    v.setUint16(entry+8,orientation,little);
    return join(bytes.subarray(0,at),segment(tiff),bytes.subarray(end));
   }}
   // Append a replacement IFD0 (offsets in existing entries still reference the original TIFF).
   const newOffset=tiff.length+(tiff.length%2),out=new Uint8Array(newOffset+2+(count+1)*12+4);out.set(tiff);
   const d=new DataView(out.buffer);d.setUint32(4,newOffset,little);d.setUint16(newOffset,count+1,little);
   let inserted=false,w=newOffset+2;
   for(let i=0;i<count;i++){const entry=offset+2+12*i;if(!inserted&&v.getUint16(entry,little)>0x112){makeEntry(d,w,little);w+=12;inserted=true;}out.set(tiff.subarray(entry,entry+12),w);w+=12;}
   if(!inserted){makeEntry(d,w,little);w+=12;}d.setUint32(w,v.getUint32(next,little),little);
   return join(bytes.subarray(0,at),segment(out),bytes.subarray(end));
  }
  at=end;
 }
 const tiff=new Uint8Array(26),v=new DataView(tiff.buffer,tiff.byteOffset,tiff.byteLength);v.setUint16(0,0x4949);v.setUint16(2,42,true);v.setUint32(4,8,true);v.setUint16(8,1,true);makeEntry(v,10,true);
 return join(bytes.subarray(0,2),segment(tiff),bytes.subarray(2));
}

/** Add a GPS directory to a device-copy JPEG, without re-encoding pixels or
 * relocating any existing TIFF data. Never overwrite an existing GPS IFD. */
export function jpegWithTransferGps(bytes:Uint8Array,coords:Coordinates):Uint8Array{
 if(!validCoordinates(coords)||bytes[0]!==255||bytes[1]!==216)throw Error('Invalid JPEG or location.');
 const header=Uint8Array.of(69,120,105,102,0,0);
 let start=2,end=2,tiff:Uint8Array|undefined;
 for(let pos=2;pos+4<=bytes.length;){
  if(bytes[pos]!==255)throw Error('Invalid JPEG marker.');
  const marker=bytes[pos+1];if(marker===218||marker===217)break;if(marker===255){pos++;continue;}
  const len=bytes[pos+2]*256+bytes[pos+3],next=pos+2+len;
  if(len<2||next>bytes.length)throw Error('Invalid JPEG segment.');
  if(marker===225&&header.every((b,i)=>bytes[pos+4+i]===b)){start=pos;end=next;tiff=bytes.slice(pos+10,next);break;}
  pos=next;
 }
 if(!tiff)tiff=Uint8Array.of(73,73,42,0,8,0,0,0,0,0,0,0,0,0);
 const old=new DataView(tiff.buffer,tiff.byteOffset,tiff.byteLength),le=old.getUint16(0)===0x4949;
 if((!le&&old.getUint16(0)!==0x4d4d)||old.getUint16(2,le)!==42)throw Error('Invalid TIFF.');
 const offset=old.getUint32(4,le),count=old.getUint16(offset,le),next=offset+2+count*12;
 if(offset<8||count>4096||next+4>tiff.length)throw Error('Invalid EXIF directory.');
 const entries=Array.from({length:count},(_,i)=>offset+2+i*12);
 if(entries.some(at=>old.getUint16(at,le)===0x8825))return bytes.slice();
 const ifd=tiff.length+tiff.length%2,gps=ifd+2+(count+1)*12+4,rationals=gps+2+5*12+4;
 const fresh=new Uint8Array(rationals+48),v=new DataView(fresh.buffer);fresh.set(tiff);
 v.setUint32(4,ifd,le);v.setUint16(ifd,count+1,le);
 const entry=(at:number,tag:number,type:number,n:number,value:number)=>{v.setUint16(at,tag,le);v.setUint16(at+2,type,le);v.setUint32(at+4,n,le);v.setUint32(at+8,value,le);};
 let w=ifd+2,inserted=false;
 for(const at of entries){if(!inserted&&old.getUint16(at,le)>0x8825){entry(w,0x8825,4,1,gps);w+=12;inserted=true;}fresh.set(tiff.subarray(at,at+12),w);w+=12;}
 if(!inserted){entry(w,0x8825,4,1,gps);w+=12;}v.setUint32(w,old.getUint32(next,le),le);
 v.setUint16(gps,5,le);const first=gps+2;
 entry(first,0,1,4,0);fresh.set([2,3,0,0],first+8);
 const axis=(value:number,ref:number,tag:number,at:number,data:number)=>{
  entry(at,ref,2,2,0);fresh[at+8]=value<0?(ref===1?83:87):(ref===1?78:69);
  entry(at+12,tag,5,3,data);
  const total=Math.round(Math.abs(value)*3600000000),deg=Math.floor(total/3600000000),min=Math.floor((total-deg*3600000000)/60000000),sec=total-deg*3600000000-min*60000000;
  [deg,1,min,1,sec,1000000].forEach((n,i)=>v.setUint32(data+i*4,n,le));
 };
 axis(coords.latitude,1,2,first+12,rationals);axis(coords.longitude,3,4,first+36,rationals+24);
 const len=fresh.length+8;if(len>65535)throw Error('EXIF too large to add GPS.');
 const out=new Uint8Array(bytes.length-(end-start)+len+2);out.set(bytes.subarray(0,start));out.set([255,225,len>>8,len&255],start);out.set(header,start+4);out.set(fresh,start+10);out.set(bytes.subarray(end),start+len+2);return out;
}
