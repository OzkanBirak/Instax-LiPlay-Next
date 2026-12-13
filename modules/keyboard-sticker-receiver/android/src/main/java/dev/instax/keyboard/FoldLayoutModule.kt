package dev.instax.keyboard

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FoldLayoutModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InstaxFoldLayout")
    View(FoldObserverView::class) {
      Events("onFoldChanged")
    }
  }
}
