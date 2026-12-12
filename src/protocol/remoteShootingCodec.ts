/** Independently rewritten from LiPlay Android 5.9.0 (70) DEX bytecode.
 * Static evidence, not a hardware capture. See docs/REMOTE_SHOOTING.md.
 */
import {createInstaxPacket,decodeInstaxPacket} from './instaxPacket';
import {OPCODES as O} from './instaxOpcodes';
export type Flash='auto'|'on'|'off';
export type Timer=0|2|10;
export const FLASH_VALUES=Object.freeze({auto:0,on:1,off:2});
export const TIMER_VALUES=Object.freeze({0:0,2:1,10:2});
export const MAX_FRAME_BYTES=4*1024*1024;
export const MAX_POSTVIEW_BYTES=16*1024*1024;
const b=(...values:number[])=>Uint8Array.from(values);
export const remoteRequest={
 start:()=>createInstaxPacket(O.LIVE_VIEW_START,b(0)),
 receive:()=>createInstaxPacket(O.LIVE_VIEW_RECEIVE),
 stop:()=>createInstaxPacket(O.LIVE_VIEW_STOP,b(0)),
 shutter:()=>createInstaxPacket(O.LIVE_VIEW_TAKE_PICTURE,b(0)),
 settings:(flash:Flash,timer:Timer)=>{if(!Object.prototype.hasOwnProperty.call(FLASH_VALUES,flash)||!Object.prototype.hasOwnProperty.call(TIMER_VALUES,timer))throw Error('Invalid camera settings');return createInstaxPacket(O.CAMERA_SETTINGS,b(FLASH_VALUES[flash],TIMER_VALUES[timer],0,0));},
 postStart:()=>createInstaxPacket(O.POST_VIEW_UPLOAD_START),
 postChunk:(sequence:number)=>{if(!Number.isInteger(sequence)||sequence<0||sequence>0x7fffffff)throw Error('Invalid sequence');const p=new Uint8Array(4);new DataView(p.buffer).setInt32(0,sequence,false);return createInstaxPacket(O.POST_VIEW_UPLOAD,p);},
 postEnd:()=>createInstaxPacket(O.POST_VIEW_UPLOAD_END),
 // POST_VIEW_PRINT was identified, but intentionally has no request builder.
};
export class RemoteResultError extends Error{
 constructor(public readonly result:number){super('Camera result code 0x'+result.toString(16).padStart(2,'0'));}
}
export function remoteResponse(raw:Uint8Array,expected:number):Uint8Array{
 const p=decodeInstaxPacket(raw);
 if(p.direction!=='response'||p.opcode!==expected||p.payload.length<1)throw Error('Unexpected remote response');
 if(p.payload[0]!==0)throw new RemoteResultError(p.payload[0]);
 return p.payload.slice(1);
}
export function parseLiveChunk(raw:Uint8Array){
 const p=remoteResponse(raw,O.LIVE_VIEW_RECEIVE);
 if(p.length<4||p[0]>1)throw Error('Invalid live view header');
 const length=new DataView(p.buffer,p.byteOffset,p.byteLength).getInt16(2,false);
 if(length<0||length!==p.length-4)throw Error('Invalid live view length');
 return {end:p[0]===1,frameType:p[1],bytes:p.slice(4)};
}
export function parsePostStart(raw:Uint8Array){
 const p=remoteResponse(raw,O.POST_VIEW_UPLOAD_START);
 if(p.length<9)throw Error('Truncated post-view metadata');
 const v=new DataView(p.buffer,p.byteOffset,p.byteLength);
 const pictureType=p[0],size=v.getInt32(1,false),chunkSize=v.getInt32(5,false);
 if(![2,4].includes(pictureType)||size<1||size>MAX_POSTVIEW_BYTES||chunkSize<1||chunkSize>65523||Math.ceil(size/chunkSize)>16384)throw Error('Unsupported post-view metadata');
 return {pictureType,size,chunkSize,mime:pictureType===2?'image/jpeg':'image/png'};
}
export function parsePostChunk(raw:Uint8Array,sequence:number,expectedSize:number){
 const p=remoteResponse(raw,O.POST_VIEW_UPLOAD);
 if(p.length<4||new DataView(p.buffer,p.byteOffset,p.byteLength).getInt32(0,false)!==sequence||p.length-4!==expectedSize)throw Error('Invalid post-view sequence or size');
 return p.slice(4);
}
export function assertImage(bytes:Uint8Array,mime:string){
 if(mime==='image/jpeg'){
  if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)throw Error('Incomplete JPEG markers');
 }else if(mime==='image/png'){
  if(bytes.length<20||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||![73,69,78,68].every((v,i)=>bytes[bytes.length-8+i]===v))throw Error('Incomplete PNG markers');
 }else throw Error('Unsupported image format');
}
export class LiveFrameAssembler{
 private parts:Uint8Array[]=[];private length=0;
 reset(){this.parts=[];this.length=0;}
 push(raw:Uint8Array):Uint8Array|null{
  try{
   const p=parseLiveChunk(raw);
   if(this.length+p.bytes.length>MAX_FRAME_BYTES||this.parts.length>=4096)throw Error('Live frame exceeds safety limit');
   this.parts.push(p.bytes);this.length+=p.bytes.length;
   if(!p.end)return null;
   const out=new Uint8Array(this.length);let at=0;for(const part of this.parts){out.set(part,at);at+=part.length;}
   this.reset();assertImage(out,'image/jpeg');return out;
  }catch(e){this.reset();throw e;}
 }
}
