package dev.instax.keyboard

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class KeyboardStickerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InstaxKeyboardSticker")
    View(KeyboardStickerView::class) {
      Events("onStickerReceived", "onStickerError")
      Prop("accepting") { view: KeyboardStickerView, accepting: Boolean ->
        view.accepting = accepting
      }
    }
  }
}
