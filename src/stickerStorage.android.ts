import { File, Directory, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as UPNG from 'upng-js';
import { MAX_STICKER_BYTES, NORMALIZED_SIDE, fitSticker, inspectSticker, stickerHash, type StickerInput } from './stickerModel';
function directory(){return new Directory(Paths.document,'stickers-v1');}
function assetFile(id:string){if(!/^[a-f0-9]{64}$/.test(id))throw Error('Invalid sticker ID.');return new File(directory(),id+'.png');}
export async function storeSticker(input:StickerInput):Promise<{id:string;uri:string}>{
  if((input.size||0)>MAX_STICKER_BYTES)throw Error('Sticker exceeds 8 MB.');
  const uri=input.uri.startsWith('/')?'file://'+input.uri:input.uri;
  if(!/^(file|content):\/\//.test(uri))throw Error('Select a local image; remote links are not accepted.');
  const file=new File(uri);if(file.size>MAX_STICKER_BYTES)throw Error('Sticker exceeds 8 MB.');
  const bytes=await file.bytes(),info=inspectSticker(bytes),id=stickerHash(bytes);
  // Copy the granted content to a private cache file before decoding. The actual format determines the extension.
  const tmp=new File(Paths.cache,'sticker-import-'+id+'.'+info.format);
  let rendered:File|null=null;
  try{
    if(!tmp.exists)tmp.create();tmp.write(bytes);
    const r=fitSticker(info.width,info.height);
    const context=ImageManipulator.ImageManipulator.manipulate(tmp.uri);
    context.resize(info.width>=info.height?{width:r.width}:{height:r.height});
    const image=await context.renderAsync(),saved=await image.saveAsync({format:ImageManipulator.SaveFormat.PNG});
    rendered=new File(saved.uri);const png=UPNG.decode(Uint8Array.from(await rendered.bytes()).buffer);
    if(png.width<1||png.height<1||png.width>NORMALIZED_SIDE||png.height>NORMALIZED_SIDE)throw Error('Unexpected sticker dimensions after decoding.');
    const pixels=new Uint8Array(UPNG.toRGBA8(png)[0]);
    const square=new Uint8Array(NORMALIZED_SIDE*NORMALIZED_SIDE*4),x=Math.floor((NORMALIZED_SIDE-png.width)/2),y=Math.floor((NORMALIZED_SIDE-png.height)/2);
    for(let row=0;row<png.height;row++)square.set(pixels.subarray(row*png.width*4,(row+1)*png.width*4),((y+row)*NORMALIZED_SIDE+x)*4);
    const encoded=new Uint8Array(UPNG.encode([square.buffer],NORMALIZED_SIDE,NORMALIZED_SIDE,0));
    const dir=directory();if(!dir.exists)dir.create({intermediates:true,idempotent:true});
    const target=assetFile(id);if(!target.exists)target.create();target.write(encoded);
    return {id,uri:target.uri};
  }finally{try{if(tmp.exists)tmp.delete();}catch{}try{if(rendered?.exists)rendered.delete();}catch{}}
}
export async function deleteStoredSticker(id:string):Promise<void>{const f=assetFile(id);if(f.exists)f.delete();}
