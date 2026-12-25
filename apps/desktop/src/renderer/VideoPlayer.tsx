import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { VIDEO_CODEC, type StreamInfo } from '@phonebridge/protocol';
import { C, MONO } from './theme';

export type ScaleMode = 'fit' | 'fill' | '100' | '75' | '50';

interface Props {
  stream: StreamInfo | null;
  mode: ScaleMode;
}

function canvasStyle(mode: ScaleMode, width: number, height: number): CSSProperties {
  const base: CSSProperties = { display: 'block', borderRadius: 0 };
  if (mode === 'fill') return { ...base, width: '100%', height: '100%', objectFit: 'cover' };
  if (mode === 'fit') return { ...base, maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' };
  const ratio = mode === '100' ? 1 : mode === '75' ? 0.75 : 0.5;
  return { ...base, width: Math.round(width * ratio), height: Math.round(height * ratio) };
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, fontFamily: MONO, fontSize: 11 }}>
      <span style={{ color: C.dim, letterSpacing: 1 }}>{label}</span>
      <span style={{ color: C.text }}>{value}</span>
    </span>
  );
}

/**
 * Decodes Annex B H.264 frames received over IPC with WebCodecs VideoDecoder and draws each
 * decoded frame onto a canvas. Scale mode only changes CSS, so it never reconfigures the decoder.
 */
export function VideoPlayer({ stream, mode }: Props) {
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
    return (
      <div style={{ padding: 16, fontFamily: MONO, fontSize: 12, color: C.err }}>
        WebCodecs VideoDecoder is not available in this renderer. Video cannot be displayed.
      </div>
    );
  }

  const barStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 20,
    padding: '6px 12px',
    borderBottom: `1px solid ${C.border}`,
    background: C.panel,
    flexWrap: 'wrap',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={barStyle}>
        <Metric label="FPS" value={stats.fps} />
        <Metric label="BITRATE" value={`${stats.kbps} KBPS`} />
        <Metric label="TARGET" value={`${width}x${height} @ ${stream?.fps ?? 0} FPS`} />
        <Metric label="SCALE" value={mode.toUpperCase()} />
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          background: '#000',
          display: 'flex',
          alignItems: mode === 'fit' || mode === 'fill' ? 'center' : 'flex-start',
          justifyContent: 'center',
        }}
      >
        <canvas ref={canvasRef} style={canvasStyle(mode, width, height)} />
      </div>
    </div>
  );
}
