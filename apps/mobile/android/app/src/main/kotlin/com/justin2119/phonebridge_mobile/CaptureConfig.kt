package com.justin2119.phonebridge_mobile

import android.content.Context
import android.util.DisplayMetrics
import android.view.WindowManager
import kotlin.math.max
import kotlin.math.min

/**
 * Capture geometry and encoder settings.
 *
 * Width and height are floored to a multiple of 16. Hardware H.264 encoders on many Qualcomm
 * devices (including the Motorola Edge series) reject or fail on sizes that are not macroblock
 * aligned, and the virtual display must use exactly the same size as the encoder surface.
 *
 * Target is 60 FPS. Bitrate is clamped to 10 to 15 Mbps so text and fine detail stay sharp when the
 * picture is scaled up on a large PC monitor. The desktop decoder uses AVC level 4.2 to match.
 */
data class CaptureConfig(val width: Int, val height: Int, val fps: Int, val bitrate: Int, val dpi: Int) {
    companion object {
        const val FPS = 60
        const val DEFAULT_MAX_LONG_SIDE = 1920
        const val FALLBACK_MAX_LONG_SIDE = 1280
        private const val ALIGN = 16
        private const val MIN_BITRATE = 10_000_000
        private const val MAX_BITRATE = 15_000_000

        fun compute(context: Context, maxLongSide: Int = DEFAULT_MAX_LONG_SIDE): CaptureConfig {
            val wm = context.getSystemService(WindowManager::class.java)
                ?: throw IllegalStateException("WindowManager is unavailable on this device.")
            val metrics = DisplayMetrics()
            @Suppress("DEPRECATION")
            wm.defaultDisplay.getRealMetrics(metrics)
            val longSide = max(metrics.widthPixels, metrics.heightPixels).toFloat()
            val scale = min(1f, maxLongSide.toFloat() / longSide)
            val w = align(metrics.widthPixels * scale)
            val h = align(metrics.heightPixels * scale)
            val bitrate = (w.toLong() * h * FPS / 4).toInt().coerceIn(MIN_BITRATE, MAX_BITRATE)
            return CaptureConfig(w, h, FPS, bitrate, metrics.densityDpi)
        }

        private fun align(value: Float): Int = max(ALIGN, (value.toInt() / ALIGN) * ALIGN)
    }
}
