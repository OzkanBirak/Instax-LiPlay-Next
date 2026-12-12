import { MAX_STICKER_BYTES, NORMALIZED_SIDE, fitSticker, inspectSticker, stickerHash, type StickerInput } from './stickerModel';
export async function storeSticker(input:StickerInput):Promise<{id:string;uri:string}>{
  if((input.size||0)>MAX_STICKER_BYTES)throw Error('Sticker exceeds 8 MB.');
  if(!/^(blob:|data:image\/|file:)/i.test(input.uri))throw Error('Select a local file; remote links are not accepted.');
  const response=await fetch(input.uri);if(!response.ok)throw Error('Could not read selected file.');
  const bytes=new Uint8Array(await response.arrayBuffer()),info=inspectSticker(bytes),id=stickerHash(bytes);
  const url=URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer],{type:info.format==='jpeg'?'image/jpeg':'image/'+info.format}));
  try{
    const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const im=new window.Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Image could not be decoded.'));im.src=url;});
    const w=image.naturalWidth,h=image.naturalHeight;if(!w||!h||w>4096||h>4096||w*h>16000000)throw Error('Invalid decoded image size.');
    const cv=document.createElement('canvas');cv.width=cv.height=NORMALIZED_SIDE;
    const ctx=cv.getContext('2d');if(!ctx)throw Error('Canvas is unavailable.');
    const r=fitSticker(w,h);ctx.drawImage(image,r.x,r.y,r.width,r.height);
    return {id,uri:cv.toDataURL('image/png')};
  }finally{URL.revokeObjectURL(url);}
}
export async function deleteStoredSticker(_id:string):Promise<void>{}
