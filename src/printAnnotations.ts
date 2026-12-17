// All geometry lives in the actual 600 x 800 composition, not the screen or source JPEG.
export const PRINT_W=600,PRINT_H=800;
export type InkPoint={x:number;y:number;pressure:number;tilt?:number};
export type InkStroke={color:string;width:number;points:InkPoint[]};
export type InkEvent={phase:'start'|'move'|'end'|'cancel';points:InkPoint[];eraser?:boolean};
export const MAX_STROKES=120,MAX_POINTS=1200,MAX_TOTAL_POINTS=12000;
export const INK_COLORS=['#171717','#FFFFFF','#FFFF1E','#FF709A','#83D8D0','#9F8DF3'] as const;
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export function inkPoint(x:number,y:number,pressure:number=0.5,tilt?:number):InkPoint{
  return {x:clamp(Number.isFinite(x)?x:0,0,PRINT_W),y:clamp(Number.isFinite(y)?y:0,0,PRINT_H),pressure:clamp(Number.isFinite(pressure)?pressure:0.5,0.05,1),...(typeof tilt==='number'&&Number.isFinite(tilt)?{tilt:clamp(tilt,0,1)}:{})};
}
export function pointFromSurface(x:number,y:number,w:number,h:number,pressure=0.5,tilt?:number){
  return inkPoint(x*PRINT_W/Math.max(1,w),y*PRINT_H/Math.max(1,h),pressure,tilt);
}
export function appendPoints(stroke:InkStroke,points:InkPoint[],limit=MAX_POINTS):InkStroke{
  const result=stroke.points.slice();
  for(const p of points){
    if(result.length>=Math.min(MAX_POINTS,limit))break;
    const next=inkPoint(p.x,p.y,p.pressure,p.tilt),last=result[result.length-1];
    if(!last||Math.hypot(next.x-last.x,next.y-last.y)>=0.6||Math.abs(next.pressure-last.pressure)>0.12||Math.abs((next.tilt||0)-(last.tilt||0))>0.1)result.push(next);
  }
  return {...stroke,points:result};
}
export type InkSegment={x1:number;y1:number;x2:number;y2:number;width:number;color:string;opacity:number};
export function inkSegments(stroke:InkStroke):InkSegment[]{
  const pts=stroke.points;
  if(!pts.length)return [];
  const lean=(a:InkPoint,b:InkPoint)=>((a.tilt||0)+(b.tilt||0))/2;
  const width=(a:InkPoint,b:InkPoint)=>Math.round(clamp(stroke.width*(0.35+0.65*(a.pressure+b.pressure))*(1+lean(a,b)),1,48));
  const opacity=(a:InkPoint,b:InkPoint)=>Math.round((1-lean(a,b)*0.6)*20)/20;
  if(pts.length===1){const p=pts[0];return [{x1:p.x,y1:p.y,x2:p.x,y2:p.y,width:width(p,p),color:stroke.color,opacity:opacity(p,p)}];}
  return pts.slice(1).map((p,i)=>({x1:pts[i].x,y1:pts[i].y,x2:p.x,y2:p.y,width:width(pts[i],p),color:stroke.color,opacity:opacity(pts[i],p)}));
}
export type StampStyle='retro'|'white'|'dark'|'transparent';
export type StampCorner='top-left'|'top-right'|'bottom-left'|'bottom-right';
export type StampFormat='YYYY-MM-DD'|'DD/MM/YYYY'|'MM/DD/YYYY'|'YYYY.MM.DD';
export type StampMode='date'|'date-time'|'time';
export type StampOptions={enabled:boolean;style:StampStyle;corner:StampCorner;format:StampFormat;mode:StampMode;opacity:number;size:number};
export const DEFAULT_STAMP:StampOptions={enabled:false,style:'transparent',corner:'bottom-right',format:'YYYY-MM-DD',mode:'date-time',opacity:50,size:21};
export type StampRect={x:number;y:number;width:number;height:number};
export type StampShape=StampRect&{color:string;opacity:number};
export type StampLayout={shapes:StampShape[];text:string;corner:StampCorner;bounds:StampRect};
export function normalizeStampTime(value:string):string|null{
  const m=/^(\d{4})[-:]([0-9]{2})[-:]([0-9]{2})[T ]([0-9]{2}):([0-9]{2})(?::([0-9]{2}))?$/.exec(value.trim());
  if(!m)return null;
  const [y,mo,d,h,mi,s]=m.slice(1,6).concat(m[6]||'00').map(Number);
  const t=new Date(Date.UTC(y,mo-1,d,h,mi,s));
  if(y<1900||t.getUTCFullYear()!==y||t.getUTCMonth()!==mo-1||t.getUTCDate()!==d||t.getUTCHours()!==h||t.getUTCMinutes()!==mi||t.getUTCSeconds()!==s)return null;
  return m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':'+(m[6]||'00');
}
export function localStampNow(date=new Date()):string{
  const pad=(n:number)=>String(n).padStart(2,'0');
  return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())+'T'+pad(date.getHours())+':'+pad(date.getMinutes())+':'+pad(date.getSeconds());
}
export function stampText(value:string,format:StampFormat,mode:StampMode):string{
  const v=normalizeStampTime(value);if(!v)return '';
  const y=v.slice(0,4),m=v.slice(5,7),d=v.slice(8,10),time=v.slice(11,16);
  const date=format==='DD/MM/YYYY'?d+'/'+m+'/'+y:format==='MM/DD/YYYY'?m+'/'+d+'/'+y:format==='YYYY.MM.DD'?y+'.'+m+'.'+d:y+'-'+m+'-'+d;
  return mode==='date'?date:mode==='time'?time:date+' '+time;
}
// Original compact 5x7 numerical glyphs. Each cell is an output-space rectangle.
const GLYPHS:Record<string,string[]>={
 '0':['01110','10001','10011','10101','11001','10001','01110'],
 '1':['00100','01100','00100','00100','00100','00100','01110'],
 '2':['01110','10001','00001','00010','00100','01000','11111'],
 '3':['11110','00001','00001','01110','00001','00001','11110'],
 '4':['00010','00110','01010','10010','11111','00010','00010'],
 '5':['11111','10000','10000','11110','00001','00001','11110'],
 '6':['01110','10000','10000','11110','10001','10001','01110'],
 '7':['11111','00001','00010','00100','01000','01000','01000'],
 '8':['01110','10001','10001','01110','10001','10001','01110'],
 '9':['01110','10001','10001','01111','00001','00001','01110'],
 '-':['00000','00000','00000','11111','00000','00000','00000'],
 '/':['00001','00001','00010','00100','01000','10000','10000'],
 '.':['00000','00000','00000','00000','00000','00110','00110'],
 ':':['00000','00110','00110','00000','00110','00110','00000'],
 ' ':['00000','00000','00000','00000','00000','00000','00000']
};
function overlaps(a:StampRect,b:StampRect){return a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;}
export function dateStampLayout(options:StampOptions,value:string,qr:StampRect|null=null,borderInset=0,printArea?:StampRect):StampLayout|null{
  const text=stampText(value,options.format,options.mode);
  if(!options.enabled||!text)return null;
  // Legacy callers preserve the original card geometry. Print Studio supplies
  // its actual image/safe rectangle, including intentional caption avoidance.
  const inset=Math.max(0,Math.min(9,borderInset)),margin=12;
  const area=printArea??{x:14+inset,y:14+inset,width:572-2*inset,height:724-2*inset};
  const cell=clamp(Math.round(options.size/7),2,4),padding=options.style==='dark'?6:0;
  const textW=(text.length*6-1)*cell,w=textW+padding*2,h=7*cell+padding*2;
  const corners:StampCorner[]=[options.corner,...(['top-right','top-left','bottom-left','bottom-right'] as StampCorner[]).filter(c=>c!==options.corner)];
  let chosen=corners[0],bounds:StampRect={x:0,y:0,width:w,height:h};
  for(const c of corners){
    const r={x:c.endsWith('right')?area.x+area.width-margin-w:area.x+margin,y:c.startsWith('bottom')?area.y+area.height-margin-h:area.y+margin,width:w,height:h};
    if(r.x<area.x||r.y<area.y||r.x+w>area.x+area.width||r.y+h>area.y+area.height)continue;
    chosen=c;bounds=r;if(!qr||!overlaps(r,qr))break;
  }
  if(bounds.x<area.x||bounds.y<area.y||bounds.x+w>area.x+area.width||bounds.y+h>area.y+area.height||(qr&&overlaps(bounds,qr)))return null;
  const alpha=options.style==='transparent'?clamp(options.opacity,0,100)/100:1;
  const color=options.style==='retro'?'#FF9B38':'#FFFFFF';
  const shapes:StampShape[]=[];
  if(options.style==='dark')shapes.push({...bounds,color:'#171717',opacity:1});
  const x=bounds.x+padding,y=bounds.y+padding;
  if(options.style==='retro'||options.style==='white'){
    // Subtle offset shadow improves legibility on a bright photo without changing the font scale.
    for(let i=0;i<text.length;i++)for(let row=0;row<7;row++)for(let col=0;col<5;col++)if(GLYPHS[text[i]][row][col]==='1')shapes.push({x:x+i*6*cell+col*cell+1,y:y+row*cell+1,width:cell,height:cell,color:'#171717',opacity:0.65});
  }
  for(let i=0;i<text.length;i++)for(let row=0;row<7;row++)for(let col=0;col<5;col++)if(GLYPHS[text[i]][row][col]==='1')shapes.push({x:x+i*6*cell+col*cell,y:y+row*cell,width:cell,height:cell,color,opacity:alpha});
  return {shapes,text,corner:chosen,bounds};
}
function rgb(color:string){return [parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16)];}
export function paintAnnotations(pixels:Uint8Array|Uint8ClampedArray,strokes:InkStroke[],stamp:StampLayout|null){
  if(pixels.length!==PRINT_W*PRINT_H*4)throw Error('Annotations require the 600 x 800 output canvas.');
  const blend=(x:number,y:number,c:number[],a:number)=>{
    const i=(y*PRINT_W+x)*4,old=pixels[i+3]/255,oa=a+old*(1-a);
    if(!oa)return;
    for(let k=0;k<3;k++)pixels[i+k]=Math.round((c[k]*a+pixels[i+k]*old*(1-a))/oa);
    pixels[i+3]=Math.round(oa*255);
  };
  for(const stroke of strokes)for(const line of inkSegments(stroke)){
    const c=rgb(line.color),r=line.width/2,dx=line.x2-line.x1,dy=line.y2-line.y1,len=dx*dx+dy*dy;
    for(let y=Math.max(0,Math.floor(Math.min(line.y1,line.y2)-r-1));y<Math.min(PRINT_H,Math.ceil(Math.max(line.y1,line.y2)+r+1));y++){
      // Limit the scan to pixels near the segment at this row, including its antialias fringe.
      const t0=dy?clamp((y+0.5-r-1-line.y1)/dy,0,1):0,t1=dy?clamp((y+0.5+r+1-line.y1)/dy,0,1):1;
      const xa=line.x1+dx*t0,xb=line.x1+dx*t1;
      for(let x=Math.max(0,Math.floor(Math.min(xa,xb)-r-1));x<Math.min(PRINT_W,Math.ceil(Math.max(xa,xb)+r+1));x++){
        const t=len?clamp(((x+0.5-line.x1)*dx+(y+0.5-line.y1)*dy)/len,0,1):0;
        const a=clamp(r+0.5-Math.hypot(x+0.5-line.x1-t*dx,y+0.5-line.y1-t*dy),0,1);
        if(a)blend(x,y,c,a*line.opacity);
      }
    }
  }
  for(const shape of stamp?.shapes||[]){
    const c=rgb(shape.color);
    for(let y=Math.max(0,shape.y);y<Math.min(PRINT_H,shape.y+shape.height);y++)
      for(let x=Math.max(0,shape.x);x<Math.min(PRINT_W,shape.x+shape.width);x++)blend(x,y,c,shape.opacity);
  }
}

/** Whole-stroke eraser in canonical print coordinates. */
export function eraseInkAt(strokes:InkStroke[],point:InkPoint,radius=18):InkStroke[]{return strokes.filter(stroke=>!inkSegments(stroke).some(line=>{const dx=line.x2-line.x1,dy=line.y2-line.y1,len=dx*dx+dy*dy;const t=len?Math.max(0,Math.min(1,((point.x-line.x1)*dx+(point.y-line.y1)*dy)/len)):0;return Math.hypot(point.x-line.x1-t*dx,point.y-line.y1-t*dy)<=radius+line.width/2;}));}
