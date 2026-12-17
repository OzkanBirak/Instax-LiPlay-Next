import {useAppTheme,type ThemePalette} from './AppTheme';
import React,{useEffect,useRef,useState} from 'react';
import {StyleSheet,Switch,View} from 'react-native';
import {Pressable,Text} from './ui';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PHOTOGRAPHY_TIPS, TIPS_STORAGE_KEY, readTipsPreference, takeNextTip, type TipsPreference, type PhotographyTip } from './photographyTips';

// A single controller lives at App scope, so navigation and re-renders do not consume tips.
export function usePhotographyTips(){
  const [preference,setPreference]=useState<TipsPreference>({enabled:false,nextIndex:0});
  const [tip,setTip]=useState<PhotographyTip|null>(null);
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const current=useRef<TipsPreference>({enabled:false,nextIndex:0}),locked=useRef(true);
  useEffect(()=>{
    let active=true;
    // Reading must finish before any startup advance or user change.
    async function load(){
      try{
        const p=readTipsPreference(await AsyncStorage.getItem(TIPS_STORAGE_KEY));
        if(!active)return;
        const next=takeNextTip(p);
        if(p.enabled)await AsyncStorage.setItem(TIPS_STORAGE_KEY,JSON.stringify(next.preference));
        if(active){current.current=next.preference;setPreference(next.preference);setTip(next.tip);setReady(true);}
      }catch{if(active){setError('Could not load or save photography tips. Reopen the app to retry.');}}
      finally{if(active)locked.current=false;}
    }
    void load();
    return()=>{active=false;};
  },[]);
  async function update(enabled:boolean,advance:boolean){
    if(!ready||locked.current)return;
    locked.current=true;setBusy(true);setError('');
    try{
      const p={...current.current,enabled};
      const next=advance?takeNextTip(p):{preference:p,tip:null};
      await AsyncStorage.setItem(TIPS_STORAGE_KEY,JSON.stringify(next.preference));
      current.current=next.preference;setPreference(next.preference);setTip(next.tip);
    }catch{setError('Could not save your photography tips preference. Please try again.');}
    finally{locked.current=false;setBusy(false);}
  }
  return {enabled:preference.enabled,tip,ready,busy,error,setEnabled:(enabled:boolean)=>void update(enabled,enabled),next:()=>void update(true,true),dismiss:()=>setTip(null)};
}
export type TipsController=ReturnType<typeof usePhotographyTips>;

export function PhotographyTipCard({controller}:{controller:TipsController}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
  const {tip,busy,next,dismiss,error}=controller;
  if(!controller.enabled||!tip)return null;
  return <View style={s.card}>
    <View style={s.top}>
      <View style={s.iconWell}><Ionicons name="bulb-outline" size={25} color={p.text}/></View>
      <View style={{flex:1}}>
        <Text style={s.kicker}>LIPLAY PHOTOGRAPHY TIPS</Text>
        <Text style={s.category}>{tip.category} · {PHOTOGRAPHY_TIPS.findIndex(item=>item.id===tip.id)+1} / {PHOTOGRAPHY_TIPS.length}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss photography tip for this session" disabled={busy} onPress={dismiss} style={s.close}><Ionicons name="close" size={23} color={p.text}/></Pressable>
    </View>
    <Text style={s.title}>{tip.title}</Text>
    <Text accessibilityLiveRegion="polite" style={s.body}>{tip.body}</Text>
    {!!error&&<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}
    <View style={s.actions}>
      <Pressable accessibilityRole="button" disabled={busy} onPress={dismiss} style={s.dismiss}><Text style={s.actionText}>Got it</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={next} style={[s.next,busy&&{opacity:0.5}]}><Text style={s.actionText}>Next tip</Text><Ionicons name="arrow-forward" size={18} color={p.text}/></Pressable>
    </View>
  </View>;
}

export function PhotographyTipsSettings({controller}:{controller:TipsController}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
  return <View style={s.settings}>
    <View style={s.top}>
      <View style={s.iconWell}><Ionicons name="bulb-outline" size={22} color={p.text}/></View>
      <View style={{flex:1,gap:4}}>
        <Text style={s.settingTitle}>Show photography tips on startup</Text>
        <Text style={s.description}>Discover a different instax mini LiPlay tip whenever you open the app.</Text>
      </View>
      <Switch accessibilityLabel="Show photography tips on startup" value={controller.enabled} disabled={!controller.ready||controller.busy} onValueChange={controller.setEnabled} trackColor={{false:'#B9B9B9',true:p.primary}} thumbColor={controller.enabled?p.text:p.muted}/>
    </View>
    {!!controller.error&&<Text accessibilityLiveRegion="polite" style={s.error}>{controller.error}</Text>}
    <Text style={s.description}>{PHOTOGRAPHY_TIPS.length} offline tips. When enabled, a new tip appears on Home after each app launch. Dismiss it without disabling future tips.</Text>
  </View>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({
  card:{marginBottom:18,borderRadius:28,padding:17,backgroundColor:p.surface,gap:12,borderWidth:1,borderColor:p.outline},
  top:{flexDirection:'row',alignItems:'center',gap:10},
  iconWell:{width:46,height:46,borderRadius:17,backgroundColor:p.container,alignItems:'center',justifyContent:'center'},
  kicker:{fontSize:10,letterSpacing:1,fontWeight:'800',color:p.muted},
  category:{fontSize:13,fontWeight:'600',color:p.muted,marginTop:3},
  close:{width:44,height:44,borderRadius:22,backgroundColor:p.background,alignItems:'center',justifyContent:'center'},
  title:{fontSize:22,fontWeight:'800',color:p.text},
  body:{fontSize:14,lineHeight:21,color:p.text},
  actions:{flexDirection:'row',justifyContent:'flex-end',flexWrap:'wrap',gap:8},
  dismiss:{minHeight:44,paddingHorizontal:16,borderRadius:24,justifyContent:'center',backgroundColor:p.background},
  next:{minHeight:44,paddingHorizontal:16,borderRadius:24,backgroundColor:p.container,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
  actionText:{fontSize:13,fontWeight:'700',color:p.text},
  settings:{padding:14,borderRadius:24,backgroundColor:p.surface,gap:10,marginVertical:12},
  settingTitle:{fontSize:14,fontWeight:'700',color:p.text},
  description:{fontSize:12,lineHeight:18,color:p.muted},
  error:{fontSize:12,lineHeight:18,color:p.error}
});
