import {useAppTheme,type ThemePalette} from './AppTheme';
import React from 'react';
import {View,StyleSheet,Switch} from 'react-native';
import {Text,Pressable,TextInput} from './ui';
import Slider from './AnnotationSlider';
import {INK_PEN_ONLY_SUPPORTED} from './InkSurface';
import type {AutomaticStamp,StampSource} from './photoTiming';
import {INK_COLORS,type StampOptions,type StampStyle,type StampCorner,type StampFormat,type StampMode,type StampLayout} from './printAnnotations';
type Props={erasing:boolean;setErasing:(v:boolean)=>void;drawing:boolean;setDrawing:(v:boolean)=>void;penOnly:boolean;setPenOnly:(v:boolean)=>void;color:string;setColor:(v:string)=>void;width:number;setWidth:(v:number)=>void;undo:()=>void;clear:()=>void;count:number;stamp:StampOptions;setStamp:(v:StampOptions)=>void;time:string;setTime:(v:string)=>void;automatic:AutomaticStamp;metadataPending:boolean;source:StampSource;chooseSource:(v:StampSource)=>void;layout:StampLayout|null};
function Choice({label,active,onPress,disabled=false}:{label:string;active:boolean;onPress:()=>void;disabled?:boolean}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);return <Pressable accessibilityRole="button" accessibilityState={{selected:active,disabled}} disabled={disabled} onPress={onPress} style={[s.chip,active&&s.selected,disabled&&{opacity:0.45}]}><Text style={[s.label,active&&{color:p.text}]}>{label}</Text></Pressable>;}
export default function AnnotationControls(p:Props){
 const palette=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(palette),[palette]);
 const change=(patch:Partial<StampOptions>)=>p.setStamp({...p.stamp,...patch});
 return <View style={s.panel}>
  <Text style={s.title}>Handwriting & Date Stamp</Text>
  <View style={s.row}><Text style={s.heading}>Draw directly on the print</Text><Switch accessibilityLabel="Handwriting mode" value={p.drawing} onValueChange={p.setDrawing} trackColor={{true:palette.primary,false:'#606060'}} thumbColor={palette.text}/></View>
  <Text style={s.note}>{p.drawing?'Draw on the preview with a pen, mouse or touch. Supported pens vary stroke width with pressure and tilt. Turn handwriting off to navigate normally.':'Enable handwriting, then draw on the print preview. Ink is part of the exported print.'}</Text>
  {INK_PEN_ONLY_SUPPORTED&&<View style={s.row}><Text style={s.label}>Pen only (ignore finger input)</Text><Switch accessibilityLabel="Pen only" value={p.penOnly} onValueChange={p.setPenOnly} trackColor={{true:palette.primary,false:'#606060'}} thumbColor={palette.text}/></View>}
  <View style={s.wrap}><Choice label="Pen" active={!p.erasing} onPress={()=>p.setErasing(false)}/><Choice label="Stroke eraser" active={p.erasing} onPress={()=>p.setErasing(true)}/></View>
  <View style={s.wrap}>{INK_COLORS.map(color=><Pressable key={color} accessibilityRole="button" accessibilityLabel={'Ink '+color} accessibilityState={{selected:color===p.color}} onPress={()=>p.setColor(color)} style={{width:48,height:48,borderRadius:24,backgroundColor:color,borderWidth:color===p.color?3:1,borderColor:color===p.color?palette.primary:palette.outline}}/>)}</View>
  <Text style={s.label}>Pen width: {p.width} px</Text>
  <Slider accessibilityLabel="Pen width" minimumValue={2} maximumValue={24} step={1} value={p.width} onValueChange={p.setWidth} minimumTrackTintColor={palette.primary as string} maximumTrackTintColor={palette.outline as string} thumbTintColor={palette.primary as string} style={{height:44,width:'100%'}}/>
  <View style={s.wrap}><Choice label="Undo stroke" active={false} disabled={!p.count} onPress={p.undo}/><Choice label="Clear handwriting" active={false} disabled={!p.count} onPress={p.clear}/></View>
  <View style={s.divider}/>
  <View style={s.row}><Text style={s.heading}>Date & time stamp</Text><Switch accessibilityLabel="Date and time stamp" value={p.stamp.enabled} onValueChange={enabled=>change({enabled})} trackColor={{true:palette.primary,false:'#606060'}} thumbColor={palette.text}/></View>
  {p.stamp.enabled&&<>
   <Text style={s.note}>Automatic uses the original capture metadata, confirmed archive time or device shutter time as appropriate. File dates and import-time fallbacks are labeled. You can override any timestamp.</Text>
   <View style={s.wrap}><Choice label="Automatic" active={p.source==='auto'} onPress={()=>p.chooseSource('auto')}/><Choice label="Current time" active={p.source==='now'} onPress={()=>p.chooseSource('now')}/><Choice label="Manual" active={p.source==='manual'} onPress={()=>p.chooseSource('manual')}/></View>
   <Text style={s.note}>Source: {p.source==='auto'?(p.metadataPending?'Checking original photo metadata...':p.automatic.label):p.source==='now'?'Current device time (set on selection)':'Manually entered date and time'}{p.source==='auto'&&p.automatic.offset?' · UTC'+p.automatic.offset:''}</Text>
   <TextInput accessibilityLabel="Stamp date and time" placeholder="YYYY-MM-DD HH:mm:ss" placeholderTextColor={palette.muted} value={p.time.replace('T',' ')} onChangeText={p.setTime} autoCorrect={false} autoCapitalize="none" style={s.input}/>
   {!p.time&&<Text style={s.note}>No capture timestamp detected. Set the date and time yourself.</Text>}
   <Text style={s.heading}>Style</Text>
   <View style={s.wrap}>{([['retro','Retro amber'],['white','Classic white'],['dark','Dark label'],['transparent','Transparent']] as [StampStyle,string][]).map(([style,label])=><Choice key={style} label={label} active={p.stamp.style===style} onPress={()=>change({style})}/>)}</View>
   {p.stamp.style==='transparent'&&<><Text style={s.label}>Opacity: {p.stamp.opacity}% ({100-p.stamp.opacity}% transparent)</Text><Slider accessibilityLabel="Date stamp opacity" minimumValue={0} maximumValue={100} step={1} value={p.stamp.opacity} onValueChange={opacity=>change({opacity})} minimumTrackTintColor={palette.primary as string} maximumTrackTintColor={palette.outline as string} thumbTintColor={palette.primary as string} style={{height:44,width:'100%'}}/></>}
   <Text style={s.heading}>Format</Text>
   <View style={s.wrap}>{(['date','date-time','time'] as StampMode[]).map(mode=><Choice key={mode} label={mode==='date-time'?'Date + time':mode==='date'?'Date only':'Time only'} active={p.stamp.mode===mode} onPress={()=>change({mode})}/>)}</View>
   {p.stamp.mode!=='time'&&<View style={s.wrap}>{(['YYYY-MM-DD','DD/MM/YYYY','MM/DD/YYYY','YYYY.MM.DD'] as StampFormat[]).map(format=><Choice key={format} label={format} active={p.stamp.format===format} onPress={()=>change({format})}/>)}</View>}
   <Text style={s.heading}>Corner</Text>
   <View style={s.wrap}>{(['top-left','top-right','bottom-left','bottom-right'] as StampCorner[]).map(corner=><Choice key={corner} label={corner.replace('-',' ')} active={p.stamp.corner===corner} onPress={()=>change({corner})}/>)}</View>
   <Text style={s.label}>Print size: {p.stamp.size} px</Text>
   <Slider accessibilityLabel="Date stamp size" minimumValue={14} maximumValue={28} step={7} value={p.stamp.size} onValueChange={size=>change({size})} minimumTrackTintColor={palette.primary as string} maximumTrackTintColor={palette.outline as string} thumbTintColor={palette.primary as string} style={{height:44,width:'100%'}}/>
   {p.layout?<Text style={s.note}>{p.layout.text}{p.layout.corner!==p.stamp.corner?' · Moved to '+p.layout.corner.replace('-',' ')+' to protect the sound QR.':''}</Text>:<Text style={s.note}>Enter a valid date and time before exporting.</Text>}
  </>}
 </View>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({panel:{backgroundColor:p.surfaceHigh,borderRadius:22,padding:14,gap:10},title:{fontSize:18,fontWeight:'800',color:p.text},heading:{fontSize:14,fontWeight:'700',color:p.text,flexShrink:1},label:{fontSize:13,fontWeight:'600',color:p.text,flexShrink:1},note:{fontSize:12,lineHeight:18,color:p.muted},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},wrap:{flexDirection:'row',flexWrap:'wrap',gap:7,alignItems:'center'},chip:{minHeight:48,justifyContent:'center',paddingHorizontal:12,paddingVertical:8,borderRadius:22,backgroundColor:p.surfaceHigh},selected:{backgroundColor:p.container},divider:{height:1,backgroundColor:p.surfaceHigh,marginVertical:5},input:{backgroundColor:p.surface,color:p.text,padding:12,borderRadius:14,fontSize:14}});
