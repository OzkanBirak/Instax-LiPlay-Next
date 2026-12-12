/* InstaxBLE protocol reference, MIT; Copyright (c) 2023 Jasper van Loenen.
 * Upstream: https://github.com/javl/InstaxBLE/tree/804dca8cfaba5db48bc5f961aab106006e600303
 * See THIRD_PARTY_NOTICES.md. Not validated for LiPlay hardware. */
export type Direction = 'request' | 'response';
export type Packet = { direction: Direction; opcode: number; payload: Uint8Array };
const MAX_PACKET = 0xffff;
const header = (d: Direction) => d === 'request' ? [0x41,0x62] : [0x61,0x42];
export function instaxChecksum(bytes: Uint8Array): number {
  let sum=0;
  for (const b of bytes) sum=(sum+b)&255;
  return 255-sum;
}
export function hasValidInstaxChecksum(bytes: Uint8Array): boolean {
  return bytes.length>=7 && instaxChecksum(bytes)===0;
}
export function createInstaxPacket(opcode: number, payload: Uint8Array = new Uint8Array(), direction: Direction='request'): Uint8Array {
  if (!Number.isInteger(opcode)||opcode<0||opcode>0xffff) throw new RangeError('Invalid opcode');
  if (direction!=='request'&&direction!=='response') throw new Error('Invalid direction');
  const size=7+payload.length;
  if (size>MAX_PACKET || (direction==='response'&&size<8)) throw new RangeError('Invalid packet size');
  const out=new Uint8Array(size);
  out.set(header(direction));
  out[2]=size>>>8;out[3]=size&255;
  out[4]=opcode>>>8;out[5]=opcode&255;
  out.set(payload,6);
  out[size-1]=instaxChecksum(out.subarray(0,size-1));
  return out;
}
function readDirection(bytes: Uint8Array): Direction {
  if(bytes[0]===0x41&&bytes[1]===0x62)return 'request';
  if(bytes[0]===0x61&&bytes[1]===0x42)return 'response';
  throw new Error('Invalid Instax header');
}
export function decodeInstaxPacket(bytes: Uint8Array): Packet {
  if(bytes.length<7||bytes.length>MAX_PACKET)throw new Error('Invalid packet size');
  const direction=readDirection(bytes);
  if(direction==='response'&&bytes.length<8)throw new Error('Truncated response');
  if((bytes[2]*256+bytes[3])!==bytes.length)throw new Error('Packet length mismatch');
  if(!hasValidInstaxChecksum(bytes))throw new Error('Invalid checksum');
  return {direction,opcode:bytes[4]*256+bytes[5],payload:bytes.slice(6,-1)};
}
export function validatePacket(bytes: Uint8Array): boolean {
  try {decodeInstaxPacket(bytes);return true;}catch{return false;}
}
/** Strict stream assembler for offline capture analysis; reset after any invalid frame.
 * Does not guess alignment by looking for magic bytes inside arbitrary image data. */
export class InstaxStreamParser {
  private pending: Uint8Array = new Uint8Array();
  reset(): void {this.pending=new Uint8Array();}
  push(chunk: Uint8Array): Packet[] {
    const bytes=new Uint8Array(this.pending.length+chunk.length);
    bytes.set(this.pending);bytes.set(chunk,this.pending.length);
    const packets: Packet[]=[];
    let offset=0;
    try {
      while(bytes.length-offset>=2){
        const view=bytes.subarray(offset);
        const direction=readDirection(view);
        if(view.length<4)break;
        const n=view[2]*256+view[3];
        if(n<(direction==='response'?8:7))throw new Error('Invalid declared length');
        if(view.length<n)break;
        packets.push(decodeInstaxPacket(view.subarray(0,n)));
        offset+=n;
      }
      this.pending=bytes.slice(offset);
      return packets;
    }catch(e){this.reset();throw e;}
  }
}
