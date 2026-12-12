import { requireOptionalNativeModule, requireNativeView } from 'expo';
import type { KeyboardStickerProps } from './keyboardStickerReceiver';
import type { ComponentType } from 'react';
export const KeyboardStickerReceiver:ComponentType<KeyboardStickerProps>|null =
  requireOptionalNativeModule('InstaxKeyboardSticker') ? requireNativeView<KeyboardStickerProps>('InstaxKeyboardSticker') : null;
