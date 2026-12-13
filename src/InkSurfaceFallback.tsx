import React,{useRef} from 'react';
import {View,StyleSheet,type GestureResponderEvent} from 'react-native';
import {pointFromSurface,type InkEvent} from './printAnnotations';
export type InkSurfaceProps={width:number;height:number;penOnly:boolean;onInk:(e:InkEvent)=>void};
// Native iOS and older builds: single-touch input, optional force when exposed by React Native.
export default function InkSurface({width,height,penOnly,onInk}:InkSurfaceProps){
 const active=useRef(false);
 const point=(e:GestureResponderEvent)=>{const t=e.nativeEvent as typeof e.nativeEvent&{force?:number};return pointFromSurface(t.locationX,t.locationY,width,height,t.force||0.5);};
 return <View testID="ink-surface" accessibilityLabel="Draw on print" style={StyleSheet.absoluteFillObject}
  onStartShouldSetResponder={()=>!penOnly} onMoveShouldSetResponder={()=>!penOnly}
  onResponderGrant={e=>{active.current=true;onInk({phase:'start',points:[point(e)]});}}
  onResponderMove={e=>{if(active.current&&e.nativeEvent.touches.length===1)onInk({phase:'move',points:[point(e)]});}}
  onResponderRelease={()=>{if(active.current)onInk({phase:'end',points:[]});active.current=false;}}
  onResponderTerminate={()=>{active.current=false;onInk({phase:'cancel',points:[]});}}
  onResponderTerminationRequest={()=>false}/>;
}
