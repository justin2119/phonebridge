# PhoneBridge Mobile (Android)

Flutter sender app. Clean Architecture with Riverpod and go_router.

## Layout

```
lib/
  app/                 MaterialApp and router
  core/                protocol constants and DI providers
  features/
    pairing/
      domain/          PairingPayload (parsed from QR JSON)
      presentation/    scanner screen and controller
    streaming/
      domain/          models, repository port, use cases
      data/            TCP ProtocolClient, MethodChannel/EventChannel capture source, repository impl
      presentation/    streaming screen and controller
android/app/src/main/kotlin/.../
  MainActivity.kt          MethodChannel phonebridge/screen and EventChannel phonebridge/frames
  ScreenCaptureService.kt  foreground service (mediaProjection type) owning the projection
  ScreenEncoder.kt         VirtualDisplay to MediaCodec H.264 (Baseline) encoder
  ScreenBridge.kt          hands encoded frames to Flutter on the main thread
  CaptureConfig.kt         resolution, FPS, and bitrate selection
```

## Wire protocol

See packages/protocol/src/index.ts. Control messages are newline-delimited JSON: hello, then pair, then the desktop replies pair_ok or pair_rejected. The phone then sends stream_start (JSON). After that every frame is binary: 4-byte big-endian payload length, 1-byte flags (0x01 = keyframe), 8-byte big-endian timestamp in microseconds, then an Annex B H.264 access unit. Keyframes carry SPS and PPS in front.

## One-time Android setup

This repository contains the hand-written Dart and Kotlin sources. The generated Android host project (Gradle wrapper, build files, resources) must be created once:

```bash
cd apps/mobile
flutter create --org com.justin2119 --project-name phonebridge_mobile --platforms=android .
```

Then:
1. In android/app/build.gradle (or build.gradle.kts) set minSdk to 29 or higher. Foreground service types and the notification API require it.
2. Delete test/widget_test.dart if flutter create generated it, since it references the default counter app.
3. Keep the Kotlin and manifest files in this repo. If flutter create overwrote them, restore them from git.

## Run

```bash
flutter pub get
flutter run
```

On the PC, start a session in the PhoneBridge desktop app and scan the QR code. Approve the Android screen capture prompt when asked.

## Status

First implementation. It has not yet been built or run on a device. Known gaps: no auto-reconnect, no input forwarding, a fixed 30 FPS target, and frames are dropped while the socket is congested until the next keyframe.
