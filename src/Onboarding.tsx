import {useAppTheme,type ThemePalette} from './AppTheme';
import React,{useEffect,useState} from 'react';
import {Animated,Modal,ScrollView,StyleSheet,View,useWindowDimensions,Platform} from 'react-native';
import {Pressable,Text,useEntrance} from './ui';
import {TOUR_PAGES} from './onboardingModel';

export default function Onboarding({visible,onFinish}:{visible:boolean;onFinish:()=>void}){
 const {palette:p,reducedMotion}=useAppTheme();
 const s=React.useMemo(()=>makeS(p),[p]);
 const [step,setStep]=useState(0);
 const {height}=useWindowDimensions();
 useEffect(()=>{if(visible)setStep(0);},[visible]);
 const page=TOUR_PAGES[step],last=step===TOUR_PAGES.length-1;
 const heroMotion=useEntrance(step,visible),copyMotion=useEntrance(step,visible);
 return <Modal visible={visible} animationType={reducedMotion?"none":"fade"} transparent={false} onRequestClose={()=>step>0?setStep(s=>s-1):onFinish()}>
  <View style={s.root} accessibilityViewIsModal>
   <View style={[s.screen,Platform.OS==='web'&&{maxHeight:844}]}>
    <View style={s.header}>
     {step>0?<Pressable accessibilityRole="button" onPress={()=>setStep(v=>v-1)} style={s.touch}><Text style={s.nav}>‹  Back</Text></Pressable>:<Text style={s.nav}>LiPlay Next</Text>}
     <Pressable accessibilityRole="button" accessibilityLabel="Skip onboarding" onPress={onFinish} style={s.touch}><Text style={s.nav}>Skip</Text></Pressable>
    </View>
    <ScrollView key={step} style={{flex:1}} contentContainerStyle={{gap:16,paddingBottom:16}} showsVerticalScrollIndicator={false}>
     <Animated.View accessible accessibilityLabel={page.hero+': '+page.items.join(', ')} style={[s.hero,{backgroundColor:p.container,minHeight:height<650?220:294},heroMotion]}>
      <View style={s.tag}><Text style={s.tagText}>{page.tag}</Text></View>
      <View style={s.mock}><Text style={s.mockTitle}>{page.hero}</Text>
       {page.items.map((item,i)=><View key={item} style={[s.previewRow,{backgroundColor:i===0?p.container:p.surfaceHigh}]}><View style={[s.marker,{backgroundColor:i===0?p.primary:p.outline}]}/><Text style={s.previewText}>{item}</Text></View>)}
      </View>
     </Animated.View>
     <View accessibilityLabel={'Step '+(step+1)+' of '+TOUR_PAGES.length} style={s.progress}>{TOUR_PAGES.map((_,i)=><View key={i} style={[s.dot,{width:i===step?28:8,backgroundColor:i===step?p.primary:p.outline}]}/>)}</View>
     <Animated.View style={[{gap:12},copyMotion]}><Text style={s.kicker}>{String(step+1).padStart(2,'0')} / 06</Text><Text accessibilityRole="header" style={s.title}>{page.title}</Text><Text style={s.body}>{page.body}</Text><Text style={s.note}>{page.note}</Text></Animated.View>
    </ScrollView>
    <Pressable accessibilityRole="button" onPress={()=>last?onFinish():setStep(v=>Math.min(v+1,TOUR_PAGES.length-1))} style={({pressed})=>[s.primary,{opacity:pressed?0.8:1}]}><Text style={s.primaryText}>{last?'Get started':'Continue'}</Text></Pressable>
   </View>
  </View>
 </Modal>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({root:{flex:1,backgroundColor:p.background,alignItems:'center',justifyContent:'center'},screen:{flex:1,width:'100%',maxWidth:680,backgroundColor:p.surface,paddingHorizontal:24,paddingTop:Platform.OS==='android'?40:24,paddingBottom:24,gap:16},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44},touch:{minWidth:48,minHeight:44,justifyContent:'center',alignItems:'center'},nav:{fontSize:14,fontWeight:'700',color:p.text},hero:{borderRadius:36,padding:18,gap:18,justifyContent:'center'},tag:{alignSelf:'flex-start',backgroundColor:p.surface,borderRadius:17,paddingHorizontal:12,paddingVertical:10},tagText:{fontSize:11,fontWeight:'700',color:p.text},mock:{backgroundColor:p.surface,borderRadius:26,padding:16,gap:10,alignSelf:'center',width:'100%',maxWidth:276},mockTitle:{fontWeight:'800',fontSize:24,letterSpacing:-.7,color:p.text},previewRow:{flexDirection:'row',alignItems:'center',borderRadius:14,minHeight:40,paddingHorizontal:10,gap:8},marker:{width:19,height:19,borderRadius:7},previewText:{fontWeight:'600',fontSize:14,color:p.text},progress:{flexDirection:'row',gap:5,alignItems:'center',height:12},dot:{height:8,borderRadius:4},kicker:{fontSize:12,fontWeight:'700',color:p.muted},title:{fontSize:39,lineHeight:44,letterSpacing:-1.4,fontWeight:'900',color:p.text},body:{fontSize:16,lineHeight:22,color:p.text},note:{fontSize:12,lineHeight:17,color:p.muted},primary:{minHeight:56,borderRadius:28,backgroundColor:p.primary,alignItems:'center',justifyContent:'center'},primaryText:{fontSize:16,fontWeight:'700',color:p.onPrimary}});
