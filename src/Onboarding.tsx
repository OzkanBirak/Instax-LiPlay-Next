import React,{useEffect,useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions,Platform} from 'react-native';
import {TOUR_PAGES} from './onboardingModel';
import {C} from './theme';

export default function Onboarding({visible,onFinish}:{visible:boolean;onFinish:()=>void}){
 const [step,setStep]=useState(0);
 const {height}=useWindowDimensions();
 useEffect(()=>{if(visible)setStep(0);},[visible]);
 const page=TOUR_PAGES[step],last=step===TOUR_PAGES.length-1;
 return <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={()=>step>0?setStep(s=>s-1):onFinish()}>
  <View style={s.root} accessibilityViewIsModal>
   <View style={[s.screen,Platform.OS==='web'&&{maxHeight:844}]}>
    <View style={s.header}>
     {step>0?<Pressable accessibilityRole="button" onPress={()=>setStep(v=>v-1)} style={s.touch}><Text style={s.nav}>‹  Back</Text></Pressable>:<Text style={s.nav}>LiPlay Next</Text>}
     <Pressable accessibilityRole="button" accessibilityLabel="Skip onboarding" onPress={onFinish} style={s.touch}><Text style={s.nav}>Skip</Text></Pressable>
    </View>
    <ScrollView key={step} style={{flex:1}} contentContainerStyle={{gap:16,paddingBottom:16}} showsVerticalScrollIndicator={false}>
     <View accessible accessibilityLabel={page.hero+': '+page.items.join(', ')} style={[s.hero,{backgroundColor:page.color,minHeight:height<650?220:294}]}>
      <View style={s.tag}><Text style={s.tagText}>{page.tag}</Text></View>
      <View style={s.mock}><Text style={s.mockTitle}>{page.hero}</Text>
       {page.items.map((item,i)=><View key={item} style={[s.previewRow,{backgroundColor:i===0?C.neon:'#F0F0EC'}]}><View style={[s.marker,{backgroundColor:i===0?C.dark:page.color}]}/><Text style={s.previewText}>{item}</Text></View>)}
      </View>
     </View>
     <View accessibilityLabel={'Step '+(step+1)+' of '+TOUR_PAGES.length} style={s.progress}>{TOUR_PAGES.map((_,i)=><View key={i} style={[s.dot,{width:i===step?28:8,backgroundColor:i===step?C.dark:'#D9D9D2'}]}/>)}</View>
     <View style={{gap:12}}><Text style={s.kicker}>{String(step+1).padStart(2,'0')} / 06</Text><Text accessibilityRole="header" style={s.title}>{page.title}</Text><Text style={s.body}>{page.body}</Text><Text style={s.note}>{page.note}</Text></View>
    </ScrollView>
    <Pressable accessibilityRole="button" onPress={()=>last?onFinish():setStep(v=>Math.min(v+1,TOUR_PAGES.length-1))} style={({pressed})=>[s.primary,{opacity:pressed?0.8:1}]}><Text style={s.primaryText}>{last?'Get started':'Continue'}</Text></Pressable>
   </View>
  </View>
 </Modal>;
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:C.canvas,alignItems:'center',justifyContent:'center'},screen:{flex:1,width:'100%',maxWidth:450,backgroundColor:'#FAFAF7',paddingHorizontal:24,paddingTop:Platform.OS==='android'?40:24,paddingBottom:24,gap:16},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44},touch:{minWidth:48,minHeight:44,justifyContent:'center',alignItems:'center'},nav:{fontSize:14,fontWeight:'700',color:C.dark},hero:{borderRadius:36,padding:18,gap:18,justifyContent:'center'},tag:{alignSelf:'flex-start',backgroundColor:C.dark,borderRadius:17,paddingHorizontal:12,paddingVertical:10},tagText:{fontSize:11,fontWeight:'700',color:C.white},mock:{backgroundColor:C.white,borderRadius:26,padding:16,gap:10,alignSelf:'center',width:'100%',maxWidth:276},mockTitle:{fontWeight:'700',fontSize:21,color:C.dark},previewRow:{flexDirection:'row',alignItems:'center',borderRadius:14,minHeight:40,paddingHorizontal:10,gap:8},marker:{width:19,height:19,borderRadius:7},previewText:{fontWeight:'600',fontSize:14,color:C.dark},progress:{flexDirection:'row',gap:5,alignItems:'center',height:12},dot:{height:8,borderRadius:4},kicker:{fontSize:12,fontWeight:'700',color:'#585853'},title:{fontSize:34,lineHeight:41,fontWeight:'900',color:C.dark},body:{fontSize:16,lineHeight:22,color:C.dark},note:{fontSize:12,lineHeight:17,color:'#585853'},primary:{minHeight:56,borderRadius:28,backgroundColor:C.neon,alignItems:'center',justifyContent:'center'},primaryText:{fontSize:16,fontWeight:'700',color:C.dark}});
