import {AccessibilityInfo,Platform,PlatformColor,useColorScheme,type ColorValue} from 'react-native';
import {useEffect,useState} from 'react';
export type GalleryPalette = {background:ColorValue;surface:ColorValue;surfaceHigh:ColorValue;onSurface:ColorValue;muted:ColorValue;primary:ColorValue;onPrimary:ColorValue;container:ColorValue;onContainer:ColorValue;outline:ColorValue;dark:boolean};
export function useGalleryPalette():GalleryPalette {
  const dark=useColorScheme()==='dark';
  const dynamic=Platform.OS==='android'&&Number(Platform.Version)>=31;
  const tone=(name:string,fallback:string):ColorValue=>dynamic?PlatformColor('@android:color/system_'+name):fallback;
  return {dark,background:tone(dark?'neutral1_900':'neutral1_50',dark?'#171916':'#F4F5EE'),
    surface:tone(dark?'neutral1_800':'neutral1_10',dark?'#242721':'#FFFFFF'),
    surfaceHigh:tone(dark?'neutral2_700':'neutral2_100',dark?'#373B32':'#E7E9DE'),
    onSurface:tone(dark?'neutral1_50':'neutral1_900',dark?'#F0F2E9':'#20231B'),
    muted:tone(dark?'neutral2_200':'neutral2_700',dark?'#C4C8B9':'#5B6254'),
    primary:tone(dark?'accent1_200':'accent1_700',dark?'#E4F367':'#536300'),
    onPrimary:tone(dark?'accent1_900':'accent1_0',dark?'#222B00':'#FFFFFF'),
    container:tone(dark?'accent1_700':'accent1_100',dark?'#404D05':'#E3F267'),
    onContainer:tone(dark?'accent1_50':'accent1_900',dark?'#F2FFB1':'#242B00'),
    outline:tone(dark?'neutral2_600':'neutral2_300',dark?'#5E6557':'#C7CBBD')};
}
export function useReducedMotion(){
  const [reduced,setReduced]=useState(false);
  useEffect(()=>{let active=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(active)setReduced(v);}).catch(()=>{});
    const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{active=false;sub.remove();};},[]);
  return reduced;
}
