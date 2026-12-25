import 'dart:async';

import '../../../core/protocol.dart';
import '../../pairing/domain/pairing_payload.dart';
import '../domain/phonebridge_repository.dart';
import '../domain/stream_models.dart';
import 'protocol_client.dart';
import 'screen_capture_source.dart';

class PhoneBridgeRepositoryImpl implements PhoneBridgeRepository {
  PhoneBridgeRepositoryImpl(this._protocol, this._capture);

  final ProtocolClient _protocol;
  final ScreenCaptureSource _capture;

  final StreamController<StreamStats> _statsController = StreamController<StreamStats>.broadcast();
  final StreamController<String> _lostController = StreamController<String>.broadcast();
  StreamSubscription<EncodedFrame>? _frameSubscription;
  StreamSubscription<String>? _closedSubscription;
  Timer? _statsTimer;

  bool _streamStarted = false;
  bool _awaitingKeyframe = true;
  int _windowFrames = 0;
  int _windowBytes = 0;
  int _totalSent = 0;
  int _totalDropped = 0;

  @override
  Stream<StreamStats> get stats => _statsController.stream;

  @override
  Stream<String> get connectionLost => _lostController.stream;

  @override
  Future<void> connect(PairingPayload payload) async {
    await stopCasting();
    await _closedSubscription?.cancel();
    _closedSubscription = null;
    await _protocol.connect(payload);
    _closedSubscription = _protocol.closed.listen((reason) {
      unawaited(stopCasting());
      _lostController.add(reason);
    });
  }

  @override
  Future<StreamInfo> startCasting() async {
    if (!_protocol.isPaired) {
      throw const PairingException('Not connected to your PC.');
    }
    await stopCasting();
    _totalSent = 0;
    _totalDropped = 0;
    _resetWindow();
    _awaitingKeyframe = true;
    // Subscribe before starting the encoder so no early frames are missed. Frames are gated until stream_start is sent.
    _frameSubscription = _capture.frames.listen(
      _onFrame,
      onError: (Object e) {
        unawaited(stopCasting());
        _lostController.add('Screen capture stopped: $e');
      },
    );
    final StreamInfo info;
    try {
      info = await _capture.startCapture();
    } catch (_) {
      await stopCasting();
      rethrow;
    }
    _protocol.sendStreamStart(info);
    _streamStarted = true;
    _statsTimer = Timer.periodic(const Duration(seconds: 1), (_) => _publishStats());
    return info;
  }

  @override
  Future<void> stopCasting() async {
    _statsTimer?.cancel();
    _statsTimer = null;
    _streamStarted = false;
    final wasCapturing = _frameSubscription != null;
    final subscription = _frameSubscription;
    _frameSubscription = null;
    await subscription?.cancel();
    if (wasCapturing) {
      await _capture.stopCapture();
    }
  }

  @override
  Future<void> disconnect() async {
    await _closedSubscription?.cancel();
    _closedSubscription = null;
    await _protocol.close();
  }

  void _onFrame(EncodedFrame frame) {
    if (!_streamStarted) return;
    // A decoder can only resume at a keyframe, so after any drop we wait for the next one.
    if (_awaitingKeyframe && !frame.keyframe) {
      _countDrop();
      return;
    }
    if (_protocol.isCongested && !frame.keyframe) {
      _awaitingKeyframe = true;
      _countDrop();
      return;
    }
    _awaitingKeyframe = false;
    _protocol.writeFrame(frame);
    _totalSent++;
    _windowFrames++;
    _windowBytes += frame.data.length + kFrameHeaderBytes;
  }

  void _countDrop() {
    _totalDropped++;
  }

  void _publishStats() {
    _statsController.add(
      StreamStats(
        fps: _windowFrames,
        kbps: (_windowBytes * 8 / 1000).round(),
        sentFrames: _totalSent,
        droppedFrames: _totalDropped,
      ),
    );
    _resetWindow();
  }

  void _resetWindow() {
    _windowFrames = 0;
    _windowBytes = 0;
  }
}
