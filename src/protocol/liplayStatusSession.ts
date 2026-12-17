import {createInstaxPacket,InstaxStreamParser,type Packet} from './instaxPacket';

/** Only requests actually present in the HM1 / 3.09 SPP capture.
 * Omit the personal serial query (0001/02) and unknown 8010/00.
 * This is an experimental read-only path, not a generic command transport. */
const QUERIES = [
 [0x0000,undefined], [0x0001,0], [0x0001,1], [0x0001,3],
 [0x0001,4], [0x0001,5], [0x0002,0], [0x0002,2],
 [0x0002,3], [0x0002,1], [0x0002,4]
] as const;

export type LiPlayStatus = {
 manufacturer:string; model:string; firmware:string;
 imageWidth:number; imageHeight:number; reportedImageLimit:number;
 batteryStateCode:number; batteryLevelCode:number;
 printerFlags:number; filmRemainingCandidate:number;
};

export type ReadOnlyLink={
 write:(bytes:Uint8Array)=>Promise<boolean>;
 subscribe:(receive:(bytes:Uint8Array)=>void,fail:(error:Error)=>void)=>()=>void;
};

function assertShape(p:Packet,op:number,selector:number|undefined):Uint8Array {
 if(p.direction!=='response'||p.opcode!==op)throw Error('Unexpected camera response opcode/direction.');
 const v=p.payload;
 if(v[0]!==0)throw Error('Camera returned a nonzero response status.');
 if(selector!==undefined&&v[1]!==selector)throw Error('Unexpected camera response selector.');
 return v;
}
function textField(v:Uint8Array):string {
 if(v.length<4||v[2]!==v.length-3||v[2]>32||v.slice(3).some(b=>b<32||b>126))throw Error('Invalid device information text.');
 return String.fromCharCode(...v.slice(3));
}
function exact(v:Uint8Array,len:number):void {
 if(v.length!==len)throw Error('Unexpected camera response length.');
}
const u16=(v:Uint8Array,i:number)=>v[i]*256+v[i+1];
const u32=(v:Uint8Array,i:number)=>v[i]*0x1000000+v[i+1]*0x10000+v[i+2]*256+v[i+3];

/** Strict base64 decoder for the native binary connection. No text encoding of packet bytes. */
export function decodeBinaryChunk(value:string):Uint8Array {
 // Android Base64.DEFAULT inserts line breaks, including a final newline.
 value=value.replace(/[\r\n]/g,'');
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 if(!value||value.length>100000||value.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Invalid binary Bluetooth data.');
 const padding=value.endsWith('==')?2:value.endsWith('=')?1:0;
 const output=new Uint8Array(value.length/4*3-padding);
 for(let i=0,j=0;i<value.length;i+=4){
  const a=alphabet.indexOf(value[i]),b=alphabet.indexOf(value[i+1]);
  const c=value[i+2]==='='?0:alphabet.indexOf(value[i+2]),d=value[i+3]==='='?0:alphabet.indexOf(value[i+3]);
  if(j<output.length)output[j++]=(a<<2)|(b>>4);
  if(j<output.length)output[j++]=(b<<4)|(c>>2);
  if(j<output.length)output[j++]=(c<<6)|d;
 }
 return output;
}
export const packetHex=(b:Uint8Array)=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');

/** Single-flight read-only session. No retries, polling, arbitrary selectors,
 * or guessed mutations. Discard the socket after any failure at the caller. */
export async function readLiPlayStatus(link:ReadOnlyLink,timeoutMs=4000):Promise<LiPlayStatus>{
 const parser=new InstaxStreamParser();
 let failure:Error|null=null;
 let awaiting:((p:Packet)=>void)|null=null;
 let rejectPending:((e:Error)=>void)|null=null;
 const fail=(error:Error)=>{
  failure=error;rejectPending?.(error);
 };
 const release=link.subscribe(chunk=>{
  if(failure)return;
  try{
   const frames=parser.push(chunk);
   for(const frame of frames){
    if(!awaiting)throw Error('Unsolicited camera response.');
    const resolve=awaiting;awaiting=null;resolve(frame);
   }
  }catch(e){fail(e instanceof Error?e:Error(String(e)));}
 },fail);
 try{
  const replies=new Map<string,Uint8Array>();
  for(const [op,selector] of QUERIES){
   if(failure)throw failure;
   let timer:ReturnType<typeof setTimeout>|undefined;
   try{
    const response=new Promise<Packet>((resolve,reject)=>{
     awaiting=resolve;rejectPending=reject;
     timer=setTimeout(()=>fail(Error('Camera status request timed out; reconnect before retrying.')),timeoutMs);
    });
    const encoded=createInstaxPacket(op,selector===undefined?undefined:Uint8Array.of(selector));
    const sent=Promise.resolve().then(()=>link.write(encoded)).then(ok=>{if(!ok)throw Error('Camera status request was not written.');});
    // The timeout also bounds a stalled native write. Do not advance until it finishes.
    const [p]=await Promise.race([Promise.all([response,sent]),new Promise<never>((_,reject)=>{
     const original=rejectPending;rejectPending=e=>{original?.(e);reject(e);};
    })]);
    if(failure)throw failure;
    const v=assertShape(p,op,selector);
    if(op===0)exact(v,9);
    if(op===1){
     const s=textField(v);
     if(selector===0&&s!=='FUJIFILM')throw Error('Unrecognized camera manufacturer.');
     if(selector===1&&s!=='HM1')throw Error('Camera model differs from the observed LiPlay HM1 profile.');
    }
    if(op===2)exact(v,selector===0?12:selector===1?6:10);
    replies.set(op+':'+selector,v);
   }finally{
    if(timer!==undefined)clearTimeout(timer);
    awaiting=null;rejectPending=null;
   }
  }
  const get=(op:number,selector:number)=>replies.get(op+':'+selector)!;
  const image=get(2,0),battery=get(2,1),printer=get(2,2);
  const imageWidth=u16(image,2),imageHeight=u16(image,4),reportedImageLimit=u32(image,8);
  if(!imageWidth||!imageHeight||!reportedImageLimit||(printer[2]&15)>10)throw Error('Unexpected camera status values.');
  return {manufacturer:textField(get(1,0)),model:textField(get(1,1)),firmware:textField(get(1,5)),
   imageWidth,imageHeight,reportedImageLimit,batteryStateCode:battery[2],batteryLevelCode:battery[3],
   printerFlags:printer[2],filmRemainingCandidate:printer[2]&15};
 }finally{release();parser.reset();}
}
