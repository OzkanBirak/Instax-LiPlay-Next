import {useAppTheme,type ThemePalette} from './AppTheme';
import React, { useState } from 'react';
import {Image,Linking,Modal,Platform,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import {Pressable,Text} from './ui';
import { Ionicons } from '@expo/vector-icons';
import { MINI_FILMS, FILM_SOURCE, amazonFilmSearch, type MiniFilm, type FilmCrop } from './miniFilms';
import {gridColumns} from './adaptiveLayout';
import {LOCAL_FILM_ARTWORK} from './miniFilmLocalArtwork';

// Local user-provided artwork is preferred when present; otherwise use the official URL.
function CatalogueArtwork({film,crop,example=false,large=false}:{film:MiniFilm;crop:FilmCrop;example?:boolean;large?:boolean}){
 const p=useAppTheme().palette;
 const s=React.useMemo(()=>makeS(p),[p]);
  const [size,setSize]=useState({width:0,height:0});
  const [remote,setRemote]=useState(!LOCAL_FILM_ARTWORK[film.id]);
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const scale=Math.max(0,Math.min((size.width-12)/crop.w,(size.height-12)/crop.h));
  const source=remote?{uri:film.boxUrl}:LOCAL_FILM_ARTWORK[film.id];
  return <View onLayout={e=>{const {width,height}=e.nativeEvent.layout;setSize(old=>old.width===width&&old.height===height?old:{width,height});}} style={[s.imageWell,large&&s.largeWell,example&&{height:220}]}>
    {failed?<View style={s.fallback}><Ionicons name="image-outline" size={26} color={p.muted}/><Text style={s.small}>Artwork unavailable</Text><Pressable accessibilityRole="button" onPress={()=>{setRemote(!LOCAL_FILM_ARTWORK[film.id]);setFailed(false);setAttempt(n=>n+1);}}><Text style={s.link}>Retry image</Text></Pressable></View>:
      scale>0&&<View style={{width:crop.w*scale,height:crop.h*scale,overflow:'hidden',alignSelf:'center',marginTop:(size.height-crop.h*scale)/2}}>
        <Image key={attempt+'-'+remote} source={source} accessibilityLabel={film.name+(example?' example print artwork cropped from packaging':' original film packaging')} onError={()=>{if(!remote)setRemote(true);else setFailed(true);}} resizeMode="stretch" style={{position:'absolute',width:600*scale,height:400*scale,left:-crop.x*scale,top:-crop.y*scale}}/>
      </View>}
  </View>;
}
function FilmImage({film,large=false}:{film:MiniFilm;large?:boolean}){
  return <CatalogueArtwork film={film} crop={film.packageCrop} large={large}/>;
}
function PackageExample({film}:{film:MiniFilm}){
  return <CatalogueArtwork film={film} crop={film.exampleCrop} example/>;
}
async function external(url:string) {
  if (Platform.OS==='web') { window.open(url,'_blank','noopener,noreferrer'); return; }
  await Linking.openURL(url);
}
export default function MiniFilms() {
 const {palette:p,reducedMotion}=useAppTheme();
 const s=React.useMemo(()=>makeS(p),[p]);
  const [expanded,setExpanded]=useState(false);
  const [selected,setSelected]=useState<MiniFilm|null>(null);
  const [group,setGroup]=useState<'All'|'Film designs'|'Multi-packs'>('All');
  const [error,setError]=useState('');
  const [gridWidth,setGridWidth]=useState(0);
  const {width,height}=useWindowDimensions();
  const films=MINI_FILMS.filter(f=>group==='All'||f.group===group);
  const open=async(url:string)=>{setError('');try{await external(url);}catch{setError('Could not open the browser.');}};
  return <View style={s.container}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)} style={s.header}>
      <View style={s.headerIcon}><Ionicons name="film-outline" size={24} color={p.text}/></View>
      <View style={{flex:1}}><Text style={s.heading}>Mini Films</Text><Text style={s.small}>{MINI_FILMS.length} compatible designs and packs</Text></View>
      <Ionicons name={expanded?'chevron-up':'chevron-down'} size={22} color={p.text}/>
    </Pressable>
    {expanded&&<View style={{gap:12,marginTop:12}}>
      <Text style={s.small}>FUJIFILM instax mini only. Film: 54 × 86 mm. Image: 46 × 62 mm. 10 exposures per cartridge.</Text>
      <View style={s.filters}>{(['All','Film designs','Multi-packs'] as const).map(g=><Pressable key={g} accessibilityRole="button" accessibilityState={{selected:g===group}} onPress={()=>setGroup(g)} style={[s.chip,g===group&&s.active]}><Text style={s.chipText}>{g}</Text></Pressable>)}</View>
      <View style={s.grid} onLayout={e=>setGridWidth(e.nativeEvent.layout.width)}>{films.map(f=><Pressable key={f.id} accessibilityRole="button" accessibilityLabel={'View '+f.name} onPress={()=>{setError('');setSelected(f);}} style={({pressed})=>[s.card,{backgroundColor:f.accent,opacity:pressed?0.8:1,width:gridWidth?Math.floor((gridWidth-(gridColumns(gridWidth,145,8,5)-1)*8)/gridColumns(gridWidth,145,8,5)):'100%'}]}>
        <FilmImage key={f.id} film={f}/>
        <Text style={s.cardTitle}>{f.name}</Text><Text style={s.small}>{f.exposures} exposures</Text>
        <View style={s.arrow}><Ionicons name="arrow-forward" size={18} color={p.text}/></View>
      </Pressable>)}</View>
      <Pressable accessibilityRole="link" onPress={()=>void open(FILM_SOURCE)}><Text style={s.link}>Official Fujifilm film catalogue</Text></Pressable>
      <Text style={s.small}>Images from Fujifilm. Designs and availability vary by country. Official images require internet unless local catalogue artwork has been installed.</Text>
      {!!error&&!selected&&<Text accessibilityLiveRegion="polite" style={s.small}>{error}</Text>}
    </View>}
    <Modal visible={!!selected} transparent animationType={reducedMotion?"none":"fade"} onRequestClose={()=>setSelected(null)}>
      <View style={s.scrim}>
        <Pressable accessibilityLabel="Dismiss film details" accessibilityRole="button" style={StyleSheet.absoluteFillObject} onPress={()=>setSelected(null)}/>
        {selected&&<View accessibilityViewIsModal style={[s.sheet,{maxHeight:height*0.9,width:Math.min(width-24,500)}]}>
          <View style={s.handle}/>
          <View style={s.sheetTop}><Text style={s.kicker}>INSTAX MINI FILM</Text><Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={()=>setSelected(null)} style={s.close}><Ionicons name="close" size={24} color={p.text}/></Pressable></View>
          <ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:12}} showsVerticalScrollIndicator={false}>
            <View style={[s.hero,{backgroundColor:selected.accent}]}><FilmImage key={selected.id} film={selected} large/></View>
            <Text style={s.title}>{selected.name}</Text>
            <Text style={s.body}>{selected.description}</Text>
            <View style={s.spec}><Text style={s.specLabel}>Format</Text><Text style={s.specValue}>Mini · {selected.exposures} exposures</Text></View>
            <View style={s.spec}><Text style={s.specLabel}>Image size</Text><Text style={s.specValue}>46 × 62 mm</Text></View>
            <Text style={s.subheading}>Example prints</Text>
            <PackageExample key={selected.id} film={selected}/>
            <Text style={s.small}>Close-up of the example print artwork on the original Fujifilm box (catalogue page {selected.cataloguePage}). Not a standalone test photograph. Open the official product page for more imagery and details.</Text>
            <Pressable accessibilityRole="link" onPress={()=>void open(selected.detailUrl)}><Text style={s.link}>View official product details and examples</Text></Pressable>
            {!!error&&<Text accessibilityLiveRegion="polite" style={s.small}>{error}</Text>}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={()=>void open(amazonFilmSearch(selected))} style={({pressed})=>[s.purchase,{opacity:pressed?0.8:1}]}><Ionicons name="bag-handle-outline" size={22} color={p.text}/><Text style={s.purchaseText}>Purchase</Text><Ionicons name="open-outline" size={20} color={p.text}/></Pressable>
          <Text style={[s.small,{textAlign:'center'}]}>Opens Amazon search in your browser. No purchase is made automatically.</Text>
        </View>}
      </View>
    </Modal>
  </View>;
}
const makeS=(p:ThemePalette)=>StyleSheet.create({
  container:{marginTop:12,marginBottom:8},
  header:{flexDirection:'row',alignItems:'center',gap:12,padding:14,backgroundColor:p.surfaceHigh,borderRadius:26},
  headerIcon:{backgroundColor:p.container,borderRadius:18,width:48,height:48,alignItems:'center',justifyContent:'center'},
  heading:{fontSize:17,fontWeight:'700',color:p.text},small:{fontSize:12,color:p.muted,lineHeight:17},
  filters:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{minHeight:48,justifyContent:'center',backgroundColor:p.surfaceHigh,paddingHorizontal:12,paddingVertical:10,borderRadius:22},active:{backgroundColor:p.container},chipText:{fontSize:12,fontWeight:'700',color:p.text},
  grid:{flexDirection:'row',flexWrap:'wrap',gap:8},card:{flexGrow:0,minWidth:0,padding:10,borderRadius:24,gap:5,overflow:'hidden'},
  imageWell:{height:110,borderRadius:18,backgroundColor:'#FFFFFF',overflow:'hidden'},largeWell:{height:240,borderRadius:28},image:{width:'100%',height:'100%'},fallback:{flex:1,alignItems:'center',justifyContent:'center',padding:6},
  cardTitle:{fontSize:13,fontWeight:'700',color:p.text},arrow:{alignSelf:'flex-end',width:34,height:34,borderRadius:17,backgroundColor:p.surface,alignItems:'center',justifyContent:'center'},
  scrim:{flex:1,backgroundColor:'rgba(0,0,0,0.52)',justifyContent:'center',alignItems:'center',padding:12},sheet:{backgroundColor:p.surface,borderRadius:32,padding:20,gap:10,elevation:10},
  handle:{width:36,height:4,borderRadius:2,backgroundColor:p.container,alignSelf:'center'},sheetTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},kicker:{fontSize:11,letterSpacing:1.6,fontWeight:'700',color:p.muted},
  close:{width:48,height:48,borderRadius:24,backgroundColor:p.surfaceHigh,alignItems:'center',justifyContent:'center'},hero:{borderRadius:30,padding:12},title:{fontSize:26,fontWeight:'800',color:p.text},body:{fontSize:15,lineHeight:22,color:p.text},
  spec:{flexDirection:'row',justifyContent:'space-between',gap:8,padding:13,backgroundColor:p.surfaceHigh,borderRadius:16},specLabel:{fontSize:13,color:p.muted},specValue:{fontSize:13,fontWeight:'700',color:p.text},subheading:{fontSize:17,fontWeight:'700',color:p.text},
  link:{fontSize:13,fontWeight:'600',color:p.text,textDecorationLine:'underline',paddingVertical:5},purchase:{minHeight:56,backgroundColor:p.container,borderRadius:28,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10},purchaseText:{fontSize:16,fontWeight:'800',color:p.text}
});
