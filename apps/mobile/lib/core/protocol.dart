// Constants mirrored from packages/protocol/src/index.ts. Keep in sync.

const int kProtocolVersion = 1;
const int kFrameHeaderBytes = 13;
const int kFrameFlagKeyframe = 0x01;
const int kMaxFrameBytes = 8 * 1024 * 1024;
const String kVideoCodec = 'h264';

/// Bounds the handshake and socket connect. The desktop closes idle sockets after 10 seconds.
const Duration kHandshakeTimeout = Duration(seconds: 10);

/// Frames waiting to be flushed to the socket before non-keyframes are dropped.
const int kMaxPendingFrames = 30;

const String kDeviceName = 'Android phone';
