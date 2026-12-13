import React from 'react';
import type {SliderProps} from '@react-native-community/slider';
export default function AnnotationSlider({accessibilityLabel,minimumValue=0,maximumValue=1,step=0.01,value=0,onValueChange,disabled}:SliderProps){
 return <input type="range" aria-label={accessibilityLabel} min={minimumValue} max={maximumValue} step={step} value={value} disabled={disabled} onChange={e=>onValueChange?.(Number(e.currentTarget.value))} style={{display:'block',width:'100%',height:44,accentColor:'#FFFF1E',margin:0}}/>;
}
