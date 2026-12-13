import {paintAnnotations,type InkStroke,type StampLayout} from './printAnnotations';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as UPNG from 'upng-js';
import { archiveZip, restoreArchive, type Archive, type QrLayout, MAX_ARCHIVE_BYTES, paintQr, verifyPrintQr } from './soundArchive';
export async function readArchiveMedia(uri:string,max=MAX_ARCHIVE_BYTES):Promise<Uint8Array>{
  const file=new File(uri);if(file.size>max)throw Error('Selected file exceeds the size limit.');
  return file.bytes();
}
function archiveFile(a:Archive){return new File(Paths.document,a.folderName+'.zip');}
export async function saveLocalArchive(a:Archive):Promise<void>{
  const file=archiveFile(a);if(file.exists){const existing=restoreArchive(await file.bytes());if(existing.id!==a.id||existing.files.some((item,i)=>item.sha256!==a.files[i]?.sha256))throw Error('A different backup already has this folder name. No file was overwritten.');return;}file.create();file.write(archiveZip(a));
}
export async function shareLocalArchive(a:Archive):Promise<void>{
  await saveLocalArchive(a);
  if(!await Sharing.isAvailableAsync())throw Error('Sharing is unavailable on this device.');
  await Sharing.shareAsync(archiveFile(a).uri,{mimeType:'application/zip',dialogTitle:'Export Sound Archive'});
}
export async function finalizeNativeQr(uri:string,q:QrLayout):Promise<string>{return finalizeNativeAnnotations(uri,[],null,q);}
export async function finalizeNativeAnnotations(uri:string,ink:InkStroke[],stamp:StampLayout|null,q:QrLayout|null):Promise<string>{
  const bytes=await new File(uri).bytes(),png=UPNG.decode(Uint8Array.from(bytes).buffer);
  if(png.width!==600||png.height!==800)throw Error('Export dimensions are not 600 × 800.');
  const pixels=new Uint8Array(UPNG.toRGBA8(png)[0]);
  paintAnnotations(pixels,ink,stamp);
  if(q){paintQr(pixels,600,800,q);verifyPrintQr(pixels,600,800,q);}
  const file=new File(Paths.cache,'instax-sound-'+Date.now()+'.png');file.create();file.write(new Uint8Array(UPNG.encode([Uint8Array.from(pixels).buffer],600,800,0)));return file.uri;
}

export async function restoreArchivePhoto(a:Archive):Promise<string>{const photo=a.files.find(f=>f.role==='photo');if(!photo)throw Error('Backup has no photo.');const file=new File(Paths.cache,'restored-'+a.id+'-'+photo.name);if(!file.exists)file.create();file.write(photo.bytes);return file.uri;}
