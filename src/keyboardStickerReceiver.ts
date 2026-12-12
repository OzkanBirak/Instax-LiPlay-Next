import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';
import type { StickerInput } from './stickerModel';
export type KeyboardFrame=StickerInput&{timeMs:number};
export type KeyboardStickerProps=ViewProps&{accepting:boolean;onStickerReceived:(e:{nativeEvent:{frames:KeyboardFrame[];animated:boolean}})=>void;onStickerError:(e:{nativeEvent:{message:string}})=>void};
export const KeyboardStickerReceiver:ComponentType<KeyboardStickerProps>|null=null;
