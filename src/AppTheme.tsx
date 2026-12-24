import React,{createContext,useContext,useEffect,useMemo,useState,useRef} from 'react';
import {AccessibilityInfo,AppState,Platform,PlatformColor,useColorScheme} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useFonts,GoogleSansFlex_400Regular,GoogleSansFlex_500Medium,GoogleSansFlex_600SemiBold,GoogleSansFlex_700Bold,GoogleSansFlex_800ExtraBold,GoogleSansFlex_900Black} from '@expo-google-fonts/google-sans-flex';
import * as SystemUI from 'expo-system-ui';
import {COLOR_CHOICES,DEFAULT_THEME,THEME_KEY,readTheme,seasonalTheme,tonalPalette,type ThemePreferences} from './themeModel';
export type ThemePalette={ [K in keyof ReturnType<typeof tonalPalette>]:K extends 'dark'?boolean:string|ReturnType<typeof PlatformColor> };
type Context={palette:ThemePalette;preferences:ThemePreferences;update:(next:Partial<ThemePreferences>)=>void;ready:boolean;fontsReady:boolean;reducedMotion:boolean;season:string;dynamicAvailable:boolean};
const fallback=tonalPalette('#B1B800',false);
const ThemeContext=createContext<Context>({palette:fallback,preferences:DEFAULT_THEME,update:()=>{},ready:false,fontsReady:false,reducedMotion:true,season:'Signature lime',dynamicAvailable:false});
export const useAppTheme=()=>useContext(ThemeContext);
export function AppThemeProvider({children}:{children:React.ReactNode}){
  const scheme=useColorScheme();
  const [preferences,setPreferences]=useState(DEFAULT_THEME),[ready,setReady]=useState(false);
  const prefs=useRef(DEFAULT_THEME),writes=useRef(Promise.resolve());
  const [date,setDate]=useState(()=>new Date());
  const [revision,setRevision]=useState(0);
  const [reducedMotion,setReducedMotion]=useState(true);
  const [fontsReady]=useFonts({GoogleSansFlex_400Regular,GoogleSansFlex_500Medium,GoogleSansFlex_600SemiBold,GoogleSansFlex_700Bold,GoogleSansFlex_800ExtraBold,GoogleSansFlex_900Black});
  useEffect(()=>{let live=true;AsyncStorage.getItem(THEME_KEY).then(v=>{if(live){prefs.current=readTheme(v);setPreferences(prefs.current);}}).catch(()=>{}).finally(()=>{if(live)setReady(true);});return()=>{live=false;};},[]);
  const update=(next:Partial<ThemePreferences>)=>{
    if(!ready)return;
    const value=readTheme(JSON.stringify({...prefs.current,...next}));prefs.current=value;setPreferences(value);
    writes.current=writes.current.catch(()=>{}).then(()=>AsyncStorage.setItem(THEME_KEY,JSON.stringify(value))).catch(()=>{});
  };
  useEffect(()=>{
    let live=true;AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReducedMotion(v);}).catch(()=>{});
    const a=AccessibilityInfo.addEventListener('reduceMotionChanged',setReducedMotion);
    const tick=()=>setDate(new Date());
    const b=AppState.addEventListener('change',state=>{if(state==='active'){tick();setRevision(v=>v+1);}});
    const timer=setInterval(tick,60000);
    return()=>{live=false;a.remove();b.remove();clearInterval(timer);};
  },[]);
  const dark=preferences.appearance==='system'?scheme==='dark':preferences.appearance==='dark';
  const season=seasonalTheme(date);
  const dynamicAvailable=Platform.OS==='android'&&Number(Platform.Version)>=31;
  const seed=preferences.mode==='seasonal'?season.seed:preferences.mode==='custom'?COLOR_CHOICES.find(c=>c.id===preferences.color)!.seed:'#70845B';
  const palette=useMemo<ThemePalette>(()=>{
    const base=tonalPalette(seed,dark,preferences.mode==='custom'?preferences.style:'vivid');
    if(preferences.mode!=='material'||!dynamicAvailable)return base;
    const tone=(group:string,n:number)=>PlatformColor('@android:color/system_'+group+'_'+n);
    return {...base,background:tone('neutral1',dark?900:10),surface:tone('neutral1',dark?800:50),surfaceHigh:tone('neutral2',dark?700:100),
      text:tone('neutral1',dark?50:900),muted:tone('neutral2',dark?200:700),primary:tone('accent1',dark?200:700),
      onPrimary:tone('accent1',dark?900:0),container:tone('accent1',dark?800:100),onContainer:tone('accent1',dark?100:900),outline:tone('neutral2',dark?500:300)};
  },[seed,dark,preferences.mode,preferences.style,dynamicAvailable,revision]);
  useEffect(()=>{if(typeof palette.background==='string'&&Platform.OS!=='web')void SystemUI.setBackgroundColorAsync(palette.background).catch(()=>{});},[palette.background]);
  return <ThemeContext.Provider value={{palette,preferences,update,ready,fontsReady,reducedMotion,season:season.label,dynamicAvailable}}>{children}</ThemeContext.Provider>;
}
