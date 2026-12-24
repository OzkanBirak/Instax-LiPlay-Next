package dev.instax.keyboard

import android.content.Context
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputConnectionWrapper
import android.view.inputmethod.InputContentInfo
import androidx.annotation.RequiresApi
import androidx.core.view.ContentInfoCompat
import androidx.core.view.ViewCompat
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import androidx.core.view.inputmethod.EditorInfoCompat
import androidx.core.view.inputmethod.InputConnectionCompat
import androidx.core.view.inputmethod.InputContentInfoCompat
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/** Only the explicitly focused import field accepts IME images. */
class KeyboardStickerView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout: Boolean = true
  private val onStickerReceived by EventDispatcher()
  private val onStickerError by EventDispatcher()
  private val busy = AtomicBoolean(false)
  private val cache = File(context.cacheDir, "ime-stickers/" + UUID.randomUUID())
  @Volatile private var generation = 0
  @Volatile var accepting = true
  private val imageTypes = arrayOf("image/png", "image/webp", "image/gif", "image/jpeg", "image/*")
  private val mainHandler = Handler(Looper.getMainLooper())

  // Retain the platform permission through the worker copy and release it
  // deterministically, even if the receiver leaves the screen during import.
  @RequiresApi(25)
  private fun platformConnection(connection: InputConnection): InputConnection =
    object : InputConnectionWrapper(connection, false) {
      override fun commitContent(inputContentInfo: InputContentInfo, flags: Int, opts: Bundle?): Boolean {
        val info = InputContentInfoCompat.wrap(inputContentInfo) ?: return false
        return receive(info, flags)
      }
    }

  private val editor = object : EditText(context) {
    override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? {
      val connection = super.onCreateInputConnection(outAttrs) ?: return null
      if (!accepting) return connection
      EditorInfoCompat.setContentMimeTypes(outAttrs, imageTypes)
      return if (Build.VERSION.SDK_INT >= 25) platformConnection(connection)
      else InputConnectionCompat.createWrapper(this, connection, outAttrs)
    }
  }

  init {
    if (Build.VERSION.SDK_INT < 25) {
      // Android 7.0 keyboards use the AndroidX private-command protocol.
      ViewCompat.setOnReceiveContentListener(editor, imageTypes) { _, payload ->
        val clip = payload.clip
        val uri = if (clip.itemCount == 1) clip.getItemAt(0).uri else null
        if (payload.source == ContentInfoCompat.SOURCE_INPUT_METHOD && uri != null &&
          receive(InputContentInfoCompat(uri, clip.description, payload.linkUri), 0)) null
        else payload
      }
    }
    editor.hint = "Tap here, then choose a keyboard sticker"
    editor.contentDescription = "Keyboard sticker receiver"
    editor.setSingleLine(true)
    editor.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
    editor.imeOptions = EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING or EditorInfo.IME_FLAG_NO_EXTRACT_UI
    editor.setTextColor(Color.rgb(33, 33, 33))
    editor.setHintTextColor(Color.rgb(85, 85, 85))
    editor.textSize = 14f
    editor.setPadding(16, 0, 16, 0)
    addView(editor, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
  }

  private fun receive(info: InputContentInfoCompat, flags: Int): Boolean {
    if (!accepting || !editor.hasFocus() || !isAttachedToWindow || info.contentUri.scheme != "content" ||
        !info.description.hasMimeType("image/*") || !busy.compareAndSet(false, true)) return false
    var granted = false
    try {
      if (Build.VERSION.SDK_INT >= 25 && flags and InputConnectionCompat.INPUT_CONTENT_GRANT_READ_URI_PERMISSION != 0) {
        info.requestPermission()
        granted = true
      }
    } catch (_: Exception) {
      busy.set(false)
      post { onStickerError(mapOf("message" to "Keyboard did not grant permission to read this image.")) }
      return false
    }
    val lease = granted
    val ticket = generation
    // Never log the URI or use a network fallback. Hold the temporary grant only while copying.
    worker.execute {
      var frames: List<Map<String, Any>>? = null
      var error: String? = null
      var permissionHeld = lease
      try {
        cache.deleteRecursively()
        check(cache.mkdirs()) { "Could not create temporary sticker storage." }
        val input = File(cache, "incoming")
        try {
          context.contentResolver.openInputStream(info.contentUri)?.use { source ->
            input.outputStream().use { sink ->
              val buffer = ByteArray(16384)
              var total = 0
              while (true) {
                val n = source.read(buffer)
                if (n < 0) break
                total += n
                require(total <= MAX_BYTES) { "Sticker exceeds 8 MB." }
                sink.write(buffer, 0, n)
              }
              require(total > 0) { "Keyboard sent an empty image." }
            }
          } ?: error("Keyboard image could not be opened.")
        } finally {
          if (permissionHeld) { try { info.releasePermission() } catch (_: Exception) {} finally { permissionHeld = false } }
        }
        frames = StickerFrames.prepare(input, cache)
        // Original bytes are no longer required after preparation.
        if (frames.none { it["uri"] == android.net.Uri.fromFile(input).toString() }) input.delete()
      } catch (e: Exception) {
        error = if (e is IllegalArgumentException || e is IllegalStateException) e.message?.take(160) else null
        cache.deleteRecursively()
      } finally {
        if (permissionHeld) try { info.releasePermission() } catch (_: Exception) {}
      }
      val prepared = frames
      val message = error ?: "The keyboard image could not be decoded. Try a still PNG or WebP."
      // View.post queues indefinitely on a detached view. Always run the
      // generation check and cleanup, including after modal dismissal.
      val posted = mainHandler.post {
        busy.set(false)
        if (ticket != generation || !isAttachedToWindow) {
          cache.deleteRecursively()
        } else if (prepared != null) {
          accepting = false
          editor.text?.clear()
          (context.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager).hideSoftInputFromWindow(editor.windowToken, 0)
          editor.clearFocus()
          onStickerReceived(mapOf("frames" to prepared, "animated" to (prepared.size > 1)))
        } else {
          onStickerError(mapOf("message" to message))
        }
      }
      if (!posted) { cache.deleteRecursively(); busy.set(false) }
    }
    return true
  }

  override fun onDetachedFromWindow() {
    generation++
    if (!busy.get()) cache.deleteRecursively()
    super.onDetachedFromWindow()
  }

  companion object {
    private const val MAX_BYTES = 8 * 1024 * 1024
    private val worker = Executors.newSingleThreadExecutor()
  }
}
