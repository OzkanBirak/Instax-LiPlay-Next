/* InstaxBLE protocol reference, MIT; Copyright (c) 2023 Jasper van Loenen.
 * Upstream: https://github.com/javl/InstaxBLE/tree/804dca8cfaba5db48bc5f961aab106006e600303
 * See THIRD_PARTY_NOTICES.md. Not validated for LiPlay hardware. */
import { decodeInstaxPacket } from './instaxPacket';
import { OPCODES, INFO_TYPES } from './instaxOpcodes';
type Prefix={responsePrefix:number; evidence:'upstream-reference-only'};
export type ReferenceStatus=Prefix & (
  {kind:'image';width:number;height:number;maxJpegBytes?:number} |
  {kind:'battery';state:number;percentage:number} |
  {kind:'printer';filmRemaining:number;charging:boolean}
);
/** Offline decoder: byte 6 is preserved without assuming its semantics.
 * Never use these fields as live LiPlay telemetry before capture verification. */
export function parseReferenceStatus(bytes:Uint8Array):ReferenceStatus|null {
  const p=decodeInstaxPacket(bytes);
  if(p.direction!=='response'||p.opcode!==OPCODES.SUPPORT_FUNCTION_INFO)return null;
  const v=p.payload;
  if(v.length<2)throw new Error('Truncated info response');
  const prefix:Prefix={responsePrefix:v[0],evidence:'upstream-reference-only'};
  switch(v[1]){
    case INFO_TYPES.IMAGE_SUPPORT_INFO: {
      if(v.length<6)throw new Error('Truncated image info');
      const width=v[2]*256+v[3],height=v[4]*256+v[5];
      if(!width||!height)throw new Error('Invalid image dimensions');
      // Community IMAGE_SUPPORT_INFO layout: only interpret optional limit for success prefix.
      const limit=v.length>=12&&v[0]===0?new DataView(v.buffer,v.byteOffset,v.byteLength).getUint32(8):0;
      return {...prefix,kind:'image',width,height,...(limit>0&&limit!==0xffffffff?{maxJpegBytes:limit}:{})};
    }
    case INFO_TYPES.BATTERY_INFO:
      if(v.length<4||v[3]>100)throw new Error('Invalid battery info');
      return {...prefix,kind:'battery',state:v[2],percentage:v[3]};
    case INFO_TYPES.PRINTER_FUNCTION_INFO:
      if(v.length<3||(v[2]&15)>10)throw new Error('Invalid film count');
      return {...prefix,kind:'printer',filmRemaining:v[2]&15,charging:!!(v[2]&128)};
    default:return null;
  }
}
