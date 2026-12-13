import {localStampNow,normalizeStampTime} from './printAnnotations';
export type PhotoOrigin='file'|'gallery'|'instax'|'device-camera'|'remote-demo'|'remote-camera'|'archive';
export type PhotoTiming={origin:PhotoOrigin;eventTime:string;fileModified?:number;libraryDate?:number;assetId?:string;pickerExif?:Record<string,unknown>|null;confirmedCapture?:string;confirmedOffset?:string|null};
export type StampSource='auto'|'now'|'manual';
export type AutomaticStamp={value:string;label:string;offset:string|null;isCaptureTime:boolean};
const empty:AutomaticStamp={value:'',label:'Capture date unavailable',offset:null,isCaptureTime:false};
const validOffset=(v:unknown)=>typeof v==='string'&&/^[+-](?:0[0-9]|1[0-3]):[0-5][0-9]$|^[+-]14:00$/.test(v)?v:null;
export function exifFromPicker(exif:Record<string,unknown>|null|undefined):{local:string;offset:string|null}|null{
  const nested=exif?.['{Exif}'];
  const data=nested&&typeof nested==='object'?nested as Record<string,unknown>:exif;
  const value=data?.DateTimeOriginal;
  const local=typeof value==='string'?normalizeStampTime(value):null;
  return local?{local,offset:validOffset(data?.OffsetTimeOriginal)}:null;
}
export function automaticStamp(input:PhotoTiming|null,original:{local:string;offset:string|null}|null=null):AutomaticStamp{
  if(!input)return empty;
  const event=normalizeStampTime(input.eventTime)||'';
  // A confirmed archive time and an actual shutter event outrank metadata from a reused image.
  if(input.origin==='archive'){
    const local=normalizeStampTime(input.confirmedCapture||'');
    return local?{value:local,label:'Confirmed archive capture time',offset:validOffset(input.confirmedOffset),isCaptureTime:true}:empty;
  }
  if(input.origin==='remote-demo'||input.origin==='remote-camera'){
    return {value:event,label:input.origin==='remote-demo'?'Remote demo shutter time (device clock)':'Remote shutter time (device clock)',offset:null,isCaptureTime:false};
  }
  const candidate=original&&normalizeStampTime(original.local)?original:exifFromPicker(input.pickerExif);
  if(candidate){
    return {value:normalizeStampTime(candidate.local)!,label:input.origin==='instax'?'Original LiPlay photo EXIF capture time':'Original photo EXIF capture time',offset:validOffset(candidate.offset),isCaptureTime:true};
  }
  if(input.origin==='instax')return {...empty,label:'Original LiPlay capture time unavailable. Enter it manually or choose current time.'};
  if(input.origin==='device-camera')return {value:event,label:'Device camera capture return time (device clock)',offset:null,isCaptureTime:false};
  if(typeof input.libraryDate==='number'&&Number.isFinite(input.libraryDate)&&input.libraryDate>0){
    const date=new Date(input.libraryDate);
    if(Number.isFinite(date.getTime())&&date.getFullYear()>=1900&&date.getFullYear()<=9999)return {value:localStampNow(date),label:'Device photo library date (not verified EXIF capture time)',offset:null,isCaptureTime:false};
  }
  if(typeof input.fileModified==='number'&&Number.isFinite(input.fileModified)&&input.fileModified>0){
    const date=new Date(input.fileModified);
    if(Number.isFinite(date.getTime())&&date.getFullYear()>=1900&&date.getFullYear()<=9999)return {value:localStampNow(date),label:'File modification date (not verified capture time)',offset:null,isCaptureTime:false};
  }
  return {value:event,label:'Device import time (original capture date unavailable)',offset:null,isCaptureTime:false};
}
export function editedPhotoName(date=new Date(),suffix=''){
  return 'instax-'+localStampNow(date).replace('T','_').replace(/:/g,'-')+(suffix?'-'+suffix.replace(/[^a-zA-Z0-9]/g,''):'')+'.png';
}
