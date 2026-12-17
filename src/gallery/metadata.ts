import {load} from 'exifreader';
import type {PreviewRotation} from '../previewOrientation';
export type Coordinates={latitude:number;longitude:number};
export type PhotoMetadata={make?:string;model?:string;iso?:string;exposure?:string;aperture?:string;focalLength?:string;flash?:string;whiteBalance?:string;captureTime?:string;exposureBias?:string;gps?:Coordinates;orientation?:string;exifPresent:boolean;unreadable?:boolean};
export type LocationTag=Coordinates&{taggedAt:number};
export const validCoordinates=(p:unknown):p is Coordinates=>{
 const v=p as Coordinates|undefined;
 return !!v&&Number.isFinite(v.latitude)&&Math.abs(v.latitude)<=90&&Number.isFinite(v.longitude)&&Math.abs(v.longitude)<=180;
};
export function readPhotoMetadata(bytes:Uint8Array):PhotoMetadata{
 try{
  const tags=load(bytes,{expanded:true,includeTags:{exif:true},decompress:{maxDecompressedSize:1024*1024}});
  const exif=tags.exif;
  const field=(...keys:string[])=>{
   for(const key of keys){const tag=(exif as Record<string,{description?:unknown}>|undefined)?.[key];if(typeof tag?.description==='string'&&tag.description.trim())return tag.description.trim().slice(0,180);}
   return undefined;
  };
  const gps=tags.gps?{latitude:tags.gps.Latitude,longitude:tags.gps.Longitude}:undefined;
  return {exifPresent:!!exif&&Object.keys(exif).length>0,make:field('Make'),model:field('Model'),iso:field('ISOSpeedRatings','PhotographicSensitivity','ISO'),exposure:field('ExposureTime'),aperture:field('FNumber'),focalLength:field('FocalLength'),flash:field('Flash'),whiteBalance:field('WhiteBalance'),captureTime:field('DateTimeOriginal','DateTimeDigitized'),exposureBias:field('ExposureBiasValue'),orientation:field('Orientation'),gps:validCoordinates(gps)?gps:undefined};
 }catch{return {exifPresent:false,unreadable:true};}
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
   const tiff=bytes.slice(at+10,end),v=new DataView(tiff.buffer);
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
 const tiff=new Uint8Array(26),v=new DataView(tiff.buffer);v.setUint16(0,0x4949);v.setUint16(2,42,true);v.setUint32(4,8,true);v.setUint16(8,1,true);makeEntry(v,10,true);
 return join(bytes.subarray(0,2),segment(tiff),bytes.subarray(2));
}
