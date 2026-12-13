import React from 'react';
import {StyleSheet,type ViewProps} from 'react-native';
import {requireOptionalNativeModule,requireNativeView} from 'expo';
import type {InkEvent} from './printAnnotations';
import Fallback,{type InkSurfaceProps} from './InkSurfaceFallback';
const Native=requireOptionalNativeModule('InstaxInkInput')?requireNativeView<ViewProps&{penOnly:boolean;onInkEvent:(e:{nativeEvent:InkEvent})=>void}>('InstaxInkInput'):null;
export const INK_PEN_ONLY_SUPPORTED=Native!==null;
export default function InkSurface(props:InkSurfaceProps){
 if(!Native)return <Fallback {...props}/>;
 return <Native testID="ink-surface" style={StyleSheet.absoluteFillObject} penOnly={props.penOnly} onInkEvent={e=>props.onInk(e.nativeEvent)}/>;
}
