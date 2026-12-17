import type {BorderName,PrintLayout} from './theme';

/** Canonical geometry for the printable image area, not the physical film frame.
 * Preview, native capture, and web export all use these output-space rectangles. */
export type PrintRect={x:number;y:number;width:number;height:number};
export const PRINT_WIDTH=600,PRINT_HEIGHT=800;
export const DEFAULT_PRINT_LAYOUT:PrintLayout='full-bleed';
export const DEFAULT_PRINT_BORDER:BorderName='none';
export const LEGACY_FRAME_LAYOUT:PrintLayout='digital-frame';
const inset=(r:PrintRect,n:number):PrintRect=>({x:r.x+n,y:r.y+n,width:r.width-2*n,height:r.height-2*n});
export function printGeometry(layout:PrintLayout,border:BorderName,caption:string){
 const digital=layout==='digital-frame';
 const borderWidth=border==='neon'?9:border==='double'?6:border==='classic'?2:0;
 const frame:PrintRect=digital?{x:14,y:14,width:572,height:724}:{x:0,y:0,width:PRINT_WIDTH,height:PRINT_HEIGHT};
 const image=inset(frame,borderWidth);
 // Digital frame preserves the old card footer. Full bleed reserves no pixels
 // for a blank caption; a deliberate caption overlays the actual photograph.
 const captionBox:PrintRect|null=digital?{x:14,y:738,width:572,height:48}:caption.trim()?{x:24+borderWidth,y:736-borderWidth,width:552-2*borderWidth,height:40}:null;
 // Keep the full-bleed timestamp at least 24 px from the film edge, and above an
 // intentional caption. The QR retains its existing conservative placement.
 let stampArea=digital?image:inset(image,12);
 if(!digital&&captionBox)stampArea={...stampArea,height:Math.min(stampArea.y+stampArea.height,captionBox.y-4)-stampArea.y};
 const doubleLine=border==='double'?inset(image,10):null;
 return {frame,image,borderWidth,captionBox,stampArea,doubleLine,digital};
}
/** Cover the target without stretching or letterboxing. */
export function coverRect(sourceWidth:number,sourceHeight:number,target:PrintRect):PrintRect{
 if(!(sourceWidth>0&&sourceHeight>0&&target.width>0&&target.height>0))throw Error('Invalid photo geometry.');
 const scale=Math.max(target.width/sourceWidth,target.height/sourceHeight);
 const width=sourceWidth*scale,height=sourceHeight*scale;
 return {x:target.x+(target.width-width)/2,y:target.y+(target.height-height)/2,width,height};
}
