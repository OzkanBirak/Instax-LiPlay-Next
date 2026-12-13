package dev.instax.keyboard

import android.content.Context
import androidx.core.content.ContextCompat
import androidx.core.util.Consumer
import androidx.window.java.layout.WindowInfoTrackerCallbackAdapter
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import androidx.window.layout.WindowLayoutInfo
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/** Reports folds in logical coordinates of the measured content root. */
class FoldObserverView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onFoldChanged by EventDispatcher()
  private var tracker: WindowInfoTrackerCallbackAdapter? = null
  private var latest: WindowLayoutInfo? = null
  private val listener = Consumer<WindowLayoutInfo> { info ->
    latest = info
    publish()
  }

  init {
    addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> post { publish() } }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    val activity = appContext.currentActivity ?: return
    val adapter = WindowInfoTrackerCallbackAdapter(WindowInfoTracker.getOrCreate(activity))
    tracker = adapter
    adapter.addWindowLayoutInfoListener(activity, ContextCompat.getMainExecutor(context), listener)
  }

  override fun onDetachedFromWindow() {
    tracker?.removeWindowLayoutInfoListener(listener)
    tracker = null
    latest = null
    super.onDetachedFromWindow()
  }

  private fun publish() {
    if (!isAttachedToWindow || width <= 0 || height <= 0) return
    val density = resources.displayMetrics.density
    val origin = IntArray(2)
    getLocationInWindow(origin)
    val feature = latest?.displayFeatures?.filterIsInstance<FoldingFeature>()?.firstOrNull {
      it.isSeparating || it.state == FoldingFeature.State.HALF_OPENED || it.orientation == FoldingFeature.Orientation.VERTICAL
    }
    if (feature == null) {
      onFoldChanged(mapOf("present" to false))
      return
    }
    val vertical = feature.orientation == FoldingFeature.Orientation.VERTICAL
    val bounds = feature.bounds
    val start = (if (vertical) bounds.left - origin[0] else bounds.top - origin[1]) / density
    val end = (if (vertical) bounds.right - origin[0] else bounds.bottom - origin[1]) / density
    onFoldChanged(mapOf("present" to true, "fold" to mapOf(
      "axis" to if (vertical) "vertical" else "horizontal",
      "start" to start, "end" to end,
      "width" to width / density, "height" to height / density,
      "halfOpened" to (feature.state == FoldingFeature.State.HALF_OPENED),
      "separating" to feature.isSeparating
    )))
  }
}
