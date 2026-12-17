import {useAppTheme,type ThemePalette} from './AppTheme';
import React, { useState } from 'react';
import {Linking,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ui';

const REPO = 'https://github.com/OzkanBirak/instax-LiPlay-next';
const VERSION = "0.1.0";

/**
 * Project information only. Not a source of hardware capabilities or
 * transport configuration; does not request device permissions.
 */
export default function AboutProject() {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  const [expanded, setExpanded] = useState(false);
  const [linkError, setLinkError] = useState('');
  async function open(url: string) {
    setLinkError('');
    try { await Linking.openURL(url); }
    catch { setLinkError('Unable to open the link. Try your browser instead.'); }
  }
  return <View style={styles.container}>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded}}
      onPress={() => setExpanded(v => !v)} style={styles.toggle}>
      <Text style={styles.title}>About Instax LiPlay Next</Text>
      <Text style={styles.title}>{expanded ? '−' : '+'}</Text>
    </TouchableOpacity>
    {expanded && <View style={styles.content}>
      <Text style={styles.name}>Instax LiPlay Next</Text>
      <Text style={styles.version}>Version {VERSION} - Experimental prototype</Text>
      <Text style={styles.body}>An independent, community-driven companion app for the FUJIFILM instax mini LiPlay. Designed to explore photo composition, camera connectivity, and customizable instant-film workflows.</Text>
      <Text style={styles.heading}>What is included</Text>
      <Text style={styles.body}>A 600 × 800 print-composition workspace, an experimental twelve-Look image engine with scene-adaptive Instax Rich Mode, frame editing and a reusable Telegram, WhatsApp, Samsung and Files sticker library, system image pickers, local camera profiles, three local shortcut presets, a Mini film catalogue, an experimental Sound Archive with local backup and new Drive QR export, and a feedback panel.</Text>
      <Text style={styles.heading}>Platform support</Text>
      <Text style={styles.body}>Android uses React Native and Expo, with paired-device discovery and experimental binary Bluetooth Classic status reads. Linux Electron has a read-only RFCOMM diagnostic for an SDP-confirmed paired camera; Windows remains UI-only.</Text>
      <Text style={styles.heading}>Current limitations</Text>
      <Text style={styles.body}>Android HM1 firmware 3.09 supports owner-tested status, remote shooting, flash and phone self-timer. Camera printing is an experimental, capture-backed Android trial awaiting physical Next validation. Hardware shortcut uploads, camera archive downloads and USB/MTP file transfers remain disabled. The filter recipes are independent approximations, not original Snapseed algorithms. Physical Instax print calibration is pending.</Text>
      <Text style={styles.heading}>Open source and community</Text>
      <Text style={styles.body}>Research sources, licenses, software dependencies and contributors are listed in Acknowledgements & Sources. You can report bugs and suggest features through Feedback & Bug Reports.</Text>
      <TouchableOpacity accessibilityRole="link" onPress={()=>void open(REPO)}>
        <Text style={styles.link}>Project repository</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="link" onPress={()=>void open(REPO + '/issues')}>
        <Text style={styles.link}>Issues and feature requests</Text>
      </TouchableOpacity>
      {!!linkError && <Text accessibilityLiveRegion="polite" style={styles.body}>{linkError}</Text>}
      <Text style={styles.disclaimer}>Unofficial project. Not affiliated with, sponsored by, or endorsed by Fujifilm, Google, or Snapseed. No camera firmware modifications or unverified print commands are performed.</Text>
    </View>}
  </View>;
}

const makeStyles = (p:ThemePalette)=>StyleSheet.create({
  container: {marginTop:16,marginBottom:8},
  toggle: {flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:p.outline},
  title: {fontSize:14,color:p.muted,fontWeight:'600'},
  content: {paddingTop:12,paddingBottom:8},
  name: {fontSize:19,fontWeight:'700',color:p.text},
  version: {fontSize:12,color:p.muted,marginTop:3,marginBottom:12},
  heading: {fontSize:14,fontWeight:'700',color:p.text,marginTop:16,marginBottom:4},
  body: {fontSize:12,color:p.muted,lineHeight:19},
  link: {fontSize:13,color:p.text,textDecorationLine:'underline',fontWeight:'600',paddingVertical:8},
  disclaimer: {fontSize:11,color:p.muted,lineHeight:17,marginTop:15},
});
