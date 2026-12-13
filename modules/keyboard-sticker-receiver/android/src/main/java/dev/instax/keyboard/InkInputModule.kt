package dev.instax.keyboard

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class InkInputModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InstaxInkInput")
    View(InkInputView::class) {
      Events("onInkEvent")
      Prop("penOnly") { view: InkInputView, value: Boolean -> view.penOnly = value }
    }
  }
}
