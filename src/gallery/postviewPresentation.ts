import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {originalBytes} from './files';
import {assertPhotoHeader,postviewDimensions} from './model';
import type {PreviewRotation} from '../previewOrientation';

/** Decode and physically rotate the received original into a separate lossless
 * PNG. No resizing, cropping, JPEG re-encoding, or original-file modifications. */
export async function renderPostview(uri:string,rotation:PreviewRotation,width=800,height=600):Promise<Uint8Array>{
 const expected=postviewDimensions(rotation,width,height);
 const context=ImageManipulator.manipulate(uri);
 try{
  context.rotate(rotation);
  const image=await context.renderAsync();
  try{
   if(image.width!==expected.width||image.height!==expected.height)throw Error('Unexpected rotated camera dimensions.');
   const saved=await image.saveAsync({format:SaveFormat.PNG});
   const bytes=await originalBytes({uri:saved.uri,name:'camera-view.png',mime:'image/png'});
   assertPhotoHeader(bytes,'png');
   if(bytes.length<33||String.fromCharCode(...bytes.subarray(12,16))!=='IHDR')throw Error('Invalid PNG presentation.');
   const header=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   if(header.getUint32(16)!==expected.width||header.getUint32(20)!==expected.height)throw Error('Unexpected PNG presentation dimensions.');
   return bytes;
  }finally{image.release();}
 }finally{context.release();}
}
