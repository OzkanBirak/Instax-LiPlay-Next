package dev.instax.keyboard

import android.annotation.SuppressLint
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.util.Base64
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID
import java.util.concurrent.atomic.AtomicReference
import kotlin.concurrent.thread

// Only the paired, secure Serial Port Profile used by the Android camera client.
// Permissions are requested by deviceTransport. Revocation rejects the operation.
@SuppressLint("MissingPermission")
class LiPlaySocketModule : Module() {
  private val spp = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
  private val current = AtomicReference<BluetoothSocket?>(null)
  private val adapter get() = appContext.reactContext
    ?.getSystemService(BluetoothManager::class.java)?.adapter

  private fun close(socket: BluetoothSocket) {
    if (current.compareAndSet(socket, null)) runCatching { socket.close() }
  }

  override fun definition() = ModuleDefinition {
    Name("LiPlaySocket")
    Events("data", "closed")
    AsyncFunction("enabled") { adapter?.isEnabled == true }
    AsyncFunction("paired") {
      adapter?.bondedDevices.orEmpty().map {
        mapOf("address" to it.address, "name" to (it.name ?: ""))
      }
    }
    AsyncFunction("connected") {
      current.get()?.takeIf { it.isConnected }?.remoteDevice?.address
    }
    AsyncFunction("connect") Coroutine { address: String, generation: String ->
      val device = requireNotNull(adapter?.bondedDevices?.firstOrNull { it.address == address })
      val socket = device.createRfcommSocketToServiceRecord(spp)
      if (!current.compareAndSet(null, socket)) {
        socket.close()
        error("Camera socket already open")
      }
      try {
        withContext(Dispatchers.IO) { socket.connect() }
        check(current.get() === socket)
        thread(name = "LiPlay RFCOMM", isDaemon = true) {
          try {
            val stream = socket.inputStream
            val buffer = ByteArray(16384)
            while (current.get() === socket) {
              val count = stream.read(buffer)
              if (count < 0) break
              if (count > 0 && current.get() === socket) {
                sendEvent("data", mapOf("generation" to generation,
                  "data" to Base64.encodeToString(buffer, 0, count, Base64.NO_WRAP)))
              }
            }
          } catch (_: java.io.IOException) {
            // Local disconnect also interrupts the blocking read.
          } finally {
            if (current.compareAndSet(socket, null)) {
              runCatching { socket.close() }
              sendEvent("closed", mapOf("generation" to generation, "address" to address))
            }
          }
        }
        true
      } catch (e: Exception) {
        close(socket)
        throw e
      }
    }
    AsyncFunction("write") Coroutine { address: String, hex: String ->
      val socket = requireNotNull(current.get())
      check(socket.remoteDevice.address == address && socket.isConnected)
      require(hex.length in 2..131070 && hex.length % 2 == 0)
      val bytes = ByteArray(hex.length / 2) { i ->
        ((hex[i*2].digitToInt(16) shl 4) or hex[i*2+1].digitToInt(16)).toByte()
      }
      // Do not block the Expo module queue. A timeout must be able to
      // disconnect this socket even if the OS is still waiting on write.
      withContext(Dispatchers.IO) {
        check(current.get() === socket)
        socket.outputStream.write(bytes)
      }
      true
    }
    AsyncFunction("disconnect") { address: String ->
      current.get()?.takeIf { it.remoteDevice.address == address }?.let { close(it) }
      true
    }
    OnDestroy { current.get()?.let { close(it) } }
  }
}
