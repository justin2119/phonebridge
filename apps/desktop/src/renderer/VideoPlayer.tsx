import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { StreamInfo } from '@phonebridge/protocol';
import { C, SANS } from './theme';
import type { ScaleMode, Smoothing } from './settings';

export interface FrameSize {
  width: number;
  height: number;
}

interface Props {
  stream: StreamInfo | null;
  scale: ScaleMode;
  codec: string;
  hardwareAcceleration: boolean;
  smoothing: Smoothing;
  pixelated: boolean;
  /** When true (fullscreen or landscape), the picture covers the whole box edge to edge with no black bars. */
  fillViewport?: boolean;
  onStats?: (stats: { fps: number; kbps: number }) => void;
  onFrameSize?: (size: FrameSize) => void;
}

// Fill modes pin the canvas to its wrapper with absolute positioning. This does not depend on percentage
// heights resolving through the flex wrapper, which collapsed the canvas to 0px and showed black.
const FILL_CANVAS: CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  display: 'block',
  background: '#000',
  objectFit: 'cover',
  borderRadius: 0,
};

function canvasStyle(mode: ScaleMode, size: FrameSize, pixelated: boolean, fillViewport: boolean): CSSProperties {
  const base: CSSProperties = {
    display: 'block',
    background: '#000',
    borderRadius: 12,
    imageRendering: pixelated ? 'pixelated' : 'auto',
  };
  const imageRendering = pixelated ? 'pixelated' : 'auto';
  // Fullscreen or landscape: stretch to the full box with no margins. cover keeps the aspect ratio and
  // crops the overflow, so there are no black bars.
  if (fillViewport) return { ...FILL_CANVAS, imageRendering, objectPosition: 'center' };
  // Remplir: the canvas covers the whole wrapper with no gray margin. The crop is anchored to the bottom
  // so the phone's bottom navigation bar stays visible and the cut happens at the top instead.
  if (mode === 'fill') return { ...FILL_CANVAS, imageRendering, objectPosition: 'center bottom' };
  // Auto width and height with max constraints keeps the aspect ratio, so the picture is never distorted.
  if (mode === 'fit') return { ...base, maxWidth: '100%', maxHeight: '100%' };
  const ratio = mode === '100' ? 1 : mode === '75' ? 0.75 : 0.5;
  return { ...base, width: Math.round(size.width * ratio), height: Math.round(size.height * ratio) };
}

/**
 * Decodes Annex B H.264 frames from IPC with WebCodecs and draws them to a canvas.
 * When the phone rotates, the decoded frame size changes; the canvas follows it so the picture keeps its aspect.
 */
export function VideoPlayer({ stream, scale, codec, hardwareAcceleration, smoothing, pixelated, fillViewport = false, onStats, onFrameSize }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [size, setSize] = useState<FrameSize>({ width: stream?.width ?? 0, height: stream?.height ?? 0 });

  // Read through a ref so changing these never recreates the decoder.
  const latest = useRef({ smoothing, onStats, onFrameSize });
  latest.current = { smoothing, onStats, onFrameSize };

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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = width;
    canvas.height = height;
    setSize({ width, height });
    latest.current.onFrameSize?.({ width, height });

    let curW = width;
    let curH = height;
    let decodedFrames = 0;
    let receivedBytes = 0;
    let started = false;

    const decoder = new VideoDecoder({
      output: (frame) => {
        const fw = frame.displayWidth;
        const fh = frame.displayHeight;
        if (fw !== curW || fh !== curH) {
          curW = fw;
          curH = fh;
          canvas.width = fw;
          canvas.height = fh;
          const next = { width: fw, height: fh };
          setSize(next);
          latest.current.onFrameSize?.(next);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = latest.current.smoothing;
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
        codec,
        codedWidth: width,
        codedHeight: height,
        optimizeForLatency: true,
        hardwareAcceleration: hardwareAcceleration ? 'prefer-hardware' : 'prefer-software',
        avc: { format: 'annexb' },
      } as VideoDecoderConfig);
    } catch (err) {
      console.error('VideoDecoder configure failed:', err);
      setUnsupported(true);
      if (decoder.state !== 'closed') decoder.close();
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
      latest.current.onStats?.({ fps: decodedFrames, kbps: Math.round((receivedBytes * 8) / 1000) });
      decodedFrames = 0;
      receivedBytes = 0;
    }, 1000);

    return () => {
      clearInterval(timer);
      unsubscribe();
      if (decoder.state !== 'closed') decoder.close();
    };
  }, [active, width, height, codec, hardwareAcceleration]);

  if (!active) return null;
  if (unsupported) {
    return <p style={{ color: C.red, fontFamily: SANS }}>WebCodecs VideoDecoder n'est pas disponible dans cette fenêtre.</p>;
  }

  const fill = scale === 'fill' || fillViewport;
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0b1220',
        borderRadius: fill ? 0 : 12,
        overflow: 'hidden',
      }}
    >
      <canvas ref={canvasRef} style={canvasStyle(scale, size, pixelated, fillViewport)} />
    </div>
  );
}
