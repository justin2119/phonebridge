package com.justin2119.phonebridge_mobile

import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.projection.MediaProjection

/**
 * Mirrors the projected display into a MediaCodec H.264 encoder that uses a Surface as input.
 * Output is Annex B. Keyframes are prefixed with the codec config (SPS and PPS) so a decoder can start at any keyframe.
 */
class ScreenEncoder(private val config: CaptureConfig, private val projection: MediaProjection) {
    @Volatile
    private var running = false
    private var codec: MediaCodec? = null
    private var display: VirtualDisplay? = null
    private var thread: Thread? = null

    fun start() {
        val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, config.width, config.height).apply {
            setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
            setInteger(MediaFormat.KEY_BIT_RATE, config.bitrate)
            setInteger(MediaFormat.KEY_FRAME_RATE, config.fps)
            setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
            setInteger(MediaFormat.KEY_PROFILE, MediaCodecInfo.CodecProfileLevel.AVCProfileBaseline)
            setInteger(MediaFormat.KEY_BITRATE_MODE, MediaCodecInfo.EncoderCapabilities.BITRATE_MODE_CBR)
        }
        val encoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
        encoder.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        val surface = encoder.createInputSurface()
        encoder.start()
        codec = encoder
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
        running = true
        thread = Thread(Runnable { drainLoop() }, "phonebridge-encoder").also { it.start() }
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
        codec?.let {
            try {
                it.stop()
            } catch (e: IllegalStateException) {
                // Already stopped.
            }
            it.release()
        }
        codec = null
        display?.release()
        display = null
    }
}
