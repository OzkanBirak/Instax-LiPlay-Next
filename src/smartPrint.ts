export type Mode = 'portrait' | 'rich';
export type Metrics = {mean:number; bright:number; clipped:number; dark:number; contrast:number; range:number; upperBright:number};
export function analyze(data:Uint8ClampedArray,width:number,height:number):Metrics {
 const hist=new Array<number>(256).fill(0);let sum=0,sq=0,bright=0,clipped=0,dark=0,upper=0,upperN=0,n=0;
 for(let i=0;i<data.length;i+=4){if(data[i+3]<128)continue;const y=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];hist[Math.round(y)]++;sum+=y;sq+=y*y;n++;if(y>220)bright++;if(y>249)clipped++;if(y<12)dark++;if(Math.floor(i/4/width)<height*.4){upperN++;if(y>220)upper++;}}
 const mean=sum/Math.max(n,1);let lo=0,hi=255,c=0;for(let i=0;i<256;i++){c+=hist[i];if(c>=n*.05){lo=i;break;}}c=0;for(let i=255;i>=0;i--){c+=hist[i];if(c>=n*.05){hi=i;break;}}
 return {mean,bright:bright/Math.max(n,1),clipped:clipped/Math.max(n,1),dark:dark/Math.max(n,1),contrast:Math.sqrt(Math.max(0,sq/Math.max(n,1)-mean*mean)),range:hi-lo,upperBright:upper/Math.max(upperN,1)};
}
export function recommend(m:Metrics):Mode|null {
 if(m.mean>180||m.bright>.30||m.clipped>.07||m.upperBright>.55)return 'portrait';
 if(m.mean>=75&&m.mean<=175&&m.contrast>=32&&m.contrast<=80&&m.range>=90&&m.dark<.12&&m.clipped<.04)return 'rich';
 return null;
}
const clamp=(v:number)=>Math.max(0,Math.min(255,v));
export function enhance(data:Uint8ClampedArray,m:Metrics,modes:Mode[]){
 for(const mode of modes){for(let i=0;i<data.length;i+=4){const r=data[i],g=data[i+1],b=data[i+2],y=.2126*r+.7152*g+.0722*b;const t=y/255;const skin=r>g&&g>b&&r-b>15&&r-g<75;let target=y,sat=1;
 if(mode==='portrait'){const strength=Math.min(.24,.08+Math.max(0,m.mean-145)/500+m.bright*.15);target=y-255*strength*t*t+8*(1-t)*t;sat=skin?1:1.025;}
 else{target=y+(y-128)*.09*4*t*(1-t)-7*t*t;sat=skin?1.035:1.14;}
 for(let k=0;k<3;k++)data[i+k]=clamp(target+(data[i+k]-y)*sat);
 }}
}
