package com.justin2119.phonebridge_mobile

import android.os.Handler
import android.os.Looper
import android.util.Log
import io.flutter.plugin.common.EventChannel

/** Hands encoder output from the codec thread to the Flutter EventChannel on the main thread. */
object ScreenBridge {
    @Volatile
    var sink: EventChannel.EventSink? = null

    private val main = Handler(Looper.getMainLooper())

    fun emitFrame(keyframe: Boolean, timestampUs: Long, data: ByteArray) {
        main.post {
            // A closed or replaced sink must not throw on the main thread and take the app down.
            try {
                sink?.success(mapOf("keyframe" to keyframe, "timestampUs" to timestampUs, "data" to data))
            } catch (e: Exception) {
                Log.w(TAG, "Frame delivery failed", e)
            }
        }
    }

    fun emitError(message: String) {
        main.post {
            try {
                sink?.error("capture_failed", message, null)
            } catch (e: Exception) {
                Log.w(TAG, "Error delivery failed", e)
            }
        }
    }

    private const val TAG = "PhoneBridgeBridge"
}
