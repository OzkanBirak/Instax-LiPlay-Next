import {baselineDimensions} from './protocol/printTransfer';
/** Offline encoding only; budget must come from the user or validated camera capability.
 * No default LiPlay byte limit. Decode every accepted candidate before handing it to callers. */
export async function preparePrintJpeg(canvas:HTMLCanvasElement,verify:(pixels:Uint8ClampedArray)=>void,maxBytes=Infinity){
 if(canvas.width!==600||canvas.height!==800)throw Error('Expected 600 x 800 canvas');
 if(!(maxBytes>0))throw Error('Invalid JPEG budget');
 for(let quality=100;quality>=30;quality-=5){
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('JPEG encoding failed')),'image/jpeg',quality/100));
  if(blob.type!=='image/jpeg'||blob.size>maxBytes)continue;
  const bytes=new Uint8Array(await blob.arrayBuffer()),d=baselineDimensions(bytes);
  if(d.width!==600||d.height!==800)throw Error('Unexpected JPEG dimensions');
  const bitmap=await createImageBitmap(blob);
  try{
   const c=document.createElement('canvas');c.width=600;c.height=800;
   const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   ctx.drawImage(bitmap,0,0);
   try{verify(ctx.getImageData(0,0,600,800).data);}catch{continue;}
   return {blob,quality,bytes:bytes.length};
  }finally{bitmap.close();}
 }
 throw Error('No baseline JPEG candidate meets the budget and verification requirements');
}
