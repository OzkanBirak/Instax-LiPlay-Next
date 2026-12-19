import {createInstaxPacket,InstaxStreamParser,type Packet} from './instaxPacket';
import {readLiPlayStatus,type ReadOnlyLink} from './liplayStatusSession';
import {OPCODES as O} from './instaxOpcodes';
import {FLASH_VALUES,type Flash,type Timer} from './remoteShootingCodec';
import {baselineDimensions} from './printTransfer';

export type PreviewOptions={
 signal:AbortSignal;
 onFrame:(jpeg:Uint8Array)=>void;
 onStarted?:()=>void;
 /** Explicit user-selected flash only; no timer or arbitrary settings payload. */
 takeFlash?:()=>Flash|null;
 onFlashApplied?:(flash:Flash)=>void;
 /** One explicit capture request after a validated live frame. Null means no
  * request; 0, 2 or 10 means a phone-side delay, never a camera timer write. */
 takeCapture?:()=>Timer|null;
 onCountdown?:(seconds:number)=>void;
 isCountdownCancelled?:()=>boolean;
 onCountdownCancelled?:()=>void;
 onCaptureStarted?:()=>void;
 onCaptured?:(photo:CompletedHm1Postview)=>void;
};
export type PreviewResult={frames:number;reason:'stopped'|'time-limit'|'captured'};
export type CompletedHm1Postview=Readonly<{width:800;height:600;shutterTimeMs:number}>;
const completedPostviews=new WeakMap<CompletedHm1Postview,Uint8Array>();
/** Only a successfully completed 8222 transfer can construct this runtime token.
 * Consumers cannot mutate the archived byte sequence or pass arbitrary preview bytes. */
export function copyCompletedHm1Postview(photo:CompletedHm1Postview):Uint8Array{
 const bytes=completedPostviews.get(photo);
 if(!bytes)throw Error('Not a completed HM1 shutter post-view.');
 return bytes.slice();
}
const MAX_POSTVIEW_BYTES=1024*1024;
const OBSERVED_POSTVIEW_CHUNK=9880;
/** Capture-scoped HM1 3.09 preview and one explicit shutter/post-view trial.
 * Only explicit, observed flash settings with zero timer/reserved bytes.
 * No nonzero hardware timer, printing, generic writes or ambiguous-command retries.
 * Only the observed explicit 02 busy responses are polled.
 * The native caller owns the socket exclusively and closes it on uncertain outcomes. */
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
  throw Error('Camera refused '+(opcode===O.LIVE_VIEW_START?'preview start':opcode===O.LIVE_VIEW_STOP?'preview stop':opcode===O.LIVE_VIEW_TAKE_PICTURE?'shutter':opcode===O.CAMERA_SETTINGS?'flash setting':'post-view completion')+'.');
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
 async function exchange(opcode:0x8000|0x8200|0x8201|0x8202|0x8210|0x8220|0x8221|0x8222|0x0002,payload?:Uint8Array,deadlineMs=timeoutMs){
  if(failure)throw failure;
  if(pending)throw Error('Preview request already pending.');
  let timer:ReturnType<typeof setTimeout>|undefined;
  const reply=new Promise<Packet>((resolve,reject)=>{pending={resolve,reject,received:false};});
  const deadline=new Promise<never>((_,reject)=>{
   timer=setTimeout(()=>{const error=Error('Preview request timed out; reconnect before retrying.');fail(error);reject(error);},deadlineMs);
  });
  // A response can arrive before the native write promise resolves. Bound both,
  // and keep the pending slot occupied until both have settled.
  const sent=Promise.resolve().then(()=>{
   if(failure)throw failure;
   return link.write(createInstaxPacket(opcode,payload));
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
 let frames=0,consecutiveBusy=0,shot=false;
 const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
 async function capture():Promise<CompletedHm1Postview>{
  // One shutter request only. Once the request is attempted, never retry it,
  // even if the camera disconnects, times out or gives an invalid response.
  const deadline=Date.now()+30000,shutterTimeMs=Date.now();
  const step=async(op:0x8210|0x0002|0x8220|0x8221|0x8222,payload?:Uint8Array)=>{
   if(signal.aborted)throw Error('Capture interrupted; a photo may exist in the camera. Check it before retrying.');
   const left=deadline-Date.now();
   if(left<=0)throw Error('Post-view time limit reached; check the camera before retrying.');
   return exchange(op,payload,Math.min(timeoutMs,left));
  };
  try{
   ack(await step(O.LIVE_VIEW_TAKE_PICTURE,Uint8Array.of(0)),O.LIVE_VIEW_TAKE_PICTURE);
   // These two exact read-only selectors appeared after the shutter ACK in
   // the hardware trace. Do not speculate about battery/opaque status codes.
   for(const selector of [1,4]){
    const p=await step(0x0002,Uint8Array.of(selector));
    if(p.payload[0]!==0||p.payload[1]!==selector||p.payload.length!==(selector===1?6:10))throw Error('Invalid post-shutter status response.');
   }
   let size=0,chunkSize=0;
   for(let attempt=0;attempt<20;attempt++){
    const p=await step(O.POST_VIEW_UPLOAD_START);
    if(p.payload.length===1&&p.payload[0]===2){if(attempt<19&&!signal.aborted)await wait(500);continue;}
    if(p.payload.length!==10||p.payload[0]!==0||p.payload[1]!==2)throw Error('Unexpected post-view JPEG metadata.');
    const view=new DataView(p.payload.buffer,p.payload.byteOffset,p.payload.byteLength);
    size=view.getUint32(2);chunkSize=view.getUint32(6);
    if(size<4||size>MAX_POSTVIEW_BYTES||chunkSize!==OBSERVED_POSTVIEW_CHUNK)throw Error('Unsupported post-view size or chunk size.');
    break;
   }
   if(!size)throw Error('Captured photo was not ready before the polling limit.');
   const jpeg=new Uint8Array(size);
   for(let at=0,seq=0;at<size;seq++){
    const request=new Uint8Array(4);new DataView(request.buffer).setUint32(0,seq);
    const p=await step(O.POST_VIEW_UPLOAD,request);
    const expected=Math.min(chunkSize,size-at);
    if(p.payload.length!==5+expected||p.payload[0]!==0||new DataView(p.payload.buffer,p.payload.byteOffset,p.payload.byteLength).getUint32(1)!==seq)
     throw Error('Invalid post-view chunk sequence or size.');
    jpeg.set(p.payload.subarray(5),at);at+=expected;
   }
   const dims=baselineDimensions(jpeg);
   if(dims.width!==800||dims.height!==600)throw Error('Unexpected HM1 post-view dimensions.');
   ack(await step(O.POST_VIEW_UPLOAD_END),O.POST_VIEW_UPLOAD_END);
   const photo:CompletedHm1Postview=Object.freeze({width:800,height:600,shutterTimeMs});
   completedPostviews.set(photo,jpeg);
   return photo;
  }catch(e){throw Error('Shutter/post-view failed; the camera may already have taken a photo. Do not automatically retry. '+String(e),{cause:e});}
 }
 try{
  ack(await exchange(O.LIVE_VIEW_START,Uint8Array.of(0)),O.LIVE_VIEW_START);
  const started=performance.now();
  let due:number|undefined,lastCountdown:number|undefined;
  if(!signal.aborted)onStarted?.();
  while(!signal.aborted&&performance.now()-started<maxDurationMs){
   // One explicit flash setting at a time, after a valid frame. Never send
   // 8001 or a nonzero timer/reserved byte, even if an adapter asks for it.
   const flash=due===undefined&&frames>0&&options.onFlashApplied?options.takeFlash?.():null;
   if(flash!=null){
    if(signal.aborted)break;
    if(flash!=='auto'&&flash!=='on'&&flash!=='off')throw Error('Unsupported HM1 flash setting.');
    try{ack(await exchange(O.CAMERA_SETTINGS,Uint8Array.of(FLASH_VALUES[flash],0,0,0)),O.CAMERA_SETTINGS);}
    catch(e){throw Error('Flash setting not confirmed; reconnect before retrying. '+String(e),{cause:e});}
    if(!signal.aborted)options.onFlashApplied?.(flash);
    // Return to preview polling before considering a second user action.
    if(signal.aborted)break;
   }
   if(signal.aborted||performance.now()-started>=maxDurationMs)break;
   // The official-app trace showed the same zero-timer settings and immediate
   // shutter opcode after the countdown. Schedule locally using monotonic time
   // and keep receiving preview frames. Abort/expiry never fires a queued shot.
   if(flash==null&&due===undefined&&frames>0&&options.onCaptured){
    const timer=options.takeCapture?.();
    if(timer!=null){
     if(timer!==0&&timer!==2&&timer!==10)throw Error('Unsupported phone self-timer duration.');
     due=performance.now()+timer*1000;lastCountdown=undefined;
    }
   }
   if(due!==undefined){
    if(options.isCountdownCancelled?.()){
     due=undefined;lastCountdown=undefined;options.onCountdownCancelled?.();
    }else{
     const remaining=due-performance.now();
     if(remaining<=0){
      if(signal.aborted||performance.now()-started>=maxDurationMs)break;
      shot=true;options.onCaptureStarted?.();
      if(signal.aborted)break;
      const photo=await capture();
      if(!signal.aborted)options.onCaptured?.(photo);
      // Complete capture then close the trial. A future capture requires a new
      // user-initiated live session; no way to queue a second shutter.
      break;
     }
     const seconds=Math.ceil(remaining/1000);
     if(seconds!==lastCountdown){lastCountdown=seconds;options.onCountdown?.(seconds);}
    }
   }
   if(signal.aborted||performance.now()-started>=maxDurationMs)break;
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
  ack(await exchange(O.LIVE_VIEW_STOP,Uint8Array.of(0)),O.LIVE_VIEW_STOP);
  return {frames,reason:signal.aborted?'stopped':shot?'captured':'time-limit'};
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
