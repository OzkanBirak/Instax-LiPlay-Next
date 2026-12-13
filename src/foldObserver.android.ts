import {requireNativeView,requireOptionalNativeModule} from 'expo';
import type {ComponentType} from 'react';
import type {FoldObserverProps} from './foldObserver';
export const FoldObserver:ComponentType<FoldObserverProps>|null=requireOptionalNativeModule('InstaxFoldLayout')?requireNativeView<FoldObserverProps>('InstaxFoldLayout'):null;
