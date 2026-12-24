import {createInstaxPacket,InstaxStreamParser,type Packet} from './instaxPacket';
import {readLiPlayStatus,type ReadOnlyLink} from './liplayStatusSession';
import {baselineDimensions,downloadStart,checkChunkAck} from './printTransfer';
import {OPCODES as O} from './instaxOpcodes';

export const HM1_PRINT_CHUNK=9880;
export const HM1_PRINT_LIMIT=153600;
export type PrintProgress={stage:'checking'}|{stage:'uploading';sent:number;total:number}|{stage:'committing'}|{stage:'printing'};
export type PrintResult=Readonly<{filmBefore:number;filmAfter:number}>;
const completed=new WeakMap<PrintResult,Uint8Array>();
export function copyCompletedHm1Print(result:PrintResult):Uint8Array{
 const jpeg=completed.get(result);if(!jpeg)throw Error('Not a completed HM1 print.');
 return jpeg.slice();
}
export type PrintOptions={signal:AbortSignal;onProgress?:(progress:PrintProgress)=>void};
const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
/** Observed Classic SPP format only; intentionally not the community BLE size. */
export function hm1PrintChunk(jpeg:Uint8Array,index:number):Uint8Array{
 if(!Number.isInteger(index)||index<0||index>=Math.ceil(jpeg.length/HM1_PRINT_CHUNK)||jpeg.length>HM1_PRINT_LIMIT)throw Error('Invalid HM1 print chunk.');
 const p=new Uint8Array(4+HM1_PRINT_CHUNK);
 new DataView(p.buffer).setUint32(0,index);
 p.set(jpeg.subarray(index*HM1_PRINT_CHUNK,(index+1)*HM1_PRINT_CHUNK),4);
 return createInstaxPacket(O.PRINT_IMAGE_DOWNLOAD_DATA,p);
}
function exact(p:Packet,...expected:number[]){
 if(p.payload.length!==expected.length||expected.some((b,i)=>b!==p.payload[i]))throw Error('Unexpected or refused HM1 print response.');
}
function printerStatus(p:Packet){
 if(p.payload.length!==10||p.payload[0]!==0||p.payload[1]!==2)throw Error('Invalid printer status response.');
 const flags=p.payload[2],film=flags&15;
 // Only the ready flag family observed before and after the physical print.
 // Do not interpret high bits as charging/ready on other firmware.
 if((flags&0xf0)!==0x30||film>10)throw Error('Printer flags differ from the observed HM1 print trial. Check the camera.');
 return film;
}
/** One explicitly confirmed image, one 1080 at most. Native caller owns and
 * retains only a successfully completed exclusive socket. A failed/ambiguous commit is NEVER retried. */
export async function runHm1Print(link:ReadOnlyLink,input:Uint8Array,options:PrintOptions,timeoutMs=5000,pollMs=1000,pollLimitMs=45000):Promise<PrintResult>{
 const jpeg=input.slice(),dims=baselineDimensions(jpeg);
 if(dims.width!==600||dims.height!==800||jpeg.length>HM1_PRINT_LIMIT)throw Error('Expected a bounded 600 x 800 baseline JPEG.');
 const {signal,onProgress}=options;
 const check=()=>{if(signal.aborted)throw Error('Print cancelled before the print command was sent.');};
 check();onProgress?.({stage:'checking'});
 const status=await readLiPlayStatus({subscribe:(r,f)=>link.subscribe(r,f),write:bytes=>{check();return link.write(bytes);}},timeoutMs);
 check();
 if(status.manufacturer!=='FUJIFILM'||status.model!=='HM1'||status.firmware!=='3.09'||status.imageWidth!==600||status.imageHeight!==800)throw Error('Print trial requires FUJIFILM HM1 firmware 3.09, portrait image support.');
 if(jpeg.length>status.reportedImageLimit)throw Error('JPEG exceeds the camera-reported image limit.');
 const before=status.filmRemainingCandidate;
 if((status.printerFlags&0xf0)!==0x30||before<1||before>10)throw Error('No film or printer flags differ from the observed print trial. Verify the camera display.');
 const parser=new InstaxStreamParser();
 let committed=false,failure:Error|undefined;
 let pending:{resolve:(p:Packet)=>void;reject:(e:Error)=>void;received:boolean}|undefined;
 const fail=(error:Error)=>{failure??=error;pending?.reject(failure);};
 const release=link.subscribe(chunk=>{
  if(failure)return;
  try{for(const packet of parser.push(chunk)){
   if(!pending||pending.received)throw Error('Unsolicited or duplicate print response.');
   pending.received=true;pending.resolve(packet);
  }}catch(e){fail(e instanceof Error?e:Error(String(e)));}
 },fail);
 const exchange=async(frame:Uint8Array,ms=timeoutMs,commit=false)=>{
  if(failure)throw failure;
  if(!committed)check();
  if(pending)throw Error('Print request already pending.');
  let timer:ReturnType<typeof setTimeout>|undefined;
  const reply=new Promise<Packet>((resolve,reject)=>{pending={resolve,reject,received:false};});
  const deadline=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{const e=Error('Print exchange timed out.');fail(e);reject(e);},ms);});
  const disconnected=new Promise<never>((_,reject)=>{const old=pending!.reject;pending!.reject=e=>{old(e);reject(e);};});
  const sent=Promise.resolve().then(()=>{
   if(failure)throw failure;
   if(!committed)check();
   if(commit){committed=true;onProgress?.({stage:'committing'});}
   return link.write(frame);
  }).then(ok=>{if(!ok)throw Error('Camera write failed.');});
  try{
   const [p]=await Promise.race([Promise.all([reply,sent]),deadline,disconnected]);
   if(failure)throw failure;
   if(p.direction!=='response'||p.opcode!==frame[4]*256+frame[5])throw Error('Unexpected print opcode or direction.');
   return p;
  }finally{if(timer!==undefined)clearTimeout(timer);pending=undefined;}
 };
 const statusRequest=createInstaxPacket(0x0002,Uint8Array.of(2));
 try{
  exact(await exchange(downloadStart(jpeg.length)),0,0,0,0x26,0x98);
  const count=Math.ceil(jpeg.length/HM1_PRINT_CHUNK);
  onProgress?.({stage:'uploading',sent:0,total:count});
  for(let i=0;i<count;i++){
   const reply=await exchange(hm1PrintChunk(jpeg,i));
   checkChunkAck(createInstaxPacket(reply.opcode,reply.payload,'response'),i);
   onProgress?.({stage:'uploading',sent:i+1,total:count});
  }
  exact(await exchange(createInstaxPacket(O.PRINT_IMAGE_DOWNLOAD_END)),0);
  if(printerStatus(await exchange(statusRequest))!==before)throw Error('Film count changed before print. No print command sent.');
  check();
  // 00 0c is the exact observed acknowledgement; 0c meaning is unknown.
  exact(await exchange(createInstaxPacket(O.PRINT_IMAGE),timeoutMs,true),0,0x0c);
  onProgress?.({stage:'printing'});
  const deadline=performance.now()+pollLimitMs;
  while(performance.now()<deadline){
   await wait(Math.min(pollMs,Math.max(0,deadline-performance.now())));
   const left=deadline-performance.now();if(left<=0)break;
   const p=await exchange(statusRequest,Math.min(timeoutMs,left));
   // Only the exact observed C2 response is treated as temporarily busy.
   if(p.payload.length===1&&p.payload[0]===0xc2)continue;
   const film=printerStatus(p);
   if(film===before-1){const result=Object.freeze({filmBefore:before,filmAfter:film});completed.set(result,jpeg);return result;}
   if(film!==before)throw Error('Unexpected film count change.');
  }
  throw Error('Print completion was not confirmed within the polling limit.');
 }catch(e){
  throw Error(committed?'Print may have occurred. Check the camera and film before another attempt; no automatic retry. '+String(e):'No print command sent. Check the camera before starting again. '+String(e),{cause:e});
 }finally{release();parser.reset();}
}
