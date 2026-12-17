import {useAppTheme,type ThemePalette} from './AppTheme';
import React from 'react';
import {View,StyleSheet} from 'react-native';
import {Pressable,Text} from './ui';
import {Ionicons} from '@expo/vector-icons';
import {fitPrintPreview,type EditorLayout,type Rect} from './adaptiveLayout';
import RememberedScroll,{type ScrollMemory} from './RememberedScroll';
const position=(r:Rect)=>({position:'absolute' as const,left:r.x,top:r.y,width:r.width,height:r.height});
export default function AdaptiveEditor({layout,header,renderPreview,tools,onSwap,scrollMemory}:{layout:EditorLayout;header:React.ReactNode;renderPreview:(width:number)=>React.ReactNode;tools:React.ReactNode;onSwap:()=>void;scrollMemory:ScrollMemory}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
  if(layout.mode==='stacked')return <RememberedScroll key="stacked" memory={scrollMemory} slot="editor-stacked" testID="stacked-editor" style={[s.surface,position(layout.area)]} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    {header}
    <View testID="print-preview-pane" style={s.compactPreview}>{renderPreview(fitPrintPreview(Math.min(layout.area.width-24,420)))}</View>
    {tools}
  </RememberedScroll>;
  return <View style={s.surface}>
    <View key="preview" testID="print-preview-pane" style={[position(layout.preview),s.preview]} accessibilityLabel="Print preview">
      {renderPreview(fitPrintPreview(layout.preview.width,layout.preview.height))}
    </View>
    <RememberedScroll key="tools" memory={scrollMemory} slot="editor-tools" testID="editing-tools-pane" style={[position(layout.tools),s.tools]} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
      {header}
      <Text style={s.kicker}>{layout.mode==='tabletop'?'FLEX MODE · EDITING TOOLS':'PRINT STUDIO · EDITING TOOLS'}</Text>
      {tools}
    </RememberedScroll>
    {layout.swap&&<Pressable testID="swap-panes" accessibilityRole="button" accessibilityLabel="Swap preview and editing tools" onPress={onSwap} style={[position(layout.swap),s.swap]}>
      <Ionicons name="swap-horizontal" size={24} color={p.text}/>
    </Pressable>}
  </View>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({
  surface:{flex:1,backgroundColor:p.surface,overflow:'hidden'},
  preview:{backgroundColor:p.surface,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  compactPreview:{alignItems:'center',paddingVertical:12},
  tools:{backgroundColor:p.surfaceHigh,borderRadius:20,overflow:'hidden'},
  content:{padding:12,paddingBottom:96,gap:8},
  kicker:{color:p.primary,fontWeight:'700',fontSize:11,letterSpacing:1},
  swap:{borderRadius:22,backgroundColor:p.container,alignItems:'center',justifyContent:'center',zIndex:4,elevation:3}
});
