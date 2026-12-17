import {useAppTheme,type ThemePalette} from './AppTheme';
import React, { useState } from 'react';
import BleResearchPanel from './BleResearchPanel';
import {View,StyleSheet,Linking} from 'react-native';
import {Text,TouchableOpacity} from './ui';

// Reference only: never used as transport parameters or rendering configuration.
// Source: Fujifilm product specifications, supplied PDF, pages 1–5.
const groups: [string, [string, string][]][] = [
  [
    "Camera Function",
    [
      [
        "Image sensor",
        "1/5-type CMOS, primary color filter"
      ],
      [
        "Recorded pixels",
        "2560 × 1920"
      ],
      [
        "Storage",
        "Internal memory; microSD/microSDHC"
      ],
      [
        "Capacity",
        "Approx. 45 internal; 850 images per 1 GB on card"
      ],
      [
        "Recording",
        "JPEG (DCF compliant, Exif 2.3)"
      ],
      [
        "Focal length",
        "28 mm (35 mm equivalent)"
      ],
      [
        "Aperture",
        "F2.0"
      ],
      [
        "Autofocus",
        "Single AF with AF illuminator"
      ],
      [
        "Shooting distance",
        "10 cm to infinity"
      ],
      [
        "Shutter",
        "1/4–1/8000 s, automatic"
      ],
      [
        "Sensitivity",
        "ISO 100–1600, automatic"
      ],
      [
        "Exposure control",
        "Program AE"
      ],
      [
        "Exposure compensation",
        "−2.0 to +2.0 EV, 1/3 EV steps"
      ],
      [
        "Metering",
        "TTL 256-split, multi metering"
      ],
      [
        "White balance",
        "Auto"
      ],
      [
        "Flash",
        "Auto / forced / suppressed; approx. 50 cm–1.5 m"
      ],
      [
        "Self-timer",
        "Approx. 2 or 10 seconds"
      ],
      [
        "Effects",
        "Filters and frames; three shortcut frames"
      ],
      [
        "Sound recording",
        "During shooting or single-image playback; overwrite supported"
      ]
    ]
  ],
  [
    "Print Function",
    [
      [
        "Film",
        "FUJIFILM instax mini instant film (sold separately)"
      ],
      [
        "Pack capacity",
        "10 films"
      ],
      [
        "Film size",
        "86 × 54 mm"
      ],
      [
        "Image area",
        "62 × 46 mm"
      ],
      [
        "Print pixel count",
        "800 × 600 dots"
      ],
      [
        "Resolution",
        "12.5 dots/mm (318 dpi, 80 μm dot pitch)"
      ],
      [
        "Gradation",
        "RGB, 256 levels"
      ],
      [
        "Printable format",
        "JPEG images taken with the camera"
      ],
      [
        "Output time",
        "Approx. 12 seconds"
      ],
      [
        "Print sources",
        "Internal memory and memory card"
      ],
      [
        "Reprint",
        "Print history, up to 50 images"
      ]
    ]
  ],
  [
    "Other",
    [
      [
        "Official app functions",
        "Sound playback from prints, smartphone printing, remote shooting, frame selection"
      ],
      [
        "Official app OS",
        "iOS / Android; compatibility varies by device"
      ],
      [
        "LCD",
        "2.7-inch TFT color LCD, approx. 230,000 dots"
      ],
      [
        "Micro USB Micro-B (charging only)",
        "Elegant Black, Blush Gold, Stone White, Dark Gray, limited edition Beige Gold"
      ],
      [
        "USB Type-C (charging only)",
        "Matcha Green, Deep Bronze, Misty White"
      ],
      [
        "Power",
        "Internal non-removable lithium-ion battery"
      ],
      [
        "Charging",
        "Built-in battery; approx. 2–3 hours, temperature dependent"
      ],
      [
        "Prints per charge",
        "Approx. 100, depending on usage"
      ],
      [
        "Dimensions",
        "82.5 × 122.9 × 36.7 mm, excluding projections"
      ],
      [
        "Weight",
        "Approx. 255 g"
      ],
      [
        "Operating temperature",
        "+5°C to +40°C"
      ],
      [
        "Humidity",
        "20–80%, no condensation"
      ],
      [
        "Declarations of conformity",
        "FCC: HM1, FI043; EU: HM1, FI043; UK: FI043"
      ],
      [
        "Manufacturer-listed licenses",
        "QR-Code-generator; LZ4"
      ]
    ]
  ]
];
export default function CameraSpecifications() {
 const p=useAppTheme().palette;
 const styles=React.useMemo(()=>makeStyles(p),[p]);
  const [expanded, setExpanded] = useState(false);
  return <View style={styles.container}>
    <Text style={styles.about}>ABOUT</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)} style={styles.toggle}>
      <Text style={styles.label}>Camera Specifications</Text><Text style={styles.label}>{expanded?'−':'+'}</Text>
    </TouchableOpacity>
    {expanded && <View>
      <Text style={styles.note}>FUJIFILM instax mini LiPlay - manufacturer reference only. Official app features are not claims of support in this app.</Text>
      {groups.map(([title,rows])=><View key={title}>
        <Text style={styles.heading}>{title}</Text>
        {rows.map(([label,value])=><View key={label} style={styles.row}><Text style={styles.key}>{label}</Text><Text style={styles.value}>{value}</Text></View>)}
      </View>)}
      <Text style={styles.heading}>Community Hardware Research (Unofficial)</Text>
      <View style={styles.row}><Text style={styles.key}>Processor family</Text><Text style={styles.value}>Sunplus/iCatch platform strings; MIPS32 4Kx / ThreadX component (firmware evidence; exact SoC unknown)</Text></View>
      <View style={styles.row}><Text style={styles.key}>Exact SoC / revision</Text><Text style={styles.value}>Unknown. The cited issue does not identify a specific LiPlay chip.</Text></View>
      <View style={styles.row}><Text style={styles.key}>Firmware reference</Text><Text style={styles.value}>FPUPDATE.DAT, official 3.09 reference; two identical 58,412,324-byte uploads</Text></View>
      <Text style={styles.note}>Read-only firmware research found print, status, live-view, WAV transfer, native QR and frame-mask diagnostics. Numeric commands, runtime addresses and physical compatibility are not proven. This app does not download or flash firmware.</Text>
      <Text accessibilityRole="link" onPress={()=>void Linking.openURL('https://github.com/mheistermann/spca-fun/issues/2').catch(()=>{})} style={styles.link}>Source: spca-fun issue #2</Text>
      <Text accessibilityRole="link" onPress={()=>void Linking.openURL('https://instax.com/mini_liplay/en/').catch(()=>{})} style={styles.link}>Fujifilm product and support website</Text>
      <View style={styles.row}><Text style={styles.key}>Sound Print</Text><Text style={styles.value}>WAV sidecar paths; shared DBIndex request field; built-in QR encoder and Fujifilm URL literals. Arbitrary URL support unknown.</Text></View>
      <Text accessibilityRole="link" onPress={()=>void Linking.openURL('https://github.com/OzkanBirak/Instax-LiPlay-Next/blob/main/docs/FIRMWARE_3_09_RESEARCH.md').catch(()=>{})} style={styles.link}>Firmware 3.09 research and validation roadmap</Text>
      <Text style={styles.heading}>USB / MTP Research (Proposed)</Text>
      <Text style={styles.note}>SwiftMTP lists a proposed Fujifilm instax mini LiPlay 0359 profile. These are upstream configuration values, not verified camera measurements or confirmed support in this app.</Text>
      {([
        ['USB vendor ID (VID)','0x04CB (Fujifilm)'],
        ['USB product ID (PID)','0x0359'],
        ['Device info pattern','None'],
        ['USB interface class','0x06 (Still Image)'],
        ['USB interface subclass','0x01'],
        ['USB interface protocol','0x01'],
        ['Maximum chunk size','4.2 MB (source value; exact bytes unspecified)'],
        ['Handshake timeout','8,000 ms'],
        ['I/O timeout','30,000 ms'],
        ['Stabilization delay','200 ms'],
        ['Inactivity timeout','Default (unspecified)'],
        ['Overall deadline','Default (unspecified)'],
        ['64-bit partial object retrieval','No'],
        ['Partial object sending','No'],
        ['Prefer object property list','No'],
        ['Write resume disabled','Yes'],
        ['Implementation status','Proposed - not LiPlay hardware validated']
      ] as [string,string][]).map(([name,value])=><View key={name} style={styles.row}><Text style={styles.key}>{name}</Text><Text style={styles.value}>{value}</Text></View>)}
      <Text style={styles.note}>USB charging-port variants do not, by themselves, demonstrate MTP transfer capability. No USB session, file transfer, or firmware write is enabled in this app. The upstream page lists the author, date and originating commit as unknown.</Text>
      <Text accessibilityRole="link" onPress={()=>void Linking.openURL('https://github.com/EffortlessMetrics/SwiftMTP-dev/blob/eb4480c901d9bd463b1f5d62bb4284cdc2c88e05/Docs/SwiftMTP.docc/Devices/fujifilm-instax-mini-liplay-0359.md').catch(()=>{})} style={styles.link}>Source: SwiftMTP LiPlay 0359 device profile (AGPL-3.0)</Text>
      <Text style={styles.heading}>Connectivity Research (Unofficial)</Text>
      <View style={styles.row}><Text style={styles.key}>BLE endpoint / model</Text><Text style={styles.value}>IOS-labelled endpoint / HM1 (community reference)</Text></View>
      <View style={styles.row}><Text style={styles.key}>Reported BLE transfer</Text><Text style={styles.value}>1808-byte image chunks; 1819-byte frames; 182-byte ATT writes. Negotiate and validate on hardware.</Text></View>
      <BleResearchPanel/>
      <View style={styles.row}><Text style={styles.key}>Android transport evidence</Text><Text style={styles.value}>Bluetooth Classic / RFCOMM (HM1 capture observed)</Text></View>
      <View style={styles.row}><Text style={styles.key}>InstaxBLE reference</Text><Text style={styles.value}>BLE / GATT; packet codec and status parsing are offline reference implementations.</Text></View>
      <View style={styles.row}><Text style={styles.key}>LiPlay protocol status</Text><Text style={styles.value}>HM1 3.09 Android status and remote shooting physically tested; experimental direct print trial. Frame transfer and battery interpretation remain unverified.</Text></View>
      <Text accessibilityRole="link" onPress={()=>void Linking.openURL('https://github.com/javl/InstaxBLE/tree/804dca8cfaba5db48bc5f961aab106006e600303').catch(()=>{})} style={styles.link}>Source: InstaxBLE (MIT)</Text>
      <Text style={styles.note}>Source: https://www.instax.com/mini_liplay/en/spec/ (supplied PDF, 12 December 2026). Specifications may change. Print dot count does not establish the Bluetooth payload format.</Text>
    </View>}
  </View>;
}
const makeStyles=(p:ThemePalette)=>StyleSheet.create({
  container:{marginTop:28,marginBottom:16},
  about:{fontSize:11,color:p.muted,letterSpacing:1,marginBottom:8},
  toggle:{flexDirection:'row',justifyContent:'space-between',paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:p.outline},
  label:{fontSize:14,color:p.muted},
  heading:{fontSize:15,fontWeight:'700',marginTop:18,marginBottom:8,color:p.text},
  row:{flexDirection:'row',gap:12,paddingVertical:8,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:p.outline},
  key:{flex:1,fontSize:12,color:p.muted},
  value:{flex:1.4,fontSize:12,color:p.text},
  link:{fontSize:12,color:p.muted,textDecorationLine:'underline',paddingVertical:6},
  note:{fontSize:11,color:p.muted,marginTop:12,lineHeight:17}
});
