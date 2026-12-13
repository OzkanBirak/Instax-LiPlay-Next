/**
 * Independent, clean-room print looks. These coefficients are NOT decoded
 * Snapseed settings. See docs/SNAPSEED_RESEARCH.md for provenance.
 * Input/output: sRGB RGBA, alpha preserved; 600x800 is the composition canvas,
 * not a confirmed LiPlay Bluetooth wire format.
 */
export type LookId =
  | 'portrait' | 'rich' | 'adaptiveRich' | 'smooth' | 'pop' | 'fadedGlow'
  | 'morning' | 'bright' | 'fineArt' | 'push'
  | 'structure' | 'silhouette';
export type LookApplication = { id: LookId; strength: number };
export type LookInfo = { id: LookId; label: string; description: string; category: 'smart' | 'other'; experimental: true };
export const LOOKS: LookInfo[] = [
  {id:'portrait',label:'Portrait',description:'Balanced highlights and smooth skin tones.',category:'smart',experimental:true},
  {id:'rich',label:'Output with Taken Vibrancy',description:'The original Accentuate-inspired look: natural vibrance and local contrast.',category:'smart',experimental:true},
  {id:'adaptiveRich',label:'Instax Rich Mode',description:'Scene-adaptive brightness, contrast, vibrance and vividness, with highlight and skin-tone protection.',category:'smart',experimental:true},
  {id:'smooth',label:'Smooth',description:'Soft micro-contrast and gentle tonal transitions.',category:'other',experimental:true},
  {id:'pop',label:'Pop',description:'Saturated colors and enhanced details.',category:'other',experimental:true},
  {id:'fadedGlow',label:'Faded Glow',description:'Lifted blacks and a faded, luminous look.',category:'other',experimental:true},
  {id:'morning',label:'Morning',description:'Subtly warm, soft morning tones.',category:'other',experimental:true},
  {id:'bright',label:'Bright',description:'Brighter midtones with protected highlights.',category:'other',experimental:true},
  {id:'fineArt',label:'Fine Art',description:'Black and white with a gentle tone curve.',category:'other',experimental:true},
  {id:'push',label:'Push',description:'High-contrast black and white.',category:'other',experimental:true},
  {id:'structure',label:'Structure',description:'Black and white with enhanced local detail.',category:'other',experimental:true},
  {id:'silhouette',label:'Silhouette',description:'Bold black and white with dark midtones.',category:'other',experimental:true},
];
export const MAIN_LOOKS=LOOKS.filter(l=>l.category==='smart');
export const OTHER_LOOKS=LOOKS.filter(l=>l.category==='other');
export type Analysis = {
 mean:number; bright:number; clipped:number; dark:number; contrast:number;
 range:number; upperBright:number; p95:number; saturation:number; skinLike:number;
};
const clamp=(n:number,min=0,max=1)=>Math.min(max,Math.max(min,n));
const lum=(r:number,g:number,b:number)=>.2126*r+.7152*g+.0722*b;
const srgbToLinear=(n:number)=>n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4);
const linearToSrgb=(n:number)=>n<=.0031308?12.92*n:1.055*Math.pow(n,1/2.4)-.055;
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const isSkin=(r:number,g:number,b:number)=>r>g&&g>b&&(r-b)>.06&&(r-g)<.30&&r>.24;
export function analyzePixels(pixels:Uint8ClampedArray,width:number,height:number):Analysis {
 if(width<=0||height<=0||pixels.length<width*height*4)throw new Error('Invalid RGBA image');
 const histogram=new Uint32Array(256);
 let sum=0,sumsq=0,bright=0,clipped=0,dark=0,upper=0,upperCount=0,sat=0,skin=0,n=0;
 for(let p=0;p<width*height;p++){
  const i=p*4;if(pixels[i+3]<128)continue;
  const r=pixels[i]/255,g=pixels[i+1]/255,b=pixels[i+2]/255;
  const y=lum(r,g,b);const high=Math.max(r,g,b),low=Math.min(r,g,b);
  sum+=y;sumsq+=y*y;histogram[Math.min(255,Math.floor(y*255+.5))]++;n++;
  if(y>.86)bright++;if(y>.977)clipped++;if(y<.047)dark++;
  if(Math.floor(p/width)<height*.4){upperCount++;if(y>.86)upper++;}
  sat+=(high===0?0:(high-low)/high);if(isSkin(r,g,b))skin++;
 }
 if(!n)return {mean:0,bright:0,clipped:0,dark:0,contrast:0,range:0,upperBright:0,p95:0,saturation:0,skinLike:0};
 const percentile=(fraction:number)=>{let accumulated=0;for(let v=0;v<256;v++){accumulated+=histogram[v];if(accumulated>=n*fraction)return v/255;}return 1;};
 const mean=sum/n;
 return {mean:mean*255,bright:bright/n,clipped:clipped/n,dark:dark/n,contrast:Math.sqrt(Math.max(0,sumsq/n-mean*mean))*255,
 range:(percentile(.95)-percentile(.05))*255,upperBright:upper/Math.max(upperCount,1),p95:percentile(.95),
 saturation:sat/n,skinLike:skin/n};
}
export type MainLookId='portrait'|'rich'|'adaptiveRich';
export function recommendLook(m:Analysis): MainLookId|null {
 if(m.mean>180||m.bright>.30||m.clipped>.07||m.upperBright>.55)return 'portrait';
 // Underexposed or washed-out scenes benefit from adaptive adjustments, not a fixed recipe.
 if(m.mean>=30&&m.mean<=180&&m.clipped<.04&&m.dark<.40&&m.range>=20&&
   (m.mean<85||m.contrast<32||m.range<90||(m.saturation>.025&&m.saturation<.23)))return 'adaptiveRich';
 if(m.mean>=75&&m.mean<=175&&m.contrast>=32&&m.contrast<=80&&m.range>=90&&m.dark<.12&&m.clipped<.04)return 'rich';
 return null;
}
type Recipe={exposure?:number;contrast?:number;highlights?:number;shadows?:number;vibrance?:number;saturation?:number;warmth?:number;blackLift?:number;localContrast?:number;mono?:boolean;grayMix?:[number,number,number];};
// Keep the legacy 'rich' ID and recipe intact; adaptiveRich is an independent filter.
const RECIPES:Record<Exclude<LookId,'adaptiveRich'>,Recipe>={
 portrait:{exposure:-.05,contrast:-.035,highlights:-.35,shadows:.045,saturation:.015,localContrast:-.14},
 rich:{contrast:.105,highlights:-.12,shadows:.045,vibrance:.18,saturation:.035,localContrast:.15},
 smooth:{contrast:-.075,highlights:-.07,shadows:.07,saturation:-.025,localContrast:-.23},
 pop:{contrast:.18,highlights:-.11,vibrance:.24,saturation:.07,localContrast:.36},
 fadedGlow:{exposure:.04,contrast:-.20,blackLift:.075,highlights:.06,saturation:-.10,localContrast:-.12},
 morning:{exposure:.035,contrast:-.045,highlights:-.06,shadows:.06,warmth:.075,saturation:-.025},
 bright:{exposure:.14,contrast:-.025,highlights:-.19,shadows:.075,saturation:.01},
 fineArt:{mono:true,grayMix:[.23,.68,.09],contrast:-.06,blackLift:.025,highlights:-.075},
 push:{mono:true,grayMix:[.26,.66,.08],contrast:.32,shadows:-.095,highlights:.06},
 structure:{mono:true,grayMix:[.23,.68,.09],contrast:.13,localContrast:.63,highlights:-.08},
 silhouette:{mono:true,grayMix:[.21,.72,.07],contrast:.40,shadows:-.25,highlights:-.12},
};
/** Scene-specific adjustments, calculated once per incoming image, not a fixed LUT.
 * Units are normalized sRGB luminance offsets or chroma multipliers.
 * No camera/film calibration or proprietary Fujifilm recipe is implied.
 */
export type AdaptiveRichSettings={
 brightness:number; contrast:number; vibrance:number; vividness:number;
 shadowLift:number; highlightProtection:number;
};
export function adaptiveRichSettings(m:Analysis):AdaptiveRichSettings{
 const mean=clamp(m.mean/255),contrast=clamp(m.contrast/255),range=clamp(m.range/255);
 const headroom=1-smooth(.78,.98,m.p95);
 const highlightRisk=clamp(m.bright*1.6+m.clipped*4);
 const highlightProtection=clamp(.05+.21*(1-headroom)+.15*highlightRisk,.05,.32);
 // Dark scenes get more lift; already bright scenes get little or no lift.
 const brightness=clamp((.55-mean)*.34,-.035,.14)*(mean<.55?.45+.55*headroom:1);
 const shadowLift=clamp((.48-mean)*.19+clamp(m.dark)*.09,0,.085);
 // Avoid crushing shadows or exaggerating an already high-contrast scene.
 const tonalRoom=clamp(1-m.dark*1.65-m.clipped*3,.15,1);
 const contrastBoost=clamp(.025+(.24-contrast)*.85+(.68-range)*.15,0,.22)*tonalRoom;
 const chromaRoom=1-smooth(.36,.82,m.saturation);
 const skinProtection=1-.48*clamp(m.skinLike);
 const vibrance=clamp(.30*chromaRoom*skinProtection,.02,.30);
 const vividness=clamp(.085*chromaRoom*skinProtection,.004,.085);
 return {brightness,contrast:contrastBoost,vibrance,vividness,shadowLift,highlightProtection};
}
/** Separable average blur for modest local tone adjustments (not Snapseed Structure). */
function blurLuminance(source:Uint8ClampedArray,w:number,h:number,radius:number):Float32Array {
 const a=new Float32Array(w*h),tmp=new Float32Array(w*h),out=new Float32Array(w*h);
 for(let p=0;p<w*h;p++){const i=p*4;a[p]=lum(source[i]/255,source[i+1]/255,source[i+2]/255);}
 for(let y=0;y<h;y++){let sum=0;for(let k=-radius;k<=radius;k++)sum+=a[y*w+Math.min(w-1,Math.max(0,k))];
   for(let x=0;x<w;x++){tmp[y*w+x]=sum/(2*radius+1);sum+=a[y*w+Math.min(w-1,x+radius+1)]-a[y*w+Math.max(0,x-radius)];}}
 for(let x=0;x<w;x++){let sum=0;for(let k=-radius;k<=radius;k++)sum+=tmp[Math.min(h-1,Math.max(0,k))*w+x];
   for(let y=0;y<h;y++){out[y*w+x]=sum/(2*radius+1);sum+=tmp[Math.min(h-1,y+radius+1)*w+x]-tmp[Math.max(0,y-radius)*w+x];}}
 return out;
}
/** Smooth tone shaping plus bounded, gamut-aware color enhancement. */
function renderAdaptiveRich(src:Uint8ClampedArray,w:number,h:number):Uint8ClampedArray{
 const a=adaptiveRichSettings(analyzePixels(src,w,h));
 const result=new Uint8ClampedArray(src);
 for(let i=0;i<src.length;i+=4){
  if(src[i+3]===0)continue;
  const r=src[i]/255,g=src[i+1]/255,b=src[i+2]/255,y=lum(r,g,b);
  const skin=isSkin(r,g,b),chroma=Math.max(r,g,b)-Math.min(r,g,b);
  const taper=4*y*(1-y);
  const shadows=(1-smooth(0,.52,y))*smooth(0,.10,y);
  // Preserve black and white endpoints and taper contrast at both ends.
  const lightGain=a.brightness*taper*(1-a.highlightProtection*smooth(.55,1,y));
  const contrastGain=a.contrast*(y-.5)*taper;
  const highlightCompression=a.highlightProtection*.18*smooth(.64,1,y)*(1-y);
  const target=clamp(y+lightGain+contrastGain+a.shadowLift*shadows-highlightCompression);
  const protection=skin?.32:1;
  const colorGain=1+protection*(a.vibrance*(1-smooth(.10,.75,chroma))+a.vividness);
  // Reduce chroma only as needed to keep all three channels in gamut.
  // This preserves hue and avoids independent hard clipping of RGB channels.
  const delta=[r-y,g-y,b-y];let gain=colorGain;
  for(const d of delta){if(d>0)gain=Math.min(gain,(1-target)/d);else if(d<0)gain=Math.min(gain,target/(-d));}
  result[i]=Math.round(clamp(target+delta[0]*gain)*255);
  result[i+1]=Math.round(clamp(target+delta[1]*gain)*255);
  result[i+2]=Math.round(clamp(target+delta[2]*gain)*255);
 }
 return result;
}
function oneLook(src:Uint8ClampedArray,w:number,h:number,id:LookId):Uint8ClampedArray {
 if(id==='adaptiveRich')return renderAdaptiveRich(src,w,h);
 const recipe=RECIPES[id], result=new Uint8ClampedArray(src.length);
 const blurred=recipe.localContrast?blurLuminance(src,w,h,5):null;
 const adapt=id==='portrait'?Math.min(1.55,Math.max(.55,1+(analyzePixels(src,w,h).bright-.24)*1.5)):1;
 for(let p=0;p<w*h;p++){
  const i=p*4;const r=src[i]/255,g=src[i+1]/255,b=src[i+2]/255,y=lum(r,g,b),skin=isSkin(r,g,b);
  let t=y*Math.pow(2,recipe.exposure||0);
  t=.5+(t-.5)*(1+(recipe.contrast||0));
  t-= (recipe.highlights? -recipe.highlights:0)*.21*smooth(.48,1,y)*adapt;
  t+=(recipe.shadows||0)*.21*(1-smooth(0,.52,y));
  t+=(recipe.blackLift||0)*(1-y)*.9;
  if(blurred)t+=clamp(y-blurred[p],-.2,.2)*(recipe.localContrast||0)*(skin?.3:1);
  t=clamp(t);
  const [wr,wg,wb]=recipe.grayMix||[.2126,.7152,.0722];
  const gray=clamp(r*wr+g*wg+b*wb);
  const targetLum=recipe.mono?gray+(t-y):t;
  const max=Math.max(r,g,b),min=Math.min(r,g,b);
  const vibrance=(recipe.vibrance||0)*(1-(max-min))*(skin?.30:1);
  const saturation=1+(recipe.saturation||0)+vibrance;
  const warmth=(recipe.warmth||0)*(skin?.5:1);
  const localChroma=recipe.mono?0:saturation;
  result[i]=Math.round(clamp(targetLum+(r-y)*localChroma+warmth*.55)*255);
  result[i+1]=Math.round(clamp(targetLum+(g-y)*localChroma+warmth*.05)*255);
  result[i+2]=Math.round(clamp(targetLum+(b-y)*localChroma-warmth*.5)*255);
  result[i+3]=src[i+3];
 }
 return result;
}
/** Non-destructive sequential edits, blended in linear light at each strength. */
export function renderLooks(source:Uint8ClampedArray,w:number,h:number,looks:readonly LookApplication[]):Uint8ClampedArray {
 if(w<=0||h<=0||source.length!==w*h*4)throw new Error('RGBA dimensions mismatch');
 let current:Uint8ClampedArray=new Uint8ClampedArray(source);
 for(const look of looks){
  if(look.id!=='adaptiveRich'&&!Object.prototype.hasOwnProperty.call(RECIPES,look.id))throw new Error('Unsupported look: '+look.id);
  const strength=clamp(Number.isFinite(look.strength)?look.strength:0);
  if(strength===0)continue;
  const full=oneLook(current,w,h,look.id);
  if(strength===1){current=full;continue;}
  const blended=new Uint8ClampedArray(current.length);
  for(let i=0;i<current.length;i+=4){
   for(let c=0;c<3;c++){
    const linear=srgbToLinear(current[i+c]/255)*(1-strength)+srgbToLinear(full[i+c]/255)*strength;
    blended[i+c]=Math.round(clamp(linearToSrgb(linear))*255);
   }
   blended[i+3]=current[i+3];
  }
  current=blended;
 }
 return current;
}
