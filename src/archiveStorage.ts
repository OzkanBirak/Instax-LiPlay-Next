import type {InkStroke,StampLayout} from './printAnnotations';
import { archiveZip, type Archive, type QrLayout, MAX_ARCHIVE_BYTES } from './soundArchive';
export async function readArchiveMedia(uri:string,max=MAX_ARCHIVE_BYTES):Promise<Uint8Array>{
  const response=await fetch(uri);if(!response.ok)throw Error('Unable to read selected file.');
  const data=new Uint8Array(await response.arrayBuffer());if(data.length>max)throw Error('Selected file exceeds the size limit.');return data;
}
export async function saveLocalArchive(a:Archive):Promise<void>{
  const zip=archiveZip(a),url=URL.createObjectURL(new Blob([Uint8Array.from(zip).buffer],{type:'application/zip'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=a.folderName+'.zip';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function shareLocalArchive(_a:Archive):Promise<void>{throw Error('Download the ZIP using Save local backup.');}
export async function finalizeNativeQr(uri:string,_qr:QrLayout):Promise<string>{return uri;}

export async function restoreArchivePhoto(a:Archive):Promise<string>{const photo=a.files.find(f=>f.role==='photo');if(!photo)throw Error('Backup has no photo.');return URL.createObjectURL(new Blob([Uint8Array.from(photo.bytes).buffer],{type:photo.mime}));}

export async function finalizeNativeAnnotations(uri:string,_ink:InkStroke[],_stamp:StampLayout|null,_qr:QrLayout|null):Promise<string>{return uri;}
