package com.justin2119.phonebridge_mobile

import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel

/**
 * Channels:
 *  phonebridge/screen  MethodChannel: startCapture (shows consent, starts service), stopCapture
 *  phonebridge/frames  EventChannel: encoded frames as {keyframe, timestampUs, data}
 */
class MainActivity : FlutterActivity() {
    private var pendingCapture: MethodChannel.Result? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val messenger = flutterEngine.dartExecutor.binaryMessenger

        MethodChannel(messenger, SCREEN_CHANNEL).setMethodCallHandler { call, result ->
            when (call.method) {
                "startCapture" -> requestCapture(result)
                "stopCapture" -> {
                    if (ScreenCaptureService.isRunning) {
                        startService(
                            Intent(this, ScreenCaptureService::class.java)
                                .setAction(ScreenCaptureService.ACTION_STOP)
                        )
                    }
                    result.success(null)
                }
                else -> result.notImplemented()
            }
        }

        EventChannel(messenger, FRAME_CHANNEL).setStreamHandler(object : EventChannel.StreamHandler {
            override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {
                ScreenBridge.sink = events
            }

            override fun onCancel(arguments: Any?) {
                ScreenBridge.sink = null
            }
        })
    }

    private fun requestCapture(result: MethodChannel.Result) {
        if (pendingCapture != null) {
            result.error("busy", "A capture request is already in progress.", null)
            return
        }
        pendingCapture = result
        val manager = getSystemService(MediaProjectionManager::class.java)
        @Suppress("DEPRECATION")
        startActivityForResult(manager.createScreenCaptureIntent(), REQUEST_CAPTURE)
    }

    @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_CAPTURE) return
        val result = pendingCapture ?: return
        pendingCapture = null

        if (resultCode != Activity.RESULT_OK || data == null) {
            result.error("denied", "Screen capture permission was denied on this phone.", null)
            return
        }
        val config = CaptureConfig.compute(this)
        val intent = Intent(this, ScreenCaptureService::class.java).apply {
            action = ScreenCaptureService.ACTION_START
            putExtra(ScreenCaptureService.EXTRA_RESULT_CODE, resultCode)
            putExtra(ScreenCaptureService.EXTRA_DATA, data)
            putExtra(ScreenCaptureService.EXTRA_WIDTH, config.width)
            putExtra(ScreenCaptureService.EXTRA_HEIGHT, config.height)
            putExtra(ScreenCaptureService.EXTRA_FPS, config.fps)
            putExtra(ScreenCaptureService.EXTRA_BITRATE, config.bitrate)
            putExtra(ScreenCaptureService.EXTRA_DPI, config.dpi)
        }
        startForegroundService(intent)
        result.success(mapOf("width" to config.width, "height" to config.height, "fps" to config.fps))
    }

    companion object {
        private const val SCREEN_CHANNEL = "phonebridge/screen"
        private const val FRAME_CHANNEL = "phonebridge/frames"
        private const val REQUEST_CAPTURE = 4101
    }
}
