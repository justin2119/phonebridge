# PhoneBridge Architecture

## Overview
PhoneBridge has two applications and one shared protocol package.

- Desktop (Windows, Electron): acts as the receiver. It shows a pairing QR code, accepts a phone connection over the local network, and renders the incoming video stream.
- Mobile (Android, Flutter + Kotlin): acts as the sender. It scans the QR code, connects to the desktop, and captures the screen with MediaProjection, encodes it, and streams it.
- Protocol (packages/protocol): TypeScript definitions for the pairing payload, control messages, and stream metadata, shared by the desktop app and used as the reference for the mobile implementation.

## Connectivity
1. Desktop starts a local WebSocket server (control channel) and a stream listener on a fixed port range.
2. Desktop picks its LAN address. It can run on the Windows Wi-Fi Hotspot (the PC creates the network and the phone joins it) or on any shared local network.
3. Desktop encodes a pairing payload (IP, port, one-time token, protocol version) into a QR code.
4. Phone scans the QR code, joins the same network, and connects using the token.
5. Phone sends stream metadata, then H.264 video frames. Desktop decodes and renders them.

No internet access or cloud service is used.

## Pairing
- Token is random, single-use per session, and expires after a short timeout.
- The desktop accepts only one paired phone at a time by default.
- Protocol version is checked during the handshake.

## Screen capture (Android)
- MediaProjection grants capture consent; the user confirms on the phone.
- Frames are encoded with MediaCodec (H.264) and sent over the socket.
- Foreground service is required on modern Android while capturing.

## Desktop structure (apps/desktop)
- src/main: Electron main process (window, pairing server, network discovery)
- src/preload: safe IPC bridge
- src/renderer: React UI (pairing screen, mirror view)
- src/shared: imports from packages/protocol

## Roadmap
1. Scaffold monorepo and desktop shell (done)
2. Protocol definitions and QR pairing flow on desktop
3. Flutter/Kotlin Android app: QR scan, connect, MediaProjection capture
4. Video streaming and decoding on desktop
5. Input forwarding (optional), reconnection, and hardening

## Open questions
- Codec and decoder choice on Windows (WebCodecs vs. native module)
- Port selection strategy when the Hotspot is active
- Whether to support multiple phones
