import React from 'react';
import { View } from 'react-native';
import { qrRuns, type QrLayout } from './soundArchive';
export default function ArchiveQr({qr,scale}:{qr:QrLayout;scale:number}){
  return <View pointerEvents="none" accessibilityLabel="Google Drive Sound Archive QR" style={{position:'absolute',left:qr.x*scale,top:qr.y*scale,width:qr.side*scale,height:qr.side*scale,backgroundColor:'#FFF'}}>
    {qrRuns(qr).map((r,i)=><View key={i} style={{position:'absolute',left:r.x*scale,top:r.y*scale,width:r.w*scale,height:r.h*scale,backgroundColor:'#000'}}/>)}
  </View>;
}
