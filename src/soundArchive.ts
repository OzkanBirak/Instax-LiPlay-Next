import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import QRCode from 'qrcode';
import jsQR from 'jsqr';

export const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
export const MAX_ARCHIVE_BYTES=32*1024*1024;
export const MAX_ZIP_BYTES=MAX_ARCHIVE_BYTES+128*1024;
export type Media={name:string;mime:string;bytes:Uint8Array};
export type CaptureTime={local:string;offset:string|null;source:'exif'|'user-confirmed'};
export type ArchiveFile=Media&{sha256:string;role:'photo'|'sound'|'manifest'};
export type Archive={id:string;folderName:string;year:string;month:string;files:ArchiveFile[];capture:CaptureTime};
export function hash(bytes:Uint8Array){return bytesToHex(sha256(bytes));}
export function captureTime(local:string,offset:string,source:CaptureTime['source']):CaptureTime{
  const m=/^(\d{4})[-:]([0-9]{2})[-:]([0-9]{2})[T ]([0-9]{2}):([0-9]{2}):([0-9]{2})$/.exec(local.trim());
  if(!m)throw new Error('Enter capture time as YYYY-MM-DD HH:mm:ss.');
  const [y,mo,d,h,mi,s]=m.slice(1).map(Number);
  const date=new Date(Date.UTC(y,mo-1,d,h,mi,s));
  if(y<1900||date.getUTCFullYear()!==y||date.getUTCMonth()!==mo-1||date.getUTCDate()!==d||date.getUTCHours()!==h||date.getUTCMinutes()!==mi||date.getUTCSeconds()!==s)throw new Error('Invalid capture date or time.');
  const tz=offset.trim();
  if(tz&&!/^[+-](?:0[0-9]|1[0-3]):[0-5][0-9]$|^[+-]14:00$/.test(tz))throw new Error('Enter a timezone offset such as +03:00, or leave it blank.');
  return {local:m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':'+m[6],offset:tz||null,source};
}
// Minimal bounded JPEG EXIF reader. Unknown timestamps remain unknown; file modification time is not capture time.
export function readExifCapture(bytes:Uint8Array):CaptureTime|null {
  try{
    const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if(dv.getUint16(0)!==0xffd8)return null;
    let pos=2;
    while(pos+4<=bytes.length&&bytes[pos]===255){
      const marker=bytes[pos+1];if(marker===0xda||marker===0xd9)break;
      const length=dv.getUint16(pos+2);const end=pos+2+length;const start=pos+4;
      if(length<2||end>bytes.length)break;
      if(marker===0xe1&&String.fromCharCode(...bytes.slice(start,start+6))==='Exif\0\0'){
        const t=start+6,le=dv.getUint16(t)===0x4949;
        if(!le&&dv.getUint16(t)!==0x4d4d)return null;
        const u16=(p:number)=>{if(p<t||p+2>end)throw Error();return dv.getUint16(p,le);};
        const u32=(p:number)=>{if(p<t||p+4>end)throw Error();return dv.getUint32(p,le);};
        if(u16(t+2)!==42)return null;
        const entries=(offset:number)=>{const p=t+offset,n=u16(p);if(n>512||p+2+n*12>end)throw Error();return Array.from({length:n},(_,i)=>p+2+i*12);};
        const exif=entries(u32(t+4)).find(p=>u16(p)===0x8769);
        if(exif===undefined)return null;
        const fields=entries(u32(exif+8));
        const ascii=(tag:number)=>{const p=fields.find(v=>u16(v)===tag);if(p===undefined||u16(p+2)!==2)return '';const n=u32(p+4),a=n<=4?p+8:t+u32(p+8);if(n<1||n>40||a<t||a+n>end)throw Error();return String.fromCharCode(...bytes.slice(a,a+n)).replace(/\0.*$/,'').trim();};
        const value=ascii(0x9003);if(!value)return null;
        return captureTime(value,ascii(0x9011),'exif');
      }
      pos=end;
    }
  }catch{}
  return null;
}
const mediaExtension=(m:Media,role:'photo'|'sound')=>{
  const ext=m.name.toLowerCase().match(/\.([a-z0-9]{1,8})$/)?.[1];
  const allowed=role==='photo'?['jpg','jpeg','png','heic','heif','webp']:['m4a','mp3','wav','aac','ogg','opus','flac','amr','3gp','mp4'];
  if(!ext||!allowed.includes(ext))throw new Error('Unsupported '+role+' file extension.');
  if(!m.mime.startsWith(role==='photo'?'image/':'audio/')&&m.mime!=='application/octet-stream'&&!(role==='sound'&&['video/mp4','video/3gpp'].includes(m.mime)))throw new Error('File type does not match '+role+'.');
  return ext;
};
export function buildArchive(photo:Media,sound:Media,capture:CaptureTime):Archive{
  if(!photo.bytes.length||!sound.bytes.length||photo.bytes.length+sound.bytes.length>MAX_ARCHIVE_BYTES)throw new Error('Select nonempty files with a combined size of 32 MB or less.');
  const p:ArchiveFile={...photo,name:'photo.'+mediaExtension(photo,'photo'),sha256:hash(photo.bytes),role:'photo'};
  const a:ArchiveFile={...sound,name:'sound.'+mediaExtension(sound,'sound'),sha256:hash(sound.bytes),role:'sound'};
  const id=hash(strToU8(JSON.stringify([p.sha256,a.sha256,capture.local,capture.offset])));
  const folderName=capture.local.replace('T','_').replace(/:/g,'-')+'_'+id.slice(0,8);
  const manifest=strToU8(JSON.stringify({schemaVersion:1,captureId:id,captureTime:capture.local,timezoneOffset:capture.offset,timestampSource:capture.source,pairingSource:'user-confirmed',photo:{name:p.name,originalName:photo.name,sha256:p.sha256,mime:p.mime},audio:{name:a.name,originalName:sound.name,sha256:a.sha256,mime:a.mime},camera:{model:'instax mini LiPlay',source:'manual-import-unverified'}},null,2));
  return {id,folderName,year:capture.local.slice(0,4),month:capture.local.slice(0,7),capture,files:[p,a,{name:'manifest.json',mime:'application/json',bytes:manifest,sha256:hash(manifest),role:'manifest'}]};
}
export function archiveZip(a:Archive):Uint8Array{const files:Record<string,Uint8Array>={};for(const f of a.files)files[a.folderName+'/'+f.name]=f.bytes;return zipSync(files,{level:0});}
/** Restore an owner-selected backup without altering its original manifest or file names. */
export function restoreArchive(zip:Uint8Array):Archive {
  if(!zip.length||zip.length>MAX_ZIP_BYTES)throw Error('Backup ZIP is empty or too large.');
  let total=0,count=0;
  const files=unzipSync(zip,{filter:entry=>{
    if(++count>3||!/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_[a-f0-9]{8}\/(?:photo\.[a-z0-9]{1,8}|sound\.[a-z0-9]{1,8}|manifest\.json)$/.test(entry.name))throw Error('Unexpected backup ZIP entry.');
    total+=entry.originalSize;
    if(total>MAX_ZIP_BYTES||(entry.name.endsWith('/manifest.json')&&entry.originalSize>65536))throw Error('Backup ZIP exceeds permitted extraction size.');
    return true;
  }});
  const names=Object.keys(files);
  const manifestName=names.find(n=>n.endsWith('/manifest.json'));
  if(count!==3||names.length!==3||!manifestName)throw Error('Expected exactly three Sound Archive files.');
  const folderName=manifestName.split('/')[0];
  const manifest=JSON.parse(strFromU8(files[manifestName]));
  if(manifest.schemaVersion!==1||manifest.pairingSource!=='user-confirmed'||!['exif','user-confirmed'].includes(manifest.timestampSource))throw Error('Unsupported Sound Archive manifest.');
  const capture=captureTime(manifest.captureTime,manifest.timezoneOffset||'',manifest.timestampSource);
  const media=(role:'photo'|'sound',meta:any):Media=>{
    if(!meta||typeof meta.originalName!=='string'||typeof meta.name!=='string'||typeof meta.mime!=='string'||!meta.name.startsWith(role+'.'))throw Error('Invalid media metadata.');
    const bytes=files[folderName+'/'+meta.name];
    if(!bytes||hash(bytes)!==meta.sha256)throw Error('Backup media checksum mismatch.');
    return {name:meta.originalName,mime:meta.mime,bytes};
  };
  const photo=media('photo',manifest.photo),sound=media('sound',manifest.audio);
  const rebuilt=buildArchive(photo,sound,capture);
  if(rebuilt.id!==manifest.captureId||rebuilt.folderName!==folderName||rebuilt.files[0].name!==manifest.photo.name||rebuilt.files[1].name!==manifest.audio.name)throw Error('Backup capture identity does not match.');
  const bytes=files[manifestName];
  return {...rebuilt,files:[rebuilt.files[0],rebuilt.files[1],{name:'manifest.json',mime:'application/json',role:'manifest',sha256:hash(bytes),bytes}]};
}
export function driveFolderLink(value:string):string {
  const url=value.trim();
  // Preserve resource keys and Google-supplied query parameters. Reject arbitrary hosts, redirects and document links.
  if(!/^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/[A-Za-z0-9_-]+(?:\?[A-Za-z0-9_%=&.~-]+)?$/.test(url)||url.length>240)throw new Error('Enter a direct HTTPS Google Drive folder link.');
  return url;
}
export type QrLayout={url:string;size:number;module:number;side:number;x:number;y:number;bits:number[]};
export function buildQr(value:string):QrLayout{
  return buildLinkQr(driveFolderLink(value));
}
/** New user-hosted sound links; never fetch the link or alter legacy Fujifilm QRs. */
export function buildSoundLinkQr(value:string):QrLayout{
 const input=value.trim();let url:URL;try{url=new URL(input);}catch{throw Error('Enter a public HTTPS playback or sharing link.');}
 if(url.protocol!=='https:'||url.username||url.password||!url.hostname.includes('.')||input.length>240||/\s/.test(input)||Array.from(input).some(c=>c.charCodeAt(0)<32))throw Error('Enter a short HTTPS link without credentials.');
 return buildLinkQr(url.href);
}
function buildLinkQr(url:string):QrLayout{
  const q=QRCode.create(url,{errorCorrectionLevel:'Q'}),size=q.modules.size;
  const module=Math.floor(180/(size+8));
  if(module<3)throw new Error('The URL is too long for a readable QR at this print size.');
  const side=(size+8)*module;
  const result={url,size,module,side,x:600-30-side,y:800-78-side,bits:Array.from(q.modules.data)};
  const pixels=new Uint8ClampedArray(side*side*4);pixels.fill(255);
  paintQr(pixels,side,side,{...result,x:0,y:0});
  if(jsQR(pixels,side,side)?.data!==url)throw new Error('QR validation failed.');
  return result;
}
export function qrRuns(q:QrLayout){
  const runs:{x:number;y:number;w:number;h:number}[]=[];
  for(let y=0;y<q.size;y++)for(let x=0;x<q.size;){if(!q.bits[y*q.size+x]){x++;continue;}const start=x;while(x<q.size&&q.bits[y*q.size+x])x++;runs.push({x:(start+4)*q.module,y:(y+4)*q.module,w:(x-start)*q.module,h:q.module});}
  return runs;
}
export function paintQr(pixels:Uint8Array|Uint8ClampedArray,w:number,h:number,q:QrLayout){
  if(pixels.length!==w*h*4||q.x<0||q.y<0||q.x+q.side>w||q.y+q.side>h)throw new Error('Invalid QR placement.');
  const rect=(x:number,y:number,width:number,height:number,v:number)=>{for(let row=y;row<y+height;row++)for(let col=x;col<x+width;col++){const i=(row*w+col)*4;pixels[i]=pixels[i+1]=pixels[i+2]=v;pixels[i+3]=255;}};
  rect(q.x,q.y,q.side,q.side,255);
  for(const r of qrRuns(q))rect(q.x+r.x,q.y+r.y,r.w,r.h,0);
}
export function verifyPrintQr(pixels:Uint8Array|Uint8ClampedArray,w:number,h:number,q:QrLayout){
  const region=new Uint8ClampedArray(q.side*q.side*4);
  for(let y=0;y<q.side;y++){const start=((q.y+y)*w+q.x)*4;region.set(pixels.subarray(start,start+q.side*4),y*q.side*4);}
  if(jsQR(region,q.side,q.side)?.data!==q.url)throw new Error('Final print QR could not be decoded.');
}
