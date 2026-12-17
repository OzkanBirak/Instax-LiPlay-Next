import React from 'react';
import {View,StyleSheet} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Pressable,Text} from './ui';
import {useAppTheme} from './AppTheme';
import {COLOR_CHOICES,tonalPalette,type ThemeMode,type Appearance,type ColorStyle} from './themeModel';
export default function ThemeSettings(){
  const {palette:p,preferences,update,ready,season,dynamicAvailable}=useAppTheme();
  const modes:{id:ThemeMode;title:string;subtitle:string;icon:React.ComponentProps<typeof Ionicons>['name']}[]=[
    {id:'seasonal',title:'Auto Dynamic',subtitle:'Changes with the local calendar · '+season,icon:'leaf-outline'},
    {id:'material',title:'Material You 3: Expressive',subtitle:dynamicAvailable?'Uses your Android wallpaper and system color palette':'Uses a tonal fallback on this device',icon:'color-palette-outline'},
    {id:'custom',title:'Custom color',subtitle:'Choose your own hue and intensity',icon:'brush-outline'}
  ];
  const option=(label:string,selected:boolean,onPress:()=>void)=><Pressable key={label} accessibilityRole="radio" accessibilityState={{checked:selected}} aria-checked={selected} disabled={!ready} onPress={onPress} style={[s.chip,{backgroundColor:selected?p.container:p.surfaceHigh,borderColor:selected?p.primary:p.outline}]}><Text style={{fontWeight:'700',color:selected?p.onContainer:p.text}}>{label}</Text></Pressable>;
  return <View testID="theme-settings" style={[s.card,{backgroundColor:p.surface}]}>
    <Text accessibilityRole="header" style={s.title}>Appearance</Text>
    <Text style={{color:p.muted}}>Make LiPlay Next yours. Every screen shares these settings.</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel="Theme mode" style={{gap:8}}>{modes.map(m=>{const selected=preferences.mode===m.id;return <Pressable key={m.id} accessibilityRole="radio" accessibilityState={{checked:selected}} aria-checked={selected} disabled={!ready} onPress={()=>update({mode:m.id})} style={[s.row,{backgroundColor:selected?p.container:p.surfaceHigh,borderColor:selected?p.primary:'transparent'}]}><Ionicons name={m.icon} size={25} color={selected?p.onContainer:p.primary}/><View style={{flex:1,minWidth:0}}><Text style={{fontSize:16,fontWeight:'700',color:selected?p.onContainer:p.text}}>{m.title}</Text><Text style={{fontSize:12,marginTop:4,color:selected?p.onContainer:p.muted}}>{m.subtitle}</Text></View><Ionicons name={selected?'checkmark-circle':'ellipse-outline'} size={23} color={selected?p.onContainer:p.muted}/></Pressable>;})}</View>
    <Text style={s.heading}>Light or dark</Text><View accessibilityRole="radiogroup" accessibilityLabel="Appearance mode" style={s.wrap}>{(['system','light','dark'] as Appearance[]).map(v=>option(v[0].toUpperCase()+v.slice(1),preferences.appearance===v,()=>update({appearance:v})))}</View>
    {preferences.mode==='custom'&&<>
      <Text style={s.heading}>Color palette</Text><View accessibilityRole="radiogroup" accessibilityLabel="Color intensity" style={s.wrap}>{(['vivid','pastel'] as ColorStyle[]).map(v=>option(v[0].toUpperCase()+v.slice(1),preferences.style===v,()=>update({style:v})))}</View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Accent color" style={s.wrap}>{COLOR_CHOICES.map(c=>{const chosen=preferences.color===c.id;const sw=tonalPalette(c.seed,p.dark,preferences.style);return <Pressable accessibilityRole="radio" accessibilityLabel={c.label} accessibilityState={{checked:chosen}} aria-checked={chosen} key={c.id} onPress={()=>update({color:c.id})} style={[s.swatch,{backgroundColor:sw.container,borderColor:chosen?p.primary:p.outline}]}><View style={{width:24,height:24,borderRadius:12,backgroundColor:sw.primary,alignItems:'center',justifyContent:'center'}}>{chosen&&<Ionicons name="checkmark" size={18} color={sw.onPrimary}/>}</View><Text style={{color:sw.onContainer,fontWeight:'600',fontSize:13}}>{c.label}</Text></Pressable>;})}</View>
    </>}
    <View style={[s.preview,{backgroundColor:p.container}]}><Text style={{position:'relative',color:p.onContainer,fontSize:20,fontWeight:'800'}}>Life in color.</Text><View style={{alignSelf:'flex-start',paddingHorizontal:16,paddingVertical:9,borderRadius:24,backgroundColor:p.primary}}><Text style={{fontWeight:'700',color:p.onPrimary}}>Your palette</Text></View></View>
  </View>;
}
const s=StyleSheet.create({card:{padding:17,borderRadius:28,gap:12,marginVertical:12},title:{fontSize:24,fontWeight:'800'},heading:{fontSize:15,fontWeight:'700',marginTop:8},row:{padding:14,borderRadius:20,minHeight:64,flexDirection:'row',alignItems:'center',gap:12,borderWidth:1},wrap:{flexDirection:'row',flexWrap:'wrap',gap:8},chip:{minHeight:48,borderWidth:1,borderRadius:24,paddingHorizontal:17,justifyContent:'center'},swatch:{minHeight:48,borderRadius:24,borderWidth:2,paddingHorizontal:10,gap:7,alignItems:'center',flexDirection:'row'},preview:{borderRadius:24,padding:14,gap:10}});
