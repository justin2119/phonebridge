package com.justin2119.phonebridge_mobile

import android.os.Handler
import android.os.Looper
import io.flutter.plugin.common.EventChannel

/** Hands encoder output from the codec thread to the Flutter EventChannel on the main thread. */
object ScreenBridge {
    @Volatile
    var sink: EventChannel.EventSink? = null

    private val main = Handler(Looper.getMainLooper())

    fun emitFrame(keyframe: Boolean, timestampUs: Long, data: ByteArray) {
        main.post {
            sink?.success(mapOf("keyframe" to keyframe, "timestampUs" to timestampUs, "data" to data))
        }
    }

    fun emitError(message: String) {
        main.post { sink?.error("capture_failed", message, null) }
    }
}
