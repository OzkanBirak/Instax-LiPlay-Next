import * as ImageManipulator from 'expo-image-manipulator';
import {File} from 'expo-file-system';
import * as UPNG from 'upng-js';
import {baselineDimensions} from './protocol/printTransfer';
import {HM1_PRINT_LIMIT} from './protocol/hm1Print';
import {verifyPrintQr,type QrLayout} from './soundArchive';
/** Encode the actual finished portrait composition, never the unedited input.
 * Decode each accepted candidate and verify any Sound Archive QR before upload. */
export async function prepareNativePrint(uri:string,qr:QrLayout|null):Promise<Uint8Array>{
 const remove=(path:string)=>{try{const f=new File(path);if(f.exists)f.delete();}catch{}};
 for(let quality=1;quality>=0.29;quality-=0.05){
  let jpegUri:string|undefined,pngUri:string|undefined;
  try{
   const frame=await ImageManipulator.ImageManipulator.manipulate(uri).renderAsync();
   if(frame.width!==600||frame.height!==800)throw Error('Expected exact 600 x 800 print composition.');
   jpegUri=(await frame.saveAsync({format:ImageManipulator.SaveFormat.JPEG,compress:quality})).uri;
   const file=new File(jpegUri);
   if(file.size>HM1_PRINT_LIMIT)continue;
   const bytes=await file.bytes();
   if(bytes.length>HM1_PRINT_LIMIT)continue;
   const d=baselineDimensions(bytes);
   if(d.width!==600||d.height!==800)throw Error('JPEG dimensions changed.');
   const decoded=await ImageManipulator.ImageManipulator.manipulate(jpegUri).renderAsync();
   pngUri=(await decoded.saveAsync({format:ImageManipulator.SaveFormat.PNG})).uri;
   const png=UPNG.decode(Uint8Array.from(await new File(pngUri).bytes()).buffer);
   if(png.width!==600||png.height!==800)throw Error('JPEG could not be decoded at the required dimensions.');
   if(qr){try{verifyPrintQr(new Uint8Array(UPNG.toRGBA8(png)[0]),600,800,qr);}catch{continue;}}
   return bytes;
  }finally{if(jpegUri)remove(jpegUri);if(pngUri)remove(pngUri);}
 }
 throw Error('No verified baseline JPEG fits the HM1 reported byte limit and QR requirements.');
}
