import type {MediaFile} from './model';
export async function exportOriginal(uri:string,file:MediaFile):Promise<void>{
  const a=document.createElement('a');a.href=uri;a.download=file.name;a.click();
}
