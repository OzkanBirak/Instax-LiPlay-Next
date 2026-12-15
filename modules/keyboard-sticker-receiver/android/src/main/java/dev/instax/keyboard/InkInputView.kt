package dev.instax.keyboard

import android.content.Context
import android.view.MotionEvent
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/** Delivers pressure and batched stylus samples in canonical print coordinates. */
class InkInputView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onInkEvent by EventDispatcher()
  var penOnly = false
  private var pointer = -1
  private var eraser = false

  private fun isPen(event: MotionEvent, index: Int): Boolean =
    event.getToolType(index) == MotionEvent.TOOL_TYPE_STYLUS ||
      event.getToolType(index) == MotionEvent.TOOL_TYPE_ERASER

  private fun sample(x: Float, y: Float, pressure: Float, tilt: Float): Map<String, Any> = mapOf(
    "x" to (x * 600.0 / width.coerceAtLeast(1)).coerceIn(0.0, 600.0),
    "y" to (y * 800.0 / height.coerceAtLeast(1)).coerceIn(0.0, 800.0),
    "pressure" to pressure.toDouble().coerceIn(0.05, 1.0),
    "tilt" to (tilt / (Math.PI / 2)).coerceIn(0.0, 1.0)
  )

  private fun emit(phase: String, points: List<Map<String, Any>> = emptyList()) {
    onInkEvent(mapOf("phase" to phase, "points" to points, "eraser" to eraser))
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    val action = event.actionMasked
    if (action == MotionEvent.ACTION_DOWN) {
      val i = event.actionIndex
      if (penOnly && !isPen(event, i)) return false
      pointer = event.getPointerId(i)
      eraser = event.getToolType(i) == MotionEvent.TOOL_TYPE_ERASER
      parent?.requestDisallowInterceptTouchEvent(true)
      emit("start", listOf(sample(event.getX(i), event.getY(i), if (isPen(event,i)) event.getPressure(i) else 0.5f, if (isPen(event,i)) event.getAxisValue(MotionEvent.AXIS_TILT,i) else 0f)))
      return true
    }
    if (pointer < 0) return false
    if (action == MotionEvent.ACTION_CANCEL) {
      emit("cancel"); pointer = -1; parent?.requestDisallowInterceptTouchEvent(false)
      return true
    }
    val i = event.findPointerIndex(pointer)
    if (i < 0) {
      emit("cancel"); pointer = -1; parent?.requestDisallowInterceptTouchEvent(false)
      return true
    }
    if (action == MotionEvent.ACTION_MOVE) {
      val points = mutableListOf<Map<String, Any>>()
      for (h in 0 until event.historySize) {
        points.add(sample(event.getHistoricalX(i,h), event.getHistoricalY(i,h), if (isPen(event,i)) event.getHistoricalPressure(i,h) else 0.5f, if (isPen(event,i)) event.getHistoricalAxisValue(MotionEvent.AXIS_TILT,i,h) else 0f))
      }
      points.add(sample(event.getX(i), event.getY(i), if (isPen(event,i)) event.getPressure(i) else 0.5f, if (isPen(event,i)) event.getAxisValue(MotionEvent.AXIS_TILT,i) else 0f))
      emit("move", points)
    } else if (action == MotionEvent.ACTION_UP || (action == MotionEvent.ACTION_POINTER_UP && event.actionIndex == i)) {
      emit("end"); pointer = -1; parent?.requestDisallowInterceptTouchEvent(false)
      performClick()
    }
    return true
  }
  override fun performClick(): Boolean { super.performClick(); return true }
  override fun onDetachedFromWindow() {
    if (pointer >= 0) { emit("cancel"); pointer = -1 }
    parent?.requestDisallowInterceptTouchEvent(false)
    super.onDetachedFromWindow()
  }
}
