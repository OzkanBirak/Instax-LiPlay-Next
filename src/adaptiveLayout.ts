// All coordinates are logical units relative to the measured content root.
export type Rect={x:number;y:number;width:number;height:number};
export type FoldInfo={axis:'horizontal'|'vertical';start:number;end:number;width:number;height:number;halfOpened:boolean;separating:boolean};
export type EditorLayout={mode:'stacked'|'tabletop'|'side-by-side';area:Rect;preview:Rect;tools:Rect;swap:Rect|null;hinge:boolean};
const rect=(x:number,y:number,width:number,height:number):Rect=>({x,y,width:Math.max(0,width),height:Math.max(0,height)});
export function validFold(f:FoldInfo|null,w:number,h:number):FoldInfo|null{
  if(!f||!['horizontal','vertical'].includes(f.axis)||![f.start,f.end,f.width,f.height,w,h].every(Number.isFinite)||Math.abs(f.width-w)>8||Math.abs(f.height-h)>8)return null;
  const extent=f.axis==='vertical'?w:h;
  return f.start>0&&f.end>=f.start&&f.end<extent&&(f.halfOpened||f.separating||f.axis==='vertical')?f:null;
}
export function singleArea(w:number,h:number,fold:FoldInfo|null):Rect{
  const f=validFold(fold,w,h);
  if(!f||(!f.separating&&!f.halfOpened))return rect(0,0,w,h);
  if(f.axis==='vertical')return f.start>=w-f.end?rect(0,0,f.start,h):rect(f.end,0,w-f.end,h);
  return f.start>=h-f.end?rect(0,0,w,f.start):rect(0,f.end,w,h-f.end);
}
export function getEditorLayout(w:number,h:number,fold:FoldInfo|null,swapped=false):EditorLayout{
  const f=validFold(fold,w,h),area=rect(0,0,w,h);
  const stacked=(a:Rect):EditorLayout=>({mode:'stacked',area:a,preview:a,tools:a,swap:null,hinge:false});
  if(f?.axis==='horizontal'&&(f.halfOpened||f.separating)){
    if(f.start<100||h-f.end<100)return stacked(singleArea(w,h,f));
    return {mode:'tabletop',area,preview:rect(0,0,w,f.start),tools:rect(0,f.end,w,h-f.end),swap:null,hinge:true};
  }
  if(f?.axis==='vertical'){
    if(f.start<182||w-f.end<130)return stacked(singleArea(w,h,f));
    // Reserve space immediately beside the hinge rather than placing a button on it.
    const left=rect(0,0,f.start-52,h),right=rect(f.end,0,w-f.end,h);
    return {mode:'side-by-side',area,preview:swapped?right:left,tools:swapped?left:right,swap:rect(f.start-50,Math.max(0,(h-48)/2),48,48),hinge:true};
  }
  if(w>=600&&h>=260){
    const gap=52,half=(w-gap)/2,left=rect(0,0,half,h),right=rect(half+gap,0,half,h);
    return {mode:'side-by-side',area,preview:swapped?right:left,tools:swapped?left:right,swap:rect(half+2,Math.max(0,(h-48)/2),48,48),hinge:false};
  }
  return stacked(area);
}
export function fitPrintPreview(width:number,height?:number):number{
  return Math.max(1,Math.floor(Math.min(600,Math.max(1,width-24),height===undefined?600:Math.max(1,(height-24)*600/800))));
}
export function navigationRailWidth(width:number,height:number,fold:FoldInfo|null,desktop:boolean,immersive=false):number{
  if(fold||height<420)return 0;
  return width>=1100?(desktop?236:200):!immersive&&width>=600?80:0;
}

export function windowClass(width:number):'compact'|'medium'|'expanded'|'large'|'extra-large'{return width<600?'compact':width<840?'medium':width<1200?'expanded':width<1600?'large':'extra-large';}
export function gridColumns(width:number,minWidth=160,gap=8,max=6){return Math.max(1,Math.min(max,Math.floor((Math.max(0,width)+gap)/(minWidth+gap))));}
