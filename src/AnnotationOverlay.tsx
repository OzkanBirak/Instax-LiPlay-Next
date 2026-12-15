import React from 'react';
import {View,StyleSheet} from 'react-native';
import Svg,{Path,Rect} from 'react-native-svg';
import {inkSegments,type InkStroke,type StampLayout} from './printAnnotations';
export default function AnnotationOverlay({strokes,stamp}:{strokes:InkStroke[];stamp:StampLayout|null}){
 return <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
  <Svg width="100%" height="100%" viewBox="0 0 600 800" preserveAspectRatio="none">
    {strokes.map((stroke,i)=>{
      const groups:{width:number;opacity:number;paths:string[]}[]=[];
      for(const line of inkSegments(stroke)){
        let group=groups[groups.length-1];if(!group||group.width!==line.width||group.opacity!==line.opacity||line.opacity<1){group={width:line.width,opacity:line.opacity,paths:[]};groups.push(group);}const paths=group.paths;
        paths.push('M'+line.x1.toFixed(2)+' '+line.y1.toFixed(2)+' L'+(line.x1===line.x2&&line.y1===line.y2?line.x2+0.001:line.x2).toFixed(3)+' '+line.y2.toFixed(2));
      }
      return <React.Fragment key={i}>{groups.map(({width,opacity,paths},index)=><Path key={index} d={paths.join(' ')} stroke={stroke.color} strokeWidth={width} strokeOpacity={opacity} strokeLinecap="round" fill="none"/>)}</React.Fragment>;
    })}
    {stamp?.shapes.map((shape,i)=><Rect key={i} x={shape.x} y={shape.y} width={shape.width} height={shape.height} fill={shape.color} opacity={shape.opacity}/>)}
  </Svg>
 </View>;
}
