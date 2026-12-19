import React,{forwardRef,useEffect,useRef,useState} from 'react';
import {Animated,Platform,Pressable as NativePressable,Text as NativeText,TextInput as NativeTextInput,TouchableOpacity as NativeTouchableOpacity,StyleSheet,type TextStyle,type PressableProps,type TouchableOpacityProps,type TextProps,type TextInputProps,type View,type StyleProp,type ViewStyle} from 'react-native';
import {useAppTheme} from './AppTheme';

const fonts:Record<string,string>={400:'GoogleSansFlex_400Regular',500:'GoogleSansFlex_500Medium',600:'GoogleSansFlex_600SemiBold',700:'GoogleSansFlex_700Bold',800:'GoogleSansFlex_800ExtraBold',900:'GoogleSansFlex_900Black'};
function typography(style:StyleProp<TextStyle>,loaded:boolean):TextStyle|undefined{
  if(!loaded)return undefined;
  const flat=StyleSheet.flatten(style)||{};
  if(flat.fontFamily)return undefined;
  const weight=flat.fontWeight==='bold'?700:flat.fontWeight==='normal'||!flat.fontWeight?400:Number(flat.fontWeight);
  const key=Math.max(400,Math.min(900,Math.round((Number.isFinite(weight)?weight:400)/100)*100));
  return {fontFamily:fonts[key],fontWeight:'normal'};
}
export const Text=forwardRef<React.ComponentRef<typeof NativeText>,TextProps>((props,ref)=>{
  const {palette,fontsReady}=useAppTheme();
  return <NativeText {...props} ref={ref} style={[{color:palette.text},props.style,typography(props.style,fontsReady)]}/>;
});
export const TextInput=forwardRef<React.ComponentRef<typeof NativeTextInput>,TextInputProps>((props,ref)=>{
  const {palette,fontsReady}=useAppTheme();
  return <NativeTextInput placeholderTextColor={palette.muted} selectionColor={palette.primary} {...props} ref={ref} style={[{color:palette.text},props.style,typography(props.style,fontsReady)]}/>;
});
const AnimatedPressable=Animated.createAnimatedComponent(NativePressable);
const AnimatedTouchable=Animated.createAnimatedComponent(NativeTouchableOpacity);
function usePressMotion(disabled?:boolean){
  const {reducedMotion}=useAppTheme();
  const scale=useRef(new Animated.Value(1)).current;
  const animate=(toValue:number)=>{
    if(reducedMotion||disabled){scale.setValue(1);return;}
    Animated.spring(scale,{toValue,useNativeDriver:Platform.OS!=='web',speed:24,bounciness:toValue===1?12:3}).start();
  };
  useEffect(()=>{if(reducedMotion||disabled){scale.stopAnimation();scale.setValue(1);}return()=>scale.stopAnimation();},[reducedMotion,disabled,scale]);
  const motion=(style:TouchableOpacityProps["style"]|StyleProp<ViewStyle>)=>reducedMotion||disabled||StyleSheet.flatten(style as StyleProp<ViewStyle>)?.transform?style:[style,{transform:[{scale}]}];
  return {animate,motion};
}
export const Pressable=forwardRef<React.ComponentRef<typeof View>,PressableProps>((props,ref)=>{
  const {animate,motion}=usePressMotion(props.disabled??false);
  const [pressed,setPressed]=useState(false);
  const style=typeof props.style==='function'?props.style({pressed}):props.style;
  return <AnimatedPressable {...props} ref={ref} style={motion(style) as any} onPressIn={e=>{setPressed(true);animate(.96);props.onPressIn?.(e);}} onPressOut={e=>{setPressed(false);animate(1);props.onPressOut?.(e);}}/>;
});
export const TouchableOpacity=forwardRef<React.ComponentRef<typeof View>,TouchableOpacityProps>((props,ref)=>{
  const {animate,motion}=usePressMotion(props.disabled??false);
  return <AnimatedTouchable {...props} ref={ref} style={motion(props.style) as any} onPressIn={e=>{animate(.96);props.onPressIn?.(e);}} onPressOut={e=>{animate(1);props.onPressOut?.(e);}}/>;
});
/** Animate presentation, never remount a running camera session or change its lifecycle. */
export function useEntrance(key:string|number,enabled=true){
  const {reducedMotion}=useAppTheme();
  const value=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    value.stopAnimation();
    if(!enabled||reducedMotion){value.setValue(1);return;}
    value.setValue(0);
    Animated.spring(value,{toValue:1,speed:16,bounciness:9,useNativeDriver:Platform.OS!=='web'}).start();
    return()=>value.stopAnimation();
  },[key,enabled,reducedMotion,value]);
  return {opacity:value.interpolate({inputRange:[0,1],outputRange:[.72,1],extrapolate:'clamp' as const}),transform:[{translateY:value.interpolate({inputRange:[0,1],outputRange:[14,0]})},{scale:value.interpolate({inputRange:[0,1],outputRange:[.98,1]})}]};
}
