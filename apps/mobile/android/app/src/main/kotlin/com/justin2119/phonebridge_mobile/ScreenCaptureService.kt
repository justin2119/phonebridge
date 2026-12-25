package com.justin2119.phonebridge_mobile

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log

/**
 * Foreground service that owns the MediaProjection and the encoder.
 * Android 14 requires the mediaProjection foreground type to be active before the projection is created.
 */
class ScreenCaptureService : Service() {
    private var projection: MediaProjection? = null
    private var encoder: ScreenEncoder? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> startCapture(intent)
            ACTION_STOP -> stopCapture()
        }
        return START_NOT_STICKY
    }

    private fun startCapture(intent: Intent) {
        if (encoder != null) return
        startAsForeground()

        val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
        @Suppress("DEPRECATION")
        val data: Intent? = intent.getParcelableExtra(EXTRA_DATA)
        if (resultCode != Activity.RESULT_OK || data == null) {
            ScreenBridge.emitError("Screen capture permission is missing.")
            stopCapture()
            return
        }
        val requested = CaptureConfig(
            width = intent.getIntExtra(EXTRA_WIDTH, 0),
            height = intent.getIntExtra(EXTRA_HEIGHT, 0),
            fps = intent.getIntExtra(EXTRA_FPS, CaptureConfig.FPS),
            bitrate = intent.getIntExtra(EXTRA_BITRATE, 4_000_000),
            dpi = intent.getIntExtra(EXTRA_DPI, 320),
        )
        try {
            val manager: MediaProjectionManager = getSystemService(MediaProjectionManager::class.java)
                ?: throw IllegalStateException("MediaProjectionManager is unavailable on this device.")
            val mediaProjection: MediaProjection = manager.getMediaProjection(resultCode, data)
                ?: throw IllegalStateException("The system did not return a MediaProjection.")
            mediaProjection.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() {
                    stopCapture()
                }
            }, Handler(Looper.getMainLooper()))
            projection = mediaProjection

            // Try the requested size first. If the device encoder rejects it, retry at 720p.
            val candidates = listOf(
                requested,
                CaptureConfig.compute(this, CaptureConfig.FALLBACK_MAX_LONG_SIDE),
            ).distinct()
            var started: ScreenEncoder? = null
            var lastError: Exception? = null
            for (candidate in candidates) {
                try {
                    started = ScreenEncoder(candidate, mediaProjection).also { it.start() }
                    break
                } catch (e: Exception) {
                    Log.w(TAG, "Capture failed at ${candidate.width}x${candidate.height}", e)
                    lastError = e
                }
            }
            encoder = started ?: throw (lastError ?: IllegalStateException("Encoder did not start."))
            isRunning = true
        } catch (e: Exception) {
            Log.e(TAG, "Screen capture start failed", e)
            ScreenBridge.emitError("Could not start screen capture (${e.javaClass.simpleName}): ${e.message}")
            stopCapture()
        }
    }

    private fun stopCapture() {
        encoder?.stop()
        encoder = null
        val mediaProjection = projection
        projection = null
        mediaProjection?.stop()
        isRunning = false
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        if (encoder != null || projection != null) stopCapture()
        super.onDestroy()
    }

    private fun startAsForeground() {
        val channelId = "phonebridge_capture"
        val manager: NotificationManager = getSystemService(NotificationManager::class.java)
            ?: throw IllegalStateException("NotificationManager is unavailable on this device.")
        manager.createNotificationChannel(
            NotificationChannel(channelId, "Screen sharing", NotificationManager.IMPORTANCE_LOW)
        )
        val notification = Notification.Builder(this, channelId)
            .setContentTitle("PhoneBridge is sharing your screen")
            .setContentText("Tap Stop in the app to end the session.")
            .setSmallIcon(android.R.drawable.ic_menu_camera)
            .setOngoing(true)
            .build()
        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
    }

    companion object {
        private const val TAG = "PhoneBridgeService"
        const val ACTION_START = "com.justin2119.phonebridge_mobile.action.START"
        const val ACTION_STOP = "com.justin2119.phonebridge_mobile.action.STOP"
        const val EXTRA_RESULT_CODE = "resultCode"
        const val EXTRA_DATA = "data"
        const val EXTRA_WIDTH = "width"
        const val EXTRA_HEIGHT = "height"
        const val EXTRA_FPS = "fps"
        const val EXTRA_BITRATE = "bitrate"
        const val EXTRA_DPI = "dpi"
        private const val NOTIFICATION_ID = 4101

        @Volatile
        var isRunning = false
    }
}
