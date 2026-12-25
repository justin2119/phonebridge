import 'dart:typed_data';

import 'package:equatable/equatable.dart';

enum StreamPhase { idle, connecting, awaitingScreenPermission, streaming, disconnected, error }

class StreamInfo extends Equatable {
  const StreamInfo({required this.width, required this.height, required this.fps});

  final int width;
  final int height;
  final int fps;

  @override
  List<Object?> get props => [width, height, fps];
}

/// One Annex B H.264 access unit from the Android encoder.
class EncodedFrame {
  const EncodedFrame({required this.keyframe, required this.timestampUs, required this.data});

  final bool keyframe;
  final int timestampUs;
  final Uint8List data;
}

class StreamStats extends Equatable {
  const StreamStats({this.fps = 0, this.kbps = 0, this.sentFrames = 0, this.droppedFrames = 0});

  final int fps;
  final int kbps;
  final int sentFrames;
  final int droppedFrames;

  @override
  List<Object?> get props => [fps, kbps, sentFrames, droppedFrames];
}

class CaptureException implements Exception {
  const CaptureException(this.message);

  final String message;

  @override
  String toString() => message;
}
