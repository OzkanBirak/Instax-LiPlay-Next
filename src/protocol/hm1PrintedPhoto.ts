import {createInstaxPacket,decodeInstaxPacket,type Packet} from './instaxPacket';
import {readLiPlayStatus,type ReadOnlyLink} from './liplayStatusSession';
import {baselineDimensions} from './printTransfer';

// Only this narrow RFCOMM workflow is supported; 8108 may alter a camera flag.
const LIST=0x8100,START=0x8101,DATA=0x8102,END=0x8103;
export const HM1_RECEIVE_CHUNK=9880;
export const HM1_RECEIVE_LIMIT=153600; // Conservative local bound, not a negotiated archive limit.
export const HM1_RECEIVE_WAIT_MS=120000;
export const HM1_RECEIVE_POLL_MS=1000;
export type ReceiveProgress={stage:'checking'|'listing'|'finishing'}|{stage:'waiting';secondsLeft:number;otherMarkers:number}|{stage:'receiving';received:number;total:number};
export type ReceiveOptions={signal:AbortSignal;onProgress?:(progress:ReceiveProgress)=>void};
export type ReceivedHm1Photo=Readonly<{width:number;height:number;bytes:number;slot:0}>;
const completed=new WeakMap<ReceivedHm1Photo,Uint8Array>();
export function copyReceivedHm1Photo(photo:ReceivedHm1Photo):Uint8Array{
 const jpeg=completed.get(photo);if(!jpeg)throw Error('Not a completed HM1 printed-photo transfer.');
 return jpeg.slice();
}
const u32=(n:number)=>{const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n);return a;};
const read32=(a:Uint8Array,at:number)=>new DataView(a.buffer,a.byteOffset,a.byteLength).getUint32(at);
function successful(p:Packet,n:number){if(p.payload.length!==n||p.payload[0]!==0)throw Error('Unexpected or refused printed-photo response.');return p.payload;}

/** Explicit single-slot trial. No print, shutter, delete, or 8108 acknowledgement.
 * Do not interpret the rest of the slot table or assume stable record identity.
 * Transport owner retains only acknowledged successful sessions and closes on faults. */
export async function runHm1PrintedPhoto(link:ReadOnlyLink,options:ReceiveOptions,timeoutMs=5000,pollMs=HM1_RECEIVE_POLL_MS,waitMs=HM1_RECEIVE_WAIT_MS):Promise<ReceivedHm1Photo>{
 const {signal,onProgress}=options;
 const check=()=>{if(signal.aborted)throw Error('Printed-photo transfer cancelled.');};
 check();onProgress?.({stage:'checking'});
 const status=await readLiPlayStatus({subscribe:(r,f)=>link.subscribe(r,f),write:bytes=>{check();return link.write(bytes);}},timeoutMs);
 check();
 if(status.manufacturer!=='FUJIFILM'||status.model!=='HM1'||status.firmware!=='3.09'||status.imageWidth!==600||status.imageHeight!==800)throw Error('Printed-photo trial requires FUJIFILM HM1 firmware 3.09.');
 let failure:Error|undefined;
 let pending:{resolve:(p:Packet)=>void;reject:(e:Error)=>void;received:boolean;bytes:Uint8Array;opcode:number}|undefined;
 const fail=(e:Error)=>{failure??=e;pending?.reject(failure);};
 const release=link.subscribe(chunk=>{
  if(failure)return;
  try{
   const p=pending;
   if(!p||p.received)throw Error('Unsolicited or duplicate printed-photo response.');
   if(p.bytes.length+chunk.length>HM1_RECEIVE_CHUNK+12)throw Error('Printed-photo reply exceeds the observed packet bound.');
   const joined=new Uint8Array(p.bytes.length+chunk.length);joined.set(p.bytes);joined.set(chunk,p.bytes.length);p.bytes=joined;
   if(joined.length>=2&&(joined[0]!==0x61||joined[1]!==0x42))throw Error('Unexpected printed-photo response direction.');
   if(joined.length<4)return;
   const length=joined[2]*256+joined[3];
   if(length<8||length>HM1_RECEIVE_CHUNK+12||joined.length>length)throw Error('Invalid printed-photo response length or trailing bytes.');
   if(joined.length<length)return;
   const packet=decodeInstaxPacket(joined);if(packet.opcode!==p.opcode)throw Error('Unexpected printed-photo response opcode.');
   p.received=true;p.resolve(packet);
  }catch(e){fail(e instanceof Error?e:Error(String(e)));}
 },fail);
 const exchange=async(opcode:number,payload?:Uint8Array,ms=timeoutMs)=>{
  if(failure)throw failure;check();
  if(pending)throw Error('Printed-photo request already pending.');
  let timer:ReturnType<typeof setTimeout>|undefined;
  const reply=new Promise<Packet>((resolve,reject)=>{pending={resolve,reject,received:false,bytes:new Uint8Array(),opcode};});
  const failed=new Promise<never>((_,reject)=>{
   const old=pending!.reject;pending!.reject=e=>{old(e);reject(e);};
   timer=setTimeout(()=>fail(Error('Printed-photo exchange timed out.')),ms);
  });
  const abort=()=>fail(Error('Printed-photo transfer cancelled.'));
  signal.addEventListener('abort',abort,{once:true});
  const sent=Promise.resolve().then(()=>{if(failure)throw failure;check();return link.write(createInstaxPacket(opcode,payload));}).then(ok=>{if(!ok)throw Error('Camera write failed.');});
  try{
   const [p]=await Promise.race([Promise.all([reply,sent]),failed]);
   if(failure)throw failure;check();return p;
  }finally{if(timer!==undefined)clearTimeout(timer);signal.removeEventListener('abort',abort);pending=undefined;}
 };
 try{
  onProgress?.({stage:'listing'});
  // Owner observed a valid slot-zero 00 reply before selecting a photo on the
  // camera. Poll only successful list replies; this is not a retry of a failed
  // request. The captured ready pattern is 08 followed by 24 zero bytes.
  const deadline=performance.now()+waitMs;
  let lastTable='';
  while(true){
   check();if(failure)throw failure;
   const left=deadline-performance.now();
   if(left<=0)throw Error('No supported printed photo was offered within the waiting period. Select one photo on the camera using its printed-image transfer menu and reconnect. Last marker table: '+lastTable+'. No image requested.');
   const list=successful(await exchange(LIST,undefined,Math.min(timeoutMs,left)),26);
   const marker=list[1],otherMarkers=list.subarray(2).filter(b=>b!==0).length;
   lastTable=Array.from(list.subarray(1),b=>b.toString(16).padStart(2,'0')).join(' ');
   if(marker===8&&otherMarkers===0)break;
   if(marker!==0)throw Error('Unsupported printed-photo marker table: '+lastTable+'. Select only one photo on the camera. No image requested.');
   onProgress?.({stage:'waiting',secondsLeft:Math.max(0,Math.ceil((deadline-performance.now())/1000)),otherMarkers});
   check();
   await new Promise<void>((resolve,reject)=>{
    const abort=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);reject(Error('Printed-photo transfer cancelled.'));};
    const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},Math.min(pollMs,Math.max(0,deadline-performance.now())));
    signal.addEventListener('abort',abort,{once:true});
   });
  }
  const meta=successful(await exchange(START,u32(0)),10);
  const length=read32(meta,2),chunkSize=read32(meta,6);
  if(meta[1]!==2||length<4||length>HM1_RECEIVE_LIMIT||chunkSize!==HM1_RECEIVE_CHUNK)throw Error('Unexpected printed-photo JPEG metadata.');
  const jpeg=new Uint8Array(length),count=Math.ceil(length/chunkSize);
  onProgress?.({stage:'receiving',received:0,total:count});
  for(let i=0;i<count;i++){
   check();const size=Math.min(chunkSize,length-i*chunkSize);
   const data=successful(await exchange(DATA,u32(i)),5+size);
   if(read32(data,1)!==i)throw Error('Printed-photo chunk index mismatch.');
   jpeg.set(data.subarray(5),i*chunkSize);
   onProgress?.({stage:'receiving',received:i+1,total:count});
  }
  onProgress?.({stage:'finishing'});
  successful(await exchange(END),1);check();
  const dims=baselineDimensions(jpeg);
  // Do not infer orientation from print geometry; retain exact JPEG.
  if(dims.width>1600||dims.height>1600||dims.width*dims.height>1280000)throw Error('Received JPEG dimensions exceed the conservative trial bounds.');
  const result:ReceivedHm1Photo=Object.freeze({...dims,bytes:length,slot:0});completed.set(result,jpeg);return result;
 }finally{release();}
}
