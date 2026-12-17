import type {QrLayout} from './soundArchive';
export async function prepareNativePrint(_uri:string,_qr:QrLayout|null):Promise<Uint8Array>{throw Error('Direct printing requires Android.');}
