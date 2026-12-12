import { archiveZip, type Archive, type QrLayout, MAX_ARCHIVE_BYTES } from './soundArchive';
export async function readArchiveMedia(uri:string):Promise<Uint8Array>{
  const response=await fetch(uri);if(!response.ok)throw Error('Unable to read selected file.');
  const data=new Uint8Array(await response.arrayBuffer());if(data.length>MAX_ARCHIVE_BYTES)throw Error('File is larger than 32 MB.');return data;
}
export async function saveLocalArchive(a:Archive):Promise<void>{
  const zip=archiveZip(a),url=URL.createObjectURL(new Blob([Uint8Array.from(zip).buffer],{type:'application/zip'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=a.folderName+'.zip';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function shareLocalArchive(_a:Archive):Promise<void>{throw Error('Download the ZIP using Save local backup.');}
export async function finalizeNativeQr(uri:string,_qr:QrLayout):Promise<string>{return uri;}
