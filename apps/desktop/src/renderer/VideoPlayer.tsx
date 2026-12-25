import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { VIDEO_CODEC, type StreamInfo } from '@phonebridge/protocol';
import { C, SANS } from './theme';

export type ScaleMode = 'fit' | 'fill' | '100' | '75' | '50';

interface Props {
  stream: StreamInfo | null;
  mode: ScaleMode;
  onStats?: (stats: { fps: number; kbps: number }) => void;
}

function canvasStyle(mode: ScaleMode, width: number, height: number): CSSProperties {
  const base: CSSProperties = { display: 'block', borderRadius: 12, background: '#000' };
  if (mode === 'fill') return { ...base, width: '100%', height: '100%', objectFit: 'cover' };
  if (mode === 'fit') return { ...base, maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' };
  const ratio = mode === '100' ? 1 : mode === '75' ? 0.75 : 0.5;
  return { ...base, width: Math.round(width * ratio), height: Math.round(height * ratio) };
}

/**
 * Decodes Annex B H.264 frames received over IPC with WebCodecs VideoDecoder and draws each
 * decoded frame onto a canvas. Scale mode only changes CSS, so the decoder is not reconfigured.
 */
export function VideoPlayer({ stream, mode, onStats }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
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
      onStats?.({ fps: decodedFrames, kbps: Math.round((receivedBytes * 8) / 1000) });
      decodedFrames = 0;
      receivedBytes = 0;
    }, 1000);

    return () => {
      clearInterval(timer);
      unsubscribe();
      if (decoder.state !== 'closed') decoder.close();
    };
    // onStats is intentionally left out so a new callback identity does not reset the decoder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, width, height]);

  if (!active) return null;
  if (unsupported) {
    return <p style={{ color: C.red, fontFamily: SANS }}>WebCodecs VideoDecoder is not available in this renderer.</p>;
  }

  return (
    <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b1220', borderRadius: 12 }}>
      <canvas ref={canvasRef} style={canvasStyle(mode, width, height)} />
    </div>
  );
}
