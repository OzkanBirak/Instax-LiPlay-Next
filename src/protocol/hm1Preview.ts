import {createInstaxPacket,InstaxStreamParser,type Packet} from './instaxPacket';
import {readLiPlayStatus,type ReadOnlyLink} from './liplayStatusSession';
import {OPCODES as O} from './instaxOpcodes';
import {baselineDimensions} from './printTransfer';

export type PreviewOptions={
 signal:AbortSignal;
 onFrame:(jpeg:Uint8Array)=>void;
 onStarted?:()=>void;
};
export type PreviewResult={frames:number;reason:'stopped'|'time-limit'};
/** Capture-scoped HM1 3.09 preview. No settings, shutter, post-view, printing,
 * generic writes, or retries of ambiguous commands. The only retry is an
 * explicit short 8201/02 (busy) response, observed immediately after start.
 * The native caller owns the socket exclusively and always closes it. */
export function parseHm1Preview(p:Packet):Uint8Array|null {
 if(p.direction!=='response'||p.opcode!==O.LIVE_VIEW_RECEIVE)throw Error('Unexpected preview response.');
 const v=p.payload;
 if(v.length===1&&v[0]===2)return null;
 if(v.length<9||v[0]!==0||v[1]!==1||v[2]!==0)throw Error('Unsupported HM1 preview response.');
 const size=v[3]*256+v[4];
 if(size!==v.length-5||size>16384)throw Error('Invalid preview JPEG length.');
 const jpeg=v.slice(5);
 const dimensions=baselineDimensions(jpeg);
 if(dimensions.width!==160||dimensions.height!==120)throw Error('Unexpected HM1 preview dimensions.');
 return jpeg;
}
function ack(p:Packet,opcode:number){
 if(p.direction!=='response'||p.opcode!==opcode||p.payload.length!==1||p.payload[0]!==0)
  throw Error('Camera refused preview '+(opcode===O.LIVE_VIEW_START?'start':'stop')+'.');
}
export async function runHm1Preview(link:ReadOnlyLink,options:PreviewOptions,timeoutMs=4000,maxDurationMs=60000):Promise<PreviewResult>{
 const {signal,onFrame,onStarted}=options;
 if(signal.aborted)return {frames:0,reason:'stopped'};
 // Identity and firmware must be read from this socket, not from a device name,
 // saved profile, previous connection or user-supplied model string.
 const cancelled=Error('Preview cancelled before start.');
 let status:Awaited<ReturnType<typeof readLiPlayStatus>>;
 try{status=await readLiPlayStatus({subscribe:(receive,fail)=>link.subscribe(receive,fail),write:bytes=>{if(signal.aborted)throw cancelled;return link.write(bytes);}},timeoutMs);}
 catch(e){if(e===cancelled)return {frames:0,reason:'stopped'};throw e;}
 if(status.manufacturer!=='FUJIFILM'||status.model!=='HM1'||status.firmware!=='3.09')
  throw Error('Experimental preview is restricted to FUJIFILM HM1 firmware 3.09.');
 if(signal.aborted)return {frames:0,reason:'stopped'};
 const parser=new InstaxStreamParser();
 let failure:Error|undefined;
 let pending:{resolve:(p:Packet)=>void;reject:(e:Error)=>void;received:boolean}|undefined;
 const fail=(error:Error)=>{failure??=error;pending?.reject(failure);};
 const release=link.subscribe(chunk=>{
  if(failure)return;
  try{
   for(const packet of parser.push(chunk)){
    if(!pending||pending.received)throw Error('Unsolicited or duplicate preview response.');
    pending.received=true;pending.resolve(packet);
   }
  }catch(e){fail(e instanceof Error?e:Error(String(e)));}
 },fail);
 // Private allowlist by construction: there is no exposed raw exchange method.
 async function exchange(opcode:0x8200|0x8201|0x8202){
  if(failure)throw failure;
  if(pending)throw Error('Preview request already pending.');
  let timer:ReturnType<typeof setTimeout>|undefined;
  const reply=new Promise<Packet>((resolve,reject)=>{pending={resolve,reject,received:false};});
  const deadline=new Promise<never>((_,reject)=>{
   timer=setTimeout(()=>{const error=Error('Preview request timed out; reconnect before retrying.');fail(error);reject(error);},timeoutMs);
  });
  // A response can arrive before the native write promise resolves. Bound both,
  // and keep the pending slot occupied until both have settled.
  const sent=Promise.resolve().then(()=>{
   if(failure)throw failure;
   return link.write(createInstaxPacket(opcode,opcode===O.LIVE_VIEW_RECEIVE?undefined:Uint8Array.of(0)));
  }).then(ok=>{if(!ok)throw Error('Preview request was not written.');});
  const disconnected=new Promise<never>((_,reject)=>{
   const original=pending!.reject;pending!.reject=e=>{original(e);reject(e);};
  });
  try{
   const [p]=await Promise.race([Promise.all([reply,sent]),deadline,disconnected]);
   if(failure)throw failure;
   if(p.direction!=='response'||p.opcode!==opcode)throw Error('Unexpected preview response opcode/direction.');
   return p;
  }finally{if(timer!==undefined)clearTimeout(timer);pending=undefined;}
 }
 let frames=0,consecutiveBusy=0;
 const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
 try{
  ack(await exchange(O.LIVE_VIEW_START),O.LIVE_VIEW_START);
  const started=Date.now();
  if(!signal.aborted)onStarted?.();
  while(!signal.aborted&&Date.now()-started<maxDurationMs){
   const jpeg=parseHm1Preview(await exchange(O.LIVE_VIEW_RECEIVE));
   if(jpeg===null){
    if(++consecutiveBusy>8)throw Error('Camera remained busy; reconnect before trying preview again.');
    if(!signal.aborted)await wait(100);
   }else{
    consecutiveBusy=0;frames++;
    if(!signal.aborted)onFrame(jpeg);
    // Yield to UI/lifecycle events even with an immediately responding link.
    if(!signal.aborted)await wait(0);
   }
  }
  // Even when stopped during the startup or an in-flight receive, finish that
  // exchange, send exactly one observed stop, require its acknowledgement.
  ack(await exchange(O.LIVE_VIEW_STOP),O.LIVE_VIEW_STOP);
  return {frames,reason:signal.aborted?'stopped':'time-limit'};
 }finally{release();parser.reset();}
}
/** Small RGB JPEGs are displayed in memory only, not written to the Gallery. */
export function previewDataUri(jpeg:Uint8Array):string{
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 let out='data:image/jpeg;base64,';
 for(let i=0;i<jpeg.length;i+=3){
  const a=jpeg[i],b=jpeg[i+1]??0,c=jpeg[i+2]??0;
  out+=alphabet[a>>2]+alphabet[((a&3)<<4)|(b>>4)]+(i+1<jpeg.length?alphabet[((b&15)<<2)|(c>>6)]:'=')+(i+2<jpeg.length?alphabet[c&63]:'=');
 }
 return out;
}
