import {createInstaxPacket,decodeInstaxPacket} from './instaxPacket';
import {OPCODES as O} from './instaxOpcodes';
// Independent implementation of protocol facts, corroborated by InstaxBLE issue #2.
// Offline only. Never infer a negotiated chunk size or a file cap from the model name.
export const COMMUNITY_LIPLAY={model:'HM1',chunk:1808,attPayload:182} as const;
const u32=(n:number)=>{if(!Number.isInteger(n)||n<0||n>0xffffffff)throw Error('Invalid unsigned integer');const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n);return a;};
const read32=(a:Uint8Array,at:number)=>new DataView(a.buffer,a.byteOffset,a.byteLength).getUint32(at);
export function baselineDimensions(jpeg:Uint8Array):{width:number;height:number}{
 if(jpeg.length<4||jpeg[0]!==255||jpeg[1]!==216||jpeg[jpeg.length-2]!==255||jpeg[jpeg.length-1]!==217)throw Error('JPEG markers missing');
 let at=2,dim:{width:number;height:number}|null=null;
 while(at<jpeg.length-2){
  if(jpeg[at++]!==255)throw Error('Invalid JPEG marker');
  while(at<jpeg.length&&jpeg[at]===255)at++;
  const m=jpeg[at++];
  if(m===0xda){if(!dim||at+2>jpeg.length||jpeg[at]*256+jpeg[at+1]<2||at+jpeg[at]*256+jpeg[at+1]>jpeg.length-2)throw Error('Invalid JPEG scan');return dim;}
  if(at+2>jpeg.length)throw Error('Truncated JPEG segment');
  const n=jpeg[at]*256+jpeg[at+1];if(n<2||at+n>jpeg.length-2)throw Error('Invalid JPEG segment');
  if(m===0xc0){if(n<8||jpeg[at+2]!==8||dim)throw Error('Invalid baseline JPEG frame');const height=jpeg[at+3]*256+jpeg[at+4],width=jpeg[at+5]*256+jpeg[at+6];if(!width||!height)throw Error('Invalid JPEG dimensions');dim={width,height};}
  else if([0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(m))throw Error('Only baseline JPEG is accepted');
  at+=n;
 }
 throw Error('Missing JPEG scan');
}
export function downloadStart(size:number):Uint8Array{
 if(size<=0||size>16*1024*1024)throw Error('Invalid local JPEG size');
 const p=new Uint8Array(8);p[0]=2;p.set(u32(size),4);return createInstaxPacket(O.PRINT_IMAGE_DOWNLOAD_START,p);
}
function success(raw:Uint8Array,opcode:number){const p=decodeInstaxPacket(raw);if(p.direction!=='response'||p.opcode!==opcode||p.payload[0]!==0)throw Error('Unexpected or refused print reply');return p.payload.subarray(1);}
export function negotiatedChunk(raw:Uint8Array){const data=success(raw,O.PRINT_IMAGE_DOWNLOAD_START);if(data.length!==4)throw Error('Missing chunk size');const n=read32(data,0);if(n<1||n>4096)throw Error('Unsupported chunk size');return n;}
export function downloadChunk(jpeg:Uint8Array,index:number,chunk:number){
 if(!Number.isInteger(chunk)||chunk<1||chunk>4096||!Number.isInteger(index)||index<0||index>=Math.ceil(jpeg.length/chunk))throw Error('Invalid chunk index or size');
 const data=new Uint8Array(chunk+4);data.set(u32(index));data.set(jpeg.subarray(index*chunk,(index+1)*chunk),4);
 return createInstaxPacket(O.PRINT_IMAGE_DOWNLOAD_DATA,data);
}
export function checkChunkAck(raw:Uint8Array,index:number){const data=success(raw,O.PRINT_IMAGE_DOWNLOAD_DATA);if(data.length!==4||read32(data,0)!==index)throw Error('Wrong image chunk acknowledgement');}
export function fragmentFrame(frame:Uint8Array,limit:number){decodeInstaxPacket(frame);if(!Number.isInteger(limit)||limit<1||limit>512)throw Error('Invalid ATT payload limit');const pieces:Uint8Array[]=[];for(let at=0;at<frame.length;at+=limit)pieces.push(frame.slice(at,at+limit));return pieces;}
export interface PrintFixture{readonly kind:'fixture';exchange(frame:Uint8Array):Promise<Uint8Array>;close():Promise<void>;}
/** No physical transport, automatic retries or print commit. Cancel must be acknowledged. */
export async function testPrintTransfer(jpeg:Uint8Array,wire:PrintFixture,maxBytes?:number,onProgress:(n:number)=>void=()=>{}){
 if(wire.kind!=='fixture')throw Error('Hardware print transfer is disabled');
 const d=baselineDimensions(jpeg);if(d.width!==600||d.height!==800)throw Error('Expected 600 x 800 JPEG');
 if(maxBytes!==undefined&&(!Number.isInteger(maxBytes)||maxBytes<1||jpeg.length>maxBytes))throw Error('JPEG exceeds supplied budget');
 try{
  const chunk=negotiatedChunk(await wire.exchange(downloadStart(jpeg.length))),count=Math.ceil(jpeg.length/chunk);
  for(let i=0;i<count;i++){checkChunkAck(await wire.exchange(downloadChunk(jpeg,i,chunk)),i);onProgress((i+1)/count);}
  success(await wire.exchange(createInstaxPacket(O.PRINT_IMAGE_DOWNLOAD_END)),O.PRINT_IMAGE_DOWNLOAD_END);
  success(await wire.exchange(createInstaxPacket(O.PRINT_IMAGE_DOWNLOAD_CANCEL)),O.PRINT_IMAGE_DOWNLOAD_CANCEL);
  return {bytes:jpeg.length,chunks:count,chunkSize:chunk,cancelled:true as const};
 }finally{await wire.close();}
}
