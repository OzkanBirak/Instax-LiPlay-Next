import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex } from '@noble/hashes/utils';

export const SOURCES=['Telegram','WhatsApp','Samsung','Files','Shared'] as const;
export type StickerSource=typeof SOURCES[number];
export type StickerInput={uri:string;name:string;size?:number|null};
export type LibrarySticker={id:string;name:string;source:StickerSource;uri:string;createdAt:number};
export const LIBRARY_KEY='liplay-next-sticker-library-v1';
export const MAX_STICKER_BYTES=8*1024*1024;
export const MAX_BATCH=12;
export const MAX_LIBRARY=120;
export const MAX_LAYERS=24;
export const NORMALIZED_SIDE=512;
export function stickerHash(bytes:Uint8Array){return bytesToHex(sha256(bytes));}
export function cleanStickerName(name:string){return name.replace(/[^\p{L}\p{N} ._()-]/gu,'').trim().slice(0,80)||'Sticker';}
export function inspectSticker(bytes:Uint8Array):{format:'png'|'webp'|'jpeg';width:number;height:number}{
  if(bytes.length<12||bytes.length>MAX_STICKER_BYTES)throw Error('Sticker is empty or exceeds 8 MB.');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const text=(p:number,n:number)=>String.fromCharCode(...bytes.subarray(p,p+n));
  function dimensions(format:'png'|'webp'|'jpeg',width:number,height:number){
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>4096||height>4096||width*height>16000000)throw Error('Image exceeds the 4096-pixel or 16-megapixel limit.');
    return {format,width,height};
  }
  if(view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a){
    if(bytes.length<33||view.getUint32(8)!==13||text(12,4)!=='IHDR')throw Error('Invalid PNG header.');
    let end=false;
    for(let p=8;p+12<=bytes.length;){const n=view.getUint32(p),kind=text(p+4,4);if(n>bytes.length-p-12)throw Error('Truncated PNG.');
      if(kind==='acTL'||kind==='fcTL'||kind==='fdAT')throw Error('Animated PNG: export a still PNG first.');
      p+=n+12;if(kind==='IEND'){end=true;break;}}
    if(!end)throw Error('Truncated PNG.');
    return dimensions('png',view.getUint32(16),view.getUint32(20));
  }
  if(text(0,4)==='RIFF'&&text(8,4)==='WEBP'){
    const end=view.getUint32(4,true)+8;
    if(end!==bytes.length)throw Error('Invalid WebP length.');
    let result:{format:'webp';width:number;height:number}|undefined;
    for(let p=12;p+8<=end;){const kind=text(p,4),n=view.getUint32(p+4,true),d=p+8;if(n>end-d)throw Error('Truncated WebP.');
      if(kind==='ANIM'||kind==='ANMF'||(kind==='VP8X'&&n>=1&&(bytes[d]&2)))throw Error('Animated WebP: export a still frame as PNG first.');
      if(kind==='VP8X'&&n>=10){const u24=(o:number)=>bytes[o]+(bytes[o+1]<<8)+(bytes[o+2]<<16);result=dimensions('webp',1+u24(d+4),1+u24(d+7)) as typeof result;}
      if(!result&&kind==='VP8L'&&n>=5&&bytes[d]===0x2f){const bits=view.getUint32(d+1,true);result=dimensions('webp',(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1) as typeof result;}
      if(!result&&kind==='VP8 '&&n>=10&&bytes[d+3]===0x9d&&bytes[d+4]===1&&bytes[d+5]===0x2a)result=dimensions('webp',view.getUint16(d+6,true)&0x3fff,view.getUint16(d+8,true)&0x3fff) as typeof result;
      p=d+n+(n%2);
    }
    if(result)return result;throw Error('Invalid WebP image.');
  }
  if(bytes[0]===255&&bytes[1]===216){
    for(let p=2;p+4<=bytes.length;){if(bytes[p++]!==255)break;while(p<bytes.length&&bytes[p]===255)p++;const marker=bytes[p++];if(marker===0xda||marker===0xd9||p+2>bytes.length)break;
      const n=view.getUint16(p);if(n<2||p+n>bytes.length)throw Error('Truncated JPEG.');
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&n>=8)return dimensions('jpeg',view.getUint16(p+5),view.getUint16(p+3));
      p+=n;
    }
    throw Error('Invalid JPEG image.');
  }
  throw Error('Only still PNG, WebP and JPEG are supported. Convert TGS, WebM or animated stickers to a still PNG first.');
}
export function fitSticker(width:number,height:number,side=NORMALIZED_SIDE){
  const scale=side/Math.max(width,height),w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  return {width:w,height:h,x:Math.floor((side-w)/2),y:Math.floor((side-h)/2)};
}
export function readLibraryIndex(raw:string|null):LibrarySticker[]{
  if(!raw)return [];
  const value:unknown=JSON.parse(raw);if(!Array.isArray(value)||value.length>MAX_LIBRARY)throw Error('Invalid sticker library index.');
  const seen=new Set<string>();
  return value.map(v=>{
    if(!v||typeof v.id!=='string'||!/^[a-f0-9]{64}$/.test(v.id)||seen.has(v.id)||typeof v.name!=='string'||typeof v.uri!=='string'||!SOURCES.includes(v.source)||typeof v.createdAt!=='number'||!Number.isFinite(v.createdAt))throw Error('Invalid sticker library entry.');
    if(!v.uri.startsWith('file://')&&!v.uri.startsWith('data:image/png;base64,'))throw Error('Invalid local sticker URI.');
    seen.add(v.id);return {id:v.id,name:v.name,uri:v.uri,source:v.source,createdAt:v.createdAt};
  });
}
