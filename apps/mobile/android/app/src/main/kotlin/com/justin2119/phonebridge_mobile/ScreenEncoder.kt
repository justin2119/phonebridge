package com.justin2119.phonebridge_mobile

import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.projection.MediaProjection
import android.util.Log
import android.view.Surface

/**
 * Mirrors the projected display into a MediaCodec H.264 encoder that uses a Surface as input.
 * Output is Annex B. Keyframes are prefixed with the codec config (SPS and PPS) so a decoder can start at any keyframe.
 *
 * Start order: configure the encoder, create its input Surface, start the encoder, then create the
 * VirtualDisplay that renders into that Surface. The VirtualDisplay must not exist before the encoder is started.
 */
class ScreenEncoder(private val config: CaptureConfig, private val projection: MediaProjection) {
    @Volatile
    private var running = false
    private var codec: MediaCodec? = null
    private var inputSurface: Surface? = null
    private var display: VirtualDisplay? = null
    private var thread: Thread? = null

    fun start() {
        val (encoder, surface) = openEncoder()
        codec = encoder
        inputSurface = surface
        try {
            display = projection.createVirtualDisplay(
                "PhoneBridge",
                config.width,
                config.height,
                config.dpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                surface,
                null,
                null,
            )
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
                encoder.release()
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
            setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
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
        while (running) {
            val index = try {
                encoder.dequeueOutputBuffer(info, 10_000L)
            } catch (e: IllegalStateException) {
                break
            }
            // Negative values are INFO_TRY_AGAIN_LATER and format or buffer change notices.
            if (index < 0) continue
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
            encoder.releaseOutputBuffer(index, false)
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
        display?.release()
        display = null
        codec?.let {
            try {
                it.stop()
            } catch (e: IllegalStateException) {
                // Already stopped.
            }
            it.release()
        }
        codec = null
        inputSurface?.release()
        inputSurface = null
    }

    companion object {
        private const val TAG = "PhoneBridgeEncoder"
    }
}
