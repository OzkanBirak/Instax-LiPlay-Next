import type {DevicePhoto,MediaInput} from './model';
export type DevicePermission = 'all' | 'limited' | 'denied' | 'blocked' | 'unsupported';
export async function devicePermission(_request=false):Promise<DevicePermission>{return 'unsupported';}
export async function manageDeviceSelection():Promise<void>{throw Error('Use the local file picker in your browser.');}
export async function devicePage(_after?:string):Promise<{photos:DevicePhoto[];cursor?:string;total:number}>{return {photos:[],total:0};}
export function subscribeDevicePhotos(_refresh:()=>void):()=>void{return ()=>{};}
export async function deviceOriginal(_photo:DevicePhoto):Promise<MediaInput>{throw Error('Use the local file picker in your browser.');}

export async function deviceViewSources(photo:DevicePhoto):Promise<string[]>{return [photo.uri];}
