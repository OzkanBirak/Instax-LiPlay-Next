import {useAppTheme,type ThemePalette} from './AppTheme';
import React, { useState } from 'react';
import {Linking,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ui';
import { CREDIT_GROUPS } from './credits';

export default function Acknowledgements() {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  const open = async (url: string) => {
    setError('');
    try { await Linking.openURL(url); }
    catch { setError('Could not open the link. Try again in your browser.'); }
  };
  return <View style={styles.container}>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded}}
      onPress={()=>setExpanded(v=>!v)} style={styles.toggle}>
      <Text style={styles.title}>Acknowledgements &amp; Sources</Text>
      <Text style={styles.title}>{expanded?'−':'+'}</Text>
    </TouchableOpacity>
    {expanded && <View>
      <Text style={styles.note}>Thank you to the maintainers, researchers, documentation authors and contributors whose work informs this project. References and indirect credits do not imply endorsement or code reuse.</Text>
      {CREDIT_GROUPS.map(group=><View key={group.title}>
        <Text style={styles.heading}>{group.title}</Text>
        {group.entries.map(entry=><View key={entry.name} style={styles.entry}>
          {entry.url ? <Text accessibilityRole="link" onPress={()=>void open(entry.url!)} style={styles.link}>{entry.name} ↗</Text> : <Text style={styles.name}>{entry.name}</Text>}
          <Text style={styles.note}>{entry.detail}</Text>
        </View>)}
      </View>)}
      {!!error && <Text accessibilityLiveRegion="polite" style={styles.note}>{error}</Text>}
      <Text style={styles.note}>Fujifilm, Google and Snapseed are not affiliated with or endorsing this independent project. Third-party rights and licenses remain with their respective owners.</Text>
    </View>}
  </View>;
}
const makeStyles=(p:ThemePalette)=>StyleSheet.create({
  container:{marginTop:12,marginBottom:18},
  toggle:{flexDirection:'row',justifyContent:'space-between',gap:12,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:p.outline},
  title:{fontSize:14,color:p.muted},
  heading:{fontSize:14,fontWeight:'700',color:p.text,marginTop:20,marginBottom:5},
  entry:{paddingVertical:8,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:p.outline},
  name:{fontSize:13,fontWeight:'600',color:p.text},
  link:{fontSize:13,fontWeight:'600',color:p.text,textDecorationLine:'underline'},
  note:{fontSize:12,color:p.muted,lineHeight:18,marginTop:5}
});
