package com.justin2119.phonebridge_mobile

import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.projection.MediaProjection
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Surface

/**
 * Mirrors the projected display into a MediaCodec H.264 encoder that uses a Surface as input.
 * Output is Annex B. Keyframes are prefixed with the codec config (SPS and PPS) so a decoder can start at any keyframe.
 *
 * Start order: configure the encoder, create its input Surface, start the encoder, then create the
 * VirtualDisplay that renders into that Surface. The VirtualDisplay must not exist before the encoder is started.
 *
 * Rotation: when the phone rotates or the system resets the mirrored display, the VirtualDisplay can stop.
 * The encoder and its input Surface stay alive, so only the VirtualDisplay is re-attached to the same Surface.
 * The TCP connection is never touched here. Every frame and every release is guarded so one bad call cannot
 * end the encoder thread.
 */
class ScreenEncoder(private val config: CaptureConfig, private val projection: MediaProjection) {
    @Volatile
    private var running = false
    private var codec: MediaCodec? = null
    private var inputSurface: Surface? = null
    private var display: VirtualDisplay? = null
    private var thread: Thread? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    // Bumped whenever the VirtualDisplay is replaced, so callbacks from an older display are ignored.
    @Volatile
    private var generation = 0

    private val displayCallback = object : VirtualDisplay.Callback() {
        override fun onStopped() {
            // Read the generation on the callback thread, then act on the main thread.
            val gen = generation
            mainHandler.post { onDisplayStopped(gen) }
        }
    }

    fun start() {
        val (encoder, surface) = openEncoder()
        codec = encoder
        inputSurface = surface
        try {
            display = createDisplay(surface)
        } catch (e: Exception) {
            releaseResources()
            throw IllegalStateException(
                "VirtualDisplay failed at ${config.width}x${config.height}@${config.dpi}dpi: ${e.javaClass.simpleName}: ${e.message}",
                e,
            )
        }
        running = true
        thread = Thread(Runnable { drainLoop() }, "phonebridge-encoder").also { it.start() }
    }

    private fun createDisplay(surface: Surface): VirtualDisplay {
        generation += 1
        return projection.createVirtualDisplay(
            "PhoneBridge",
            config.width,
            config.height,
            config.dpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            surface,
            displayCallback,
            mainHandler,
        )
    }

    /** Called when the system stops the VirtualDisplay, for example during a rotation. Re-attaches it to the live encoder. */
    private fun onDisplayStopped(gen: Int) {
        if (!running || gen != generation) return
        Log.w(TAG, "VirtualDisplay stopped (rotation or display reset). Re-attaching to the encoder surface.")
        reattachDisplay()
    }

    private fun reattachDisplay() {
        if (!running) return
        val surface = inputSurface ?: return
        // Bump the generation first so the old display's stop callback is ignored.
        generation += 1
        try {
            display?.release()
        } catch (e: Exception) {
            Log.w(TAG, "Releasing the old VirtualDisplay failed", e)
        }
        display = null
        try {
            display = createDisplay(surface)
        } catch (e: Exception) {
            Log.e(TAG, "Could not re-attach the VirtualDisplay", e)
            ScreenBridge.emitError("Screen capture lost after rotation (${e.javaClass.simpleName}): ${e.message}")
        }
    }

    /**
     * Tries the Baseline CBR profile first, then a plain AVC configuration that every hardware encoder
     * supports. Each failed attempt releases its codec so nothing leaks between attempts.
     */
    private fun openEncoder(): Pair<MediaCodec, Surface> {
        var lastError: Exception? = null
        for (strict in listOf(true, false)) {
            val encoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
            try {
                encoder.configure(buildFormat(strict), null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
                val surface = encoder.createInputSurface()
                encoder.start()
                return encoder to surface
            } catch (e: Exception) {
                Log.w(TAG, "Encoder attempt failed (baseline=$strict) at ${config.width}x${config.height}", e)
                lastError = e
                try {
                    encoder.release()
                } catch (releaseError: Exception) {
                    Log.w(TAG, "Releasing a failed encoder threw", releaseError)
                }
            }
        }
        throw IllegalStateException(
            "H.264 encoder rejected ${config.width}x${config.height} at ${config.bitrate} bps: " +
                "${lastError?.javaClass?.simpleName}: ${lastError?.message}",
            lastError,
        )
    }

    private fun buildFormat(strict: Boolean): MediaFormat {
        return MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, config.width, config.height).apply {
            setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
            setInteger(MediaFormat.KEY_BIT_RATE, config.bitrate)
            setInteger(MediaFormat.KEY_FRAME_RATE, config.fps)
            // Ask the encoder to run at the target fps instead of letting it pick a lower rate under load.
            setInteger(MediaFormat.KEY_OPERATING_RATE, config.fps)
            // Priority 0 means real time. The encoder favors latency and frame rate over compression efficiency.
            setInteger(MediaFormat.KEY_PRIORITY, 0)
            // A keyframe every 2 seconds. Every-frame keyframes waste bits and make the picture soft at 10 to 15 Mbps.
            setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2)
            // Level 4.2 covers 1920-pixel-wide frames. The desktop decoder is configured for the same level.
            setInteger(MediaFormat.KEY_LEVEL, MediaCodecInfo.CodecProfileLevel.AVCLevel42)
            if (strict) {
                setInteger(MediaFormat.KEY_PROFILE, MediaCodecInfo.CodecProfileLevel.AVCProfileBaseline)
                setInteger(MediaFormat.KEY_BITRATE_MODE, MediaCodecInfo.EncoderCapabilities.BITRATE_MODE_CBR)
            }
        }
    }

    private fun drainLoop() {
        val encoder = codec ?: return
        val info = MediaCodec.BufferInfo()
        var codecConfig: ByteArray? = null
        try {
            while (running) {
                val index = try {
                    encoder.dequeueOutputBuffer(info, 10_000L)
                } catch (e: IllegalStateException) {
                    if (!running) break
                    Log.w(TAG, "dequeueOutputBuffer failed, retrying", e)
                    Thread.sleep(5)
                    continue
                }
                // Negative values are INFO_TRY_AGAIN_LATER and format or buffer change notices.
                if (index < 0) continue
                try {
                    val buffer = encoder.getOutputBuffer(index)
                    if (buffer != null && info.size > 0) {
                        buffer.position(info.offset)
                        buffer.limit(info.offset + info.size)
                        val bytes = ByteArray(info.size)
                        buffer.get(bytes)
                        if ((info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0) {
                            codecConfig = bytes
                        } else {
                            val keyframe = (info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0
                            val spsPps = codecConfig
                            val payload = if (keyframe && spsPps != null) spsPps + bytes else bytes
                            ScreenBridge.emitFrame(keyframe, info.presentationTimeUs, payload)
                        }
                    }
                } catch (e: Exception) {
                    // A single bad frame is dropped. The loop keeps running and the connection stays open.
                    Log.w(TAG, "Dropped one encoded frame", e)
                } finally {
                    try {
                        encoder.releaseOutputBuffer(index, false)
                    } catch (e: IllegalStateException) {
                        Log.w(TAG, "releaseOutputBuffer failed", e)
                    }
                }
            }
        } catch (e: InterruptedException) {
            Thread.currentThread().interrupt()
        } catch (e: Throwable) {
            Log.e(TAG, "Encoder loop stopped unexpectedly", e)
            if (running) ScreenBridge.emitError("Encoder stopped (${e.javaClass.simpleName}): ${e.message}")
        }
    }

    fun stop() {
        running = false
        thread?.let {
            try {
                it.join(3000)
            } catch (e: InterruptedException) {
                Thread.currentThread().interrupt()
            }
        }
        thread = null
        releaseResources()
    }

    private fun releaseResources() {
        // Invalidate any pending display callbacks before tearing the display down.
        generation += 1
        try {
            display?.release()
        } catch (e: Exception) {
            Log.w(TAG, "Releasing the VirtualDisplay failed", e)
        }
        display = null
        codec?.let {
            try {
                it.stop()
            } catch (e: IllegalStateException) {
                // Already stopped.
            }
            try {
                it.release()
            } catch (e: Exception) {
                Log.w(TAG, "Releasing the codec failed", e)
            }
        }
        codec = null
        inputSurface?.release()
        inputSurface = null
    }

    companion object {
        private const val TAG = "PhoneBridgeEncoder"
    }
}
