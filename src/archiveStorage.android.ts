import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as UPNG from 'upng-js';
import { archiveZip, type Archive, type QrLayout, MAX_ARCHIVE_BYTES, paintQr, verifyPrintQr } from './soundArchive';
export async function readArchiveMedia(uri:string):Promise<Uint8Array>{
  const file=new File(uri);if(file.size>MAX_ARCHIVE_BYTES)throw Error('File is larger than 32 MB.');
  return file.bytes();
}
function archiveFile(a:Archive){return new File(Paths.document,a.folderName+'.zip');}
export async function saveLocalArchive(a:Archive):Promise<void>{
  const file=archiveFile(a);if(!file.exists){file.create();file.write(archiveZip(a));}
}
export async function shareLocalArchive(a:Archive):Promise<void>{
  await saveLocalArchive(a);
  if(!await Sharing.isAvailableAsync())throw Error('Sharing is unavailable on this device.');
  await Sharing.shareAsync(archiveFile(a).uri,{mimeType:'application/zip',dialogTitle:'Export Sound Archive'});
}
export async function finalizeNativeQr(uri:string,q:QrLayout):Promise<string>{
  const bytes=await new File(uri).bytes(),png=UPNG.decode(Uint8Array.from(bytes).buffer);
  if(png.width!==600||png.height!==800)throw Error('Export dimensions are not 600 × 800.');
  const pixels=new Uint8Array(UPNG.toRGBA8(png)[0]);
  paintQr(pixels,600,800,q);verifyPrintQr(pixels,600,800,q);
  const file=new File(Paths.cache,'instax-sound-'+Date.now()+'.png');file.create();file.write(new Uint8Array(UPNG.encode([Uint8Array.from(pixels).buffer],600,800,0)));return file.uri;
}
