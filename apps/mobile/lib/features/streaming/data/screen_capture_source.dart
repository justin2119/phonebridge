import 'dart:typed_data';

import 'package:flutter/services.dart';

import '../domain/stream_models.dart';

/// Bridge to the Android side. MethodChannel starts or stops capture. EventChannel delivers encoded frames.
class ScreenCaptureSource {
  static const MethodChannel _methods = MethodChannel('phonebridge/screen');
  static const EventChannel _frames = EventChannel('phonebridge/frames');

  /// Shows the system consent dialog, then starts the foreground service and encoder.
  Future<StreamInfo> startCapture() async {
    try {
      final raw = await _methods.invokeMapMethod<String, dynamic>('startCapture');
      if (raw == null) {
        throw const CaptureException('Screen capture did not start.');
      }
      return StreamInfo(
        width: raw['width'] as int,
        height: raw['height'] as int,
        fps: raw['fps'] as int,
      );
    } on PlatformException catch (e) {
      throw CaptureException(e.message ?? 'Screen capture failed (${e.code}).');
    }
  }

  Future<void> stopCapture() async {
    try {
      await _methods.invokeMethod<void>('stopCapture');
    } on PlatformException {
      // Nothing was running.
    }
  }

  Stream<EncodedFrame> get frames => _frames.receiveBroadcastStream().map(_decode);

  static EncodedFrame _decode(dynamic event) {
    final map = event as Map<dynamic, dynamic>;
    return EncodedFrame(
      keyframe: map['keyframe'] as bool,
      timestampUs: map['timestampUs'] as int,
      data: map['data'] as Uint8List,
    );
  }
}
