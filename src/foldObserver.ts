import type {ComponentType} from 'react';
import type {ViewProps} from 'react-native';
import type {FoldInfo} from './adaptiveLayout';
export type FoldObserverProps=ViewProps&{onFoldChanged:(event:{nativeEvent:{present:boolean;fold?:FoldInfo}})=>void};
export const FoldObserver:ComponentType<FoldObserverProps>|null=null;
