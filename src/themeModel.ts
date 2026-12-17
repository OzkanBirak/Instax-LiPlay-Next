/** UI preferences only; never change print/rendering colors or saved photographs. */
export type ThemeMode = 'seasonal'|'material'|'custom';
export type Appearance = 'system'|'light'|'dark';
export type ColorStyle = 'vivid'|'pastel';
export const COLOR_CHOICES = [
  {id:'lime',label:'Lime',seed:'#B1B800'}, {id:'orange',label:'Tangerine',seed:'#EB791E'},
  {id:'red',label:'Cherry',seed:'#C92D43'}, {id:'pink',label:'Rose',seed:'#C44D91'},
  {id:'violet',label:'Lavender',seed:'#7657CB'}, {id:'blue',label:'Ocean',seed:'#367ACF'},
  {id:'teal',label:'Mint',seed:'#168D83'}, {id:'green',label:'Forest',seed:'#52863B'},
] as const;
export type ColorChoice = typeof COLOR_CHOICES[number]['id'];
export type ThemePreferences={mode:ThemeMode;appearance:Appearance;color:ColorChoice;style:ColorStyle};
export const THEME_KEY='liplay-next-theme-v1';
export const DEFAULT_THEME:ThemePreferences={mode:'seasonal',appearance:'system',color:'lime',style:'vivid'};
export function readTheme(raw:string|null):ThemePreferences{
  try{
    const v=JSON.parse(raw||'null');
    if(!v||typeof v!=='object')return {...DEFAULT_THEME};
    return {
      mode:['seasonal','material','custom'].includes(v.mode)?v.mode:DEFAULT_THEME.mode,
      appearance:['system','light','dark'].includes(v.appearance)?v.appearance:DEFAULT_THEME.appearance,
      color:COLOR_CHOICES.some(c=>c.id===v.color)?v.color:DEFAULT_THEME.color,
      style:['vivid','pastel'].includes(v.style)?v.style:DEFAULT_THEME.style,
    };
  }catch{return {...DEFAULT_THEME};}
}
/** Local calendar, no location or network lookup. */
export function seasonalTheme(date:Date){
  const month=date.getMonth()+1;
  if(month===10)return {label:'Halloween',seed:'#E66A19'};
  if(month===12)return {label:'Holiday',seed:'#C72940'};
  if(month>=3&&month<=5)return {label:'Spring',seed:'#43843A'};
  if(month>=6&&month<=8)return {label:'Summer',seed:'#168C91'};
  if(month===9||month===11)return {label:'Autumn',seed:'#AE7230'};
  return {label:'Signature lime',seed:'#B1B800'};
}
function rgb(hex:string){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
export function mix(a:string,b:string,t:number){
  const x=rgb(a),y=rgb(b);
  return '#'+x.map((n,i)=>Math.round(n+(y[i]-n)*t).toString(16).padStart(2,'0')).join('');
}
export function luminance(hex:string){return rgb(hex).map(n=>n/255).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4).reduce((sum,n,i)=>sum+n*[0.2126,0.7152,0.0722][i],0);}
export function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function accessible(color:string,backgrounds:string[],toward:string){
  for(let i=0;i<=20;i++){const c=mix(color,toward,i/20);if(backgrounds.every(background=>contrast(c,background)>=4.8))return c;}
  return toward;
}
export function tonalPalette(seed:string,dark:boolean,style:ColorStyle='vivid'){
  const softened=style==='pastel'?mix(seed,'#A3A3A3',.42):seed;
  const background=mix(dark?'#141416':'#FFFFFF',softened,dark?.045:.035);
  const surface=mix(dark?'#202124':'#FFFFFF',softened,dark?.075:.075);
  const surfaceHigh=mix(dark?'#303137':'#F2F2F2',softened,.12);
  const text=dark?'#F7F5F8':'#19191D';
  const muted=dark?'#C8C5CD':'#55515B';
  const container=mix(dark?'#252328':'#FFFFFF',softened,style==='pastel'?.18:dark?.28:.28);
  const primary=accessible(softened,[background,surface,surfaceHigh,container],dark?'#FFFFFF':'#000000');
  const onPrimary=contrast(primary,'#FFFFFF')>=4.5?'#FFFFFF':'#141416';
  return {dark,background,surface,surfaceHigh,text,muted,primary,onPrimary,container,onContainer:text,outline:mix(dark?'#77737E':'#A19BA7',softened,.1),success:dark?'#A4DFB5':'#16643D',error:dark?'#FFB4AB':'#A02B31'};
}
