package com.justin2119.phonebridge_mobile

import android.content.Context
import android.util.DisplayMetrics
import android.view.WindowManager
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Capture geometry and encoder settings. The long side is capped at 1280 px so the
 * stream stays within H.264 Baseline level 3.1, which the desktop decoder is configured for.
 */
data class CaptureConfig(val width: Int, val height: Int, val fps: Int, val bitrate: Int, val dpi: Int) {
    companion object {
        const val FPS = 30
        private const val MAX_LONG_SIDE = 1280

        fun compute(context: Context): CaptureConfig {
            val wm = context.getSystemService(WindowManager::class.java)
            val metrics = DisplayMetrics()
            @Suppress("DEPRECATION")
            wm.defaultDisplay.getRealMetrics(metrics)
            val longSide = max(metrics.widthPixels, metrics.heightPixels)
            val scale = min(1f, MAX_LONG_SIDE.toFloat() / longSide)
            val w = evenize(metrics.widthPixels * scale)
            val h = evenize(metrics.heightPixels * scale)
            val bitrate = (w.toLong() * h * FPS / 10).toInt().coerceIn(2_000_000, 8_000_000)
            return CaptureConfig(w, h, FPS, bitrate, metrics.densityDpi)
        }

        private fun evenize(value: Float): Int = max(2, (value.roundToInt() / 2) * 2)
    }
}
