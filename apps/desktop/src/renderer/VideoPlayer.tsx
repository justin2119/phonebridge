import { useEffect, useRef, useState } from 'react';
import { VIDEO_CODEC, type StreamInfo } from '@phonebridge/protocol';

interface Props {
  stream: StreamInfo | null;
}

/**
 * Decodes Annex B H.264 frames received over IPC with WebCodecs VideoDecoder
 * and draws each decoded frame onto a canvas. Shows FPS and received bitrate.
 */
export function VideoPlayer({ stream }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stats, setStats] = useState({ fps: 0, kbps: 0 });
  const [unsupported, setUnsupported] = useState(false);

  const active = stream !== null;
  const width = stream?.width ?? 0;
  const height = stream?.height ?? 0;

  useEffect(() => {
    if (!active || !width || !height) return;
    if (typeof VideoDecoder === 'undefined') {
      setUnsupported(true);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let decodedFrames = 0;
    let receivedBytes = 0;
    let started = false;

    const decoder = new VideoDecoder({
      output: (frame) => {
        ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
        frame.close();
        decodedFrames += 1;
      },
      error: (err) => {
        console.error('VideoDecoder error:', err);
      },
    });
    try {
      decoder.configure({
        codec: VIDEO_CODEC,
        codedWidth: width,
        codedHeight: height,
        optimizeForLatency: true,
        avc: { format: 'annexb' },
      } as VideoDecoderConfig);
    } catch (err) {
      console.error('VideoDecoder configure failed:', err);
      setUnsupported(true);
      return;
    }

    const unsubscribe = window.phonebridge.onFrame((frame) => {
      if (decoder.state !== 'configured') return;
      // Decoding must begin at a keyframe.
      if (!started && !frame.keyframe) return;
      started = true;
      receivedBytes += frame.data.byteLength;
      decoder.decode(
        new EncodedVideoChunk({
          type: frame.keyframe ? 'key' : 'delta',
          timestamp: frame.timestamp,
          data: frame.data,
        }),
      );
    });

    const timer = setInterval(() => {
      setStats({ fps: decodedFrames, kbps: Math.round((receivedBytes * 8) / 1000) });
      decodedFrames = 0;
      receivedBytes = 0;
    }, 1000);

    return () => {
      clearInterval(timer);
      unsubscribe();
      if (decoder.state !== 'closed') decoder.close();
    };
  }, [active, width, height]);

  if (!active) return null;
  if (unsupported) {
    return <p>This renderer does not support the WebCodecs VideoDecoder API, so video cannot be displayed.</p>;
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', maxWidth: 960, background: '#000', borderRadius: 8, display: 'block' }}
      />
      <p style={{ fontFamily: 'monospace' }}>
        FPS: {stats.fps} | Bitrate: {stats.kbps} kbps | Target: {width}x{height} @ {stream?.fps ?? 0} fps
      </p>
    </div>
  );
}
