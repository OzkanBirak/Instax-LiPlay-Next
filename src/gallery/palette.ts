import {Platform,PlatformColor,useColorScheme,type ColorValue} from 'react-native';
export type GalleryPalette = {background:ColorValue;surface:ColorValue;surfaceHigh:ColorValue;text:ColorValue;muted:ColorValue;primary:ColorValue;onPrimary:ColorValue;container:ColorValue;onContainer:ColorValue;outline:ColorValue;dark:boolean};
export function useGalleryPalette():GalleryPalette {
  const dark=useColorScheme()==='dark';
  if(Platform.OS==='android'&&Number(Platform.Version)>=31){
    const tone=(group:string,n:number)=>PlatformColor('@android:color/system_'+group+'_'+n);
    return {dark,background:tone('neutral1',dark?900:10),surface:tone('neutral1',dark?800:50),surfaceHigh:tone('neutral2',dark?700:100),
      text:tone('neutral1',dark?50:900),muted:tone('neutral2',dark?200:700),primary:tone('accent1',dark?200:700),
      onPrimary:tone('accent1',dark?900:0),container:tone('accent1',dark?800:100),onContainer:tone('accent1',dark?100:900),
      outline:tone('neutral2',dark?500:300)};
  }
  // Brand-inspired tonal fallback (including web), with accessible foreground/background pairs.
  return dark?{dark,background:'#181A16',surface:'#22251F',surfaceHigh:'#34382E',text:'#E8EAE0',muted:'#BBC3B1',primary:'#D7E69D',onPrimary:'#293504',container:'#38461A',onContainer:'#E3F3AD',outline:'#676F5A'}:
    {dark,background:'#FAFBF3',surface:'#F0F2E9',surfaceHigh:'#E6E9DC',text:'#20231B',muted:'#51594A',primary:'#485A1A',onPrimary:'#FFFFFF',container:'#E0F0A6',onContainer:'#202B06',outline:'#C1C8B6'};
}
