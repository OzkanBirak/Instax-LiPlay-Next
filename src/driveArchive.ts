import { DRIVE_SCOPE, driveFolderLink, type Archive, type ArchiveFile } from './soundArchive';
const API='https://www.googleapis.com/drive/v3';
const FIELDS='id,name,mimeType,webViewLink,sha256Checksum,appProperties';
type DriveFile={id:string;name:string;mimeType?:string;webViewLink?:string;sha256Checksum?:string};
type OAuthResponse={access_token?:string;expires_in?:number;scope?:string;error?:string};
type GIS={accounts:{oauth2:{initTokenClient:(options:{client_id:string;scope:string;callback:(r:OAuthResponse)=>void;error_callback:()=>void})=>{requestAccessToken:(options:{prompt:string})=>void}}}};
function gis(){return (window as unknown as {google?:GIS}).google;}
export function canUseDriveAuth(){return typeof window!=='undefined'&&typeof document!=='undefined'&&!/Electron/i.test(navigator.userAgent);}
let loading:Promise<void>|null=null;
export function loadGoogleIdentity():Promise<void>{
  if(!canUseDriveAuth())return Promise.reject(Error('Use a regular browser for Google sign-in.'));
  if(gis())return Promise.resolve();
  if(!loading)loading=new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=()=>gis()?resolve():reject(Error('Google sign-in unavailable.'));script.onerror=()=>reject(Error('Could not load Google sign-in.'));document.head.appendChild(script);}).catch(e=>{loading=null;throw e;});
  return loading;
}
export function authorizeDrive(clientId:string):Promise<{token:string;expiresAt:number}>{
  if(!canUseDriveAuth()||!gis())return Promise.reject(Error('Prepare Google sign-in first.'));
  if(!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId.trim()))return Promise.reject(Error('Enter your Google Web OAuth client ID.'));
  return new Promise((resolve,reject)=>{gis()!.accounts.oauth2.initTokenClient({client_id:clientId.trim(),scope:DRIVE_SCOPE,callback:r=>{
    if(r.error||!r.access_token||!r.scope?.split(' ').includes(DRIVE_SCOPE))return reject(Error('Google Drive permission was not granted.'));
    resolve({token:r.access_token,expiresAt:Date.now()+(Number(r.expires_in)||3600)*1000});
  },error_callback:()=>reject(Error('Google sign-in was closed or blocked.'))}).requestAccessToken({prompt:'consent'});});
}
function fileId(id:string){if(!/^[A-Za-z0-9_-]+$/.test(id))throw Error('Unexpected Drive file ID.');return id;}
function auth(token:string){if(!token||/[\r\n]/.test(token))throw Error('Invalid access token.');return {Authorization:'Bearer '+token};}
async function json<T>(url:string,token:string,init:RequestInit={}):Promise<T>{
  const res=await fetch(url,{...init,headers:{...auth(token),'Content-Type':'application/json',...init.headers},redirect:'error'});
  if(!res.ok)throw Error('Google Drive request failed (HTTP '+res.status+'). Reauthorize or retry after checking quota.');
  return res.json() as Promise<T>;
}
async function find(token:string,parent:string,key:string):Promise<DriveFile|null>{
  fileId(parent);if(!/^[a-zA-Z0-9_-]+$/.test(key))throw Error('Invalid archive key.');
  const q="'"+parent+"' in parents and trashed = false and appProperties has { key='instaxArchiveKey' and value='"+key+"' }";
  const found=await json<{files:DriveFile[];nextPageToken?:string}>(API+'/files?q='+encodeURIComponent(q)+'&fields='+encodeURIComponent('nextPageToken,files('+FIELDS+')')+'&pageSize=100',token);
  if(found.nextPageToken||found.files.length>1)throw Error('Duplicate archive entries detected. Review the Drive folder before retrying.');
  return found.files[0]||null;
}
async function folder(token:string,parent:string,key:string,name:string):Promise<DriveFile>{
  const existing=await find(token,parent,key);if(existing){if(existing.mimeType!=='application/vnd.google-apps.folder')throw Error('Unexpected archive item type.');return existing;}
  return json<DriveFile>(API+'/files?fields='+encodeURIComponent(FIELDS),token,{method:'POST',body:JSON.stringify({name,mimeType:'application/vnd.google-apps.folder',parents:[parent],appProperties:{instaxArchiveKey:key}})});
}
async function upload(token:string,parent:string,a:Archive,f:ArchiveFile):Promise<void>{
  const key=a.id+'-'+f.role,existing=await find(token,parent,key);
  if(existing){if(existing.sha256Checksum!==f.sha256)throw Error('Existing Drive file checksum does not match. No file was overwritten.');return;}
  const init=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields='+encodeURIComponent(FIELDS),{method:'POST',headers:{...auth(token),'Content-Type':'application/json','X-Upload-Content-Type':f.mime,'X-Upload-Content-Length':String(f.bytes.length)},body:JSON.stringify({name:f.name,mimeType:f.mime,parents:[parent],appProperties:{instaxArchiveKey:key}}),redirect:'error'});
  const session=init.headers.get('Location');
  if(!init.ok||!session||!/^https:\/\/www\.googleapis\.com\/upload\/drive\//.test(session))throw Error('Could not start resumable upload.');
  let offset=0,failures=0,query=false;
  while(offset<f.bytes.length||query){
    const end=Math.min(offset+1024*1024,f.bytes.length);
    let res:Response;
    try{res=await fetch(session,{method:'PUT',headers:{...auth(token),'Content-Type':f.mime,'Content-Range':query?'bytes */'+f.bytes.length:'bytes '+offset+'-'+(end-1)+'/'+f.bytes.length},body:query?undefined:new Blob([Uint8Array.from(f.bytes.subarray(offset,end)).buffer],{type:f.mime})});}
    catch{if(++failures>3)throw Error('Upload interrupted. Keep the local ZIP and retry.');query=true;continue;}
    if(res.status===308){const range=res.headers.get('Range');const next=range?Number(/^bytes=0-(\d+)$/.exec(range)?.[1])+1:0;if(!Number.isFinite(next)||next<offset||next>=f.bytes.length)throw Error('Invalid resumable upload offset.');if(next===offset&&++failures>3)throw Error('Upload made no progress.');offset=next;query=false;continue;}
    if(res.ok){const saved=await res.json() as DriveFile;if(saved.sha256Checksum!==f.sha256)throw Error('Drive did not confirm the expected SHA-256 checksum. Keep the local backup.');return;}
    if(res.status===429||res.status>=500){if(++failures>3)throw Error('Drive is temporarily unavailable.');await new Promise(resolve=>setTimeout(resolve,Math.min(8000,500*2**failures)));query=true;continue;}
    throw Error('Upload failed (HTTP '+res.status+'). Keep the local ZIP and retry.');
  }
  throw Error('Upload completion was not confirmed.');
}
type Permission={type:string;role:string;allowFileDiscovery?:boolean};
async function permissions(token:string,id:string){
  const result=await json<{permissions:Permission[];nextPageToken?:string}>(API+'/files/'+fileId(id)+'/permissions?fields=nextPageToken,permissions(type,role,allowFileDiscovery)&pageSize=100',token);
  if(result.nextPageToken)throw Error('Unable to verify all folder permissions.');return result.permissions;
}
export async function uploadArchive(a:Archive,token:string,shareAnyone:boolean,progress:(message:string)=>void):Promise<string>{
  progress('Preparing Drive folders...');
  const root=await folder(token,'root','root-v1','Instax LiPlay Next');
  const year=await folder(token,fileId(root.id),'year-'+a.year,a.year);
  const month=await folder(token,fileId(year.id),'month-'+a.month,a.month);
  const target=await folder(token,fileId(month.id),'capture-'+a.id,a.folderName);
  const before=await permissions(token,target.id);
  if(before.some(p=>p.type==='anyone'||p.type==='domain'||p.type==='group'||(p.type==='user'&&p.role!=='owner'))&&!shareAnyone)throw Error('This folder already has sharing permissions. Review them in Drive before using Private mode.');
  for(const f of a.files){progress('Uploading '+f.name+'...');await upload(token,fileId(target.id),a,f);}
  if(shareAnyone&&before.some(p=>p.type==='anyone'&&p.role!=='reader'))throw Error('The folder already has broader link access. Review permissions in Drive.');
  if(shareAnyone&&!before.some(p=>p.type==='anyone'&&p.role==='reader')){
    progress('Applying explicitly requested link sharing...');
    await json(API+'/files/'+fileId(target.id)+'/permissions',token,{method:'POST',body:JSON.stringify({type:'anyone',role:'reader',allowFileDiscovery:false})});
  }
  const after=await permissions(token,target.id);
  if(shareAnyone&&!after.some(p=>p.type==='anyone'&&p.role==='reader'))throw Error('Link-sharing permission was not confirmed.');
  if(!shareAnyone&&after.some(p=>p.role!=='owner'))throw Error('Private access could not be confirmed.');
  const info=await json<DriveFile>(API+'/files/'+fileId(target.id)+'?fields='+encodeURIComponent(FIELDS),token);
  return driveFolderLink(info.webViewLink||'');
}
