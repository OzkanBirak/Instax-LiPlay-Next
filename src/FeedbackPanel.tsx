import {useAppTheme,type ThemePalette} from './AppTheme';
import React, { useState } from 'react';
import {Linking,Platform,StyleSheet,View} from 'react-native';
import {Text,TextInput,TouchableOpacity} from './ui';

const ISSUES = 'https://github.com/OzkanBirak/instax-LiPlay-next/issues';
const APP_VERSION = "0.1.0";
const TYPES = ['Bug Report', 'Feature Request', 'General Feedback'] as const;
type ReportType = typeof TYPES[number];

export default function FeedbackPanel() {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  const [expanded, setExpanded] = useState(false);
  const [type, setType] = useState<ReportType>('Bug Report');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [steps, setSteps] = useState('');
  const [expected, setExpected] = useState('');
  const [actual, setActual] = useState('');
  const [includeEnvironment, setIncludeEnvironment] = useState(false);
  const [status, setStatus] = useState('');
  const [opening, setOpening] = useState(false);
  const valid = title.trim().length >= 5 && details.trim().length >= 10;
  async function open(url: string) {
    setOpening(true);
    setStatus('');
    try {
      await Linking.openURL(url);
      setStatus('GitHub opened. Review and submit your report there. Your draft is still here.');
    } catch {
      setStatus('Could not open GitHub. Check your browser or connection and try again.');
    } finally { setOpening(false); }
  }
  function report() {
    if (!valid || opening) return;
    const sections = ['## ' + type, details.trim()];
    if (type === 'Bug Report') sections.push('## Steps to reproduce', steps.trim() || 'Not provided', '## Expected behavior', expected.trim() || 'Not provided', '## Actual behavior', actual.trim() || 'Not provided');
    if (includeEnvironment) sections.push('## Environment', 'App version: ' + APP_VERSION, 'Platform: ' + Platform.OS, 'Platform version: ' + String(Platform.Version ?? 'Unknown'));
    const url = ISSUES + '/new?title=' + encodeURIComponent('[' + type + '] ' + title.trim()) + '&body=' + encodeURIComponent(sections.join('\n\n'));
    if (url.length > 7500) { setStatus('This report is too long for the browser link. Shorten it or open the issue tracker and paste the full report there.'); return; }
    void open(url);
  }
  const field = (label: string, value: string, change: (v:string)=>void, limit:number, multiline=false) => <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={change} maxLength={limit} multiline={multiline} style={[styles.input,multiline&&styles.multiline]} placeholderTextColor={p.muted}/>
  </View>;
  return <View style={styles.container}>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)} style={styles.toggle}>
      <Text style={styles.heading}>Feedback &amp; Bug Reports</Text><Text>{expanded?'−':'+'}</Text>
    </TouchableOpacity>
    {expanded && <View>
      <Text style={styles.note}>Help improve Instax LiPlay Next. Reports are public GitHub issues. A GitHub account is required to submit.</Text>
      <View style={styles.options}>{TYPES.map(t=><TouchableOpacity key={t} accessibilityRole="button" accessibilityState={{selected:type===t}} onPress={()=>{setType(t);setStatus('');}} style={[styles.chip,type===t&&styles.selected]}><Text style={styles.label}>{t}</Text></TouchableOpacity>)}</View>
      {field('Title (required)',title,setTitle,100)}
      {field('Description (required)',details,setDetails,1200,true)}
      {type==='Bug Report'&&<>{field('Steps to reproduce',steps,setSteps,500,true)}{field('Expected behavior',expected,setExpected,300,true)}{field('Actual behavior',actual,setActual,300,true)}</>}
      <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked:includeEnvironment}} onPress={()=>setIncludeEnvironment(v=>!v)} style={styles.toggle}><Text style={styles.label}>{includeEnvironment?'☑':'☐'} Include app version and platform</Text></TouchableOpacity>
      <Text style={styles.note}>Do not include private photos, Bluetooth addresses, serial numbers, passwords or raw logs. No diagnostics are collected automatically. You can attach screenshots manually on GitHub after reviewing them.</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled:!valid||opening}} disabled={!valid||opening} onPress={report} style={[styles.submit,(!valid||opening)&&{opacity:0.45}]}><Text style={styles.heading}>Review &amp; Submit on GitHub</Text></TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" disabled={opening} onPress={()=>void open(ISSUES)} style={styles.toggle}><Text style={styles.label}>Browse existing issues</Text></TouchableOpacity>
      {!!status&&<Text accessibilityLiveRegion="polite" style={styles.note}>{status}</Text>}
    </View>}
  </View>;
}
const makeStyles=(p:ThemePalette)=>StyleSheet.create({
  container:{marginTop:24},toggle:{flexDirection:'row',justifyContent:'space-between',paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:p.outline},
  heading:{fontSize:14,fontWeight:'600',color:p.text},label:{fontSize:12,color:p.text},note:{fontSize:12,color:p.muted,lineHeight:18,marginVertical:10},
  options:{flexDirection:'row',flexWrap:'wrap',gap:6},chip:{padding:9,borderRadius:14,backgroundColor:p.surfaceHigh},selected:{backgroundColor:p.container},
  field:{marginTop:12,gap:5},input:{backgroundColor:p.surface,borderRadius:12,padding:10,color:p.text},multiline:{minHeight:76,textAlignVertical:'top'},
  submit:{backgroundColor:p.container,borderRadius:20,padding:14,alignItems:'center',marginTop:10}
});
