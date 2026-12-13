import React from 'react';
import {View,StyleSheet} from 'react-native';
import Svg,{Path,Rect} from 'react-native-svg';
import {inkSegments,type InkStroke,type StampLayout} from './printAnnotations';
export default function AnnotationOverlay({strokes,stamp}:{strokes:InkStroke[];stamp:StampLayout|null}){
 return <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
  <Svg width="100%" height="100%" viewBox="0 0 600 800" preserveAspectRatio="none">
    {strokes.map((stroke,i)=>{
      const groups=new Map<number,string[]>();
      for(const line of inkSegments(stroke)){
        const paths=groups.get(line.width)||[];
        paths.push('M'+line.x1.toFixed(2)+' '+line.y1.toFixed(2)+' L'+(line.x1===line.x2&&line.y1===line.y2?line.x2+0.001:line.x2).toFixed(3)+' '+line.y2.toFixed(2));groups.set(line.width,paths);
      }
      return <React.Fragment key={i}>{Array.from(groups,([width,paths])=><Path key={width} d={paths.join(' ')} stroke={stroke.color} strokeWidth={width} strokeLinecap="round" fill="none"/>)}</React.Fragment>;
    })}
    {stamp?.shapes.map((shape,i)=><Rect key={i} x={shape.x} y={shape.y} width={shape.width} height={shape.height} fill={shape.color} opacity={shape.opacity}/>)}
  </Svg>
 </View>;
}
