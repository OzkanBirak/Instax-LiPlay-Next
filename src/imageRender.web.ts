import type { Analysis, LookApplication } from './imageEngine';
export async function processImageNative(_uri:string,_looks:readonly LookApplication[],_width:number,_height:number):Promise<{uri:string|null;metrics:Analysis}>{
 throw new Error('The native renderer runs on Android only. Web uses HTML Canvas.');
}
