/**
 * Android Expo Go-compatible bitmap pipeline.
 * Normalizes JPEG/HEIC/WebP/PNG via Expo ImageManipulator, processes RGBA
 * with the shared TS look engine, then writes a lossless PNG to app cache.
 * This is a CPU pipeline: no claim of GPU/real-time performance.
 */
import { Image } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';
import * as UPNG from 'upng-js';
import { analyzePixels, renderLooks, type Analysis, type LookApplication } from './imageEngine';

async function normalize(uri:string,width:number,height:number){
  if(width<=0||height<=0)throw new Error('Invalid target dimensions');
  const {width:originalWidth,height:originalHeight}=await new Promise<{width:number;height:number}>((resolve,reject)=>{
    Image.getSize(uri,(w,h)=>resolve({width:w,height:h}),reject);
  });
  if(!originalWidth||!originalHeight)throw new Error('Source image has no dimensions');
  const scale=Math.max(width/originalWidth,height/originalHeight);
  const scaledW=Math.max(width,Math.ceil(originalWidth*scale));
  const scaledH=Math.max(height,Math.ceil(originalHeight*scale));
  const context=ImageManipulator.ImageManipulator.manipulate(uri);
  context.resize({width:scaledW,height:scaledH});
  context.crop({originX:Math.floor((scaledW-width)/2),originY:Math.floor((scaledH-height)/2),width,height});
  const snapshot=await context.renderAsync();
  const saved=await snapshot.saveAsync({format:ImageManipulator.SaveFormat.PNG});
  const temporary=new File(saved.uri);
  let bytes:Uint8Array;try{bytes=await temporary.bytes();}finally{try{temporary.delete();}catch{}snapshot.release();context.release();}
  const backing=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer;
  const png=UPNG.decode(backing);
  if(png.width!==width||png.height!==height)throw new Error('Native resize dimensions mismatch');
  const frames=UPNG.toRGBA8(png);
  if(!frames.length)throw new Error('PNG had no frames');
  const pixels=new Uint8ClampedArray(frames[0]);
  const metrics=analyzePixels(pixels,width,height);
  return {pixels,metrics};
}
let normalized:{key:string;promise:ReturnType<typeof normalize>}|undefined;
export async function processImageNative(uri:string,looks:readonly LookApplication[],width:number,height:number):Promise<{uri:string|null;metrics:Analysis}>{
 const key=uri+'|'+width+'x'+height;
 if(normalized?.key!==key){
  const entry={key,promise:normalize(uri,width,height)};normalized=entry;
  void entry.promise.catch(()=>{if(normalized===entry)normalized=undefined;});
 }
 const {pixels,metrics}=await normalized.promise;
  if(!looks.length)return {uri:null,metrics};
  const result=renderLooks(pixels,width,height,looks);
  // Copy to a fresh full-length ArrayBuffer so encoded PNG has no byte offset.
  const encoded=UPNG.encode([Uint8Array.from(result).buffer],width,height,0);
  const output=new File(Paths.cache,'instax-filter-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.png');
  output.create();
  output.write(new Uint8Array(encoded));
  return {uri:output.uri,metrics};
}
