import {remoteRequest,remoteResponse,parsePostStart,parsePostChunk,assertImage,LiveFrameAssembler,RemoteResultError,type Flash,type Timer} from './remoteShootingCodec';
import {OPCODES as O} from './instaxOpcodes';
import {requireVerified} from './capabilities';
/** Boundary for a verified RFCOMM binary adapter or an isolated synthetic fixture.
 * An adapter must provide complete frames, exclusive session ownership, and disconnect on timeout.
 */
export interface RemoteExchange{
 readonly kind:'fixture'|'hardware';
 preflight():Promise<void>;
 exchange(request:Uint8Array,timeoutMs:number):Promise<Uint8Array>;
 close():Promise<void>;
}
export type RemoteState='idle'|'starting'|'live'|'capturing'|'stopping'|'fault'|'closed';
export class RemoteSession{
 private current:RemoteState='idle';private busy=false;private frames=new LiveFrameAssembler();
 constructor(private readonly wire:RemoteExchange){
  if(wire.kind==='hardware'){requireVerified('transport');requireVerified('framing');requireVerified('liveView');requireVerified('remoteCapture');}
 }
 get state(){return this.current;}
 private async transaction<T>(allowed:RemoteState,work:()=>Promise<T>):Promise<T>{
  if(this.busy||this.current!==allowed)throw Error('Remote session not ready');
  this.busy=true;
  try{return await work();}catch(e){this.current='fault';this.frames.reset();try{await this.wire.close();}catch{}throw e;}finally{this.busy=false;}
 }
 private send(p:Uint8Array,timeout=8000){return this.wire.exchange(p,timeout);}
 async start(){return this.transaction('idle',async()=>{this.current='starting';await this.wire.preflight();remoteResponse(await this.send(remoteRequest.start()),O.LIVE_VIEW_START);this.current='live';});}
 async settings(flash:Flash,timer:Timer){return this.transaction('live',async()=>{remoteResponse(await this.send(remoteRequest.settings(flash,timer)),O.CAMERA_SETTINGS);});}
 /** One complete live frame. A UI can schedule the next call after this resolves. */
 async nextFrame(){return this.transaction('live',async()=>{for(let i=0;i<512;i++){const frame=this.frames.push(await this.send(remoteRequest.receive()));if(frame)return frame;}throw Error('Live view did not finish a frame');});}
 async capture(timer:Timer,onProgress:(fraction:number)=>void=()=>{}){
  return this.transaction('live',async()=>{
   this.current='capturing';this.frames.reset();
   // Never automatically resend a shutter command after a timeout or uncertain response.
   remoteResponse(await this.send(remoteRequest.shutter(),15000+timer*1000),O.LIVE_VIEW_TAKE_PICTURE);
   let info:ReturnType<typeof parsePostStart>|undefined;
   for(let i=0;i<20;i++){try{info=parsePostStart(await this.send(remoteRequest.postStart()));break;}catch(e){if(!(e instanceof RemoteResultError)||e.result!==2||i===19)throw e;await new Promise(r=>setTimeout(r,500));}}
   if(!info)throw Error('Post-view unavailable');
   const image=new Uint8Array(info.size);
   for(let seq=0,at=0;at<info.size;seq++){
    const count=Math.min(info.chunkSize,info.size-at);
    image.set(parsePostChunk(await this.send(remoteRequest.postChunk(seq)),seq,count),at);at+=count;onProgress(at/info.size);
   }
   remoteResponse(await this.send(remoteRequest.postEnd()),O.POST_VIEW_UPLOAD_END);
   assertImage(image,info.mime);this.current='live';return {bytes:image,mime:info.mime};
  });
 }
 async stop(){return this.transaction('live',async()=>{this.current='stopping';this.frames.reset();remoteResponse(await this.send(remoteRequest.stop()),O.LIVE_VIEW_STOP);await this.wire.close();this.current='closed';});}
}
