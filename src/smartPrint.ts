/** Compatibility facade for the original Smart Print prototype.
 * Use the shared engine so legacy callers cannot apply a second conflicting recipe.
 */
import {analyzePixels,recommendLook,renderLooks,type Analysis,type MainLookId} from './imageEngine';
export type Mode=MainLookId;
export type Metrics=Analysis;
export const analyze=analyzePixels;
export const recommend=recommendLook;
export function enhance(data:Uint8ClampedArray,m:Metrics,modes:Mode[],width?:number,height?:number){
 // The old signature had no dimensions. Treat it as a single row when absent.
 // Adaptive global tone and color metrics are still recomputed from the pixels.
 const w=width??data.length/4,h=height??1;
 if(!data.length)return;
 data.set(renderLooks(data,w,h,modes.map(id=>({id,strength:1}))));
}
