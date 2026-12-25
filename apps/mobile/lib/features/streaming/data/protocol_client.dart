import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import '../../../core/protocol.dart';
import '../../pairing/domain/pairing_payload.dart';
import '../domain/stream_models.dart';

/// TCP client for the desktop StreamServer. Control lines are JSON terminated by newline.
/// After stream_start, each frame is a 13-byte header (length, flags, timestamp) plus payload.
class ProtocolClient {
  Socket? _socket;
  StreamSubscription<List<int>>? _subscription;
  final List<int> _rx = <int>[];
  Completer<Map<String, dynamic>>? _pairReply;
  final StreamController<String> _closedController = StreamController<String>.broadcast();
  int _pendingWrites = 0;
  bool _paired = false;

  Stream<String> get closed => _closedController.stream;
  bool get isPaired => _paired;
  bool get isCongested => _pendingWrites > kMaxPendingFrames;

  Future<void> connect(PairingPayload payload) async {
    await close();
    final Socket socket;
    try {
      socket = await Socket.connect(payload.host, payload.port, timeout: kHandshakeTimeout);
    } on SocketException catch (e) {
      throw PairingException(
        'Could not reach your PC at ${payload.host}:${payload.port}. Make sure both devices are on the same network. (${e.message})',
      );
    } on TimeoutException {
      throw PairingException('Timed out connecting to ${payload.host}:${payload.port}.');
    }
    socket.setOption(SocketOption.tcpNoDelay, true);
    _socket = socket;
    final reply = Completer<Map<String, dynamic>>();
    _pairReply = reply;
    _subscription = socket.listen(
      _onData,
      onError: (Object e) => _fail('Connection error: $e'),
      onDone: () => _fail('Your PC closed the connection.'),
      cancelOnError: true,
    );

    _writeLine({'type': 'hello', 'protocolVersion': kProtocolVersion, 'deviceName': kDeviceName, 'platform': 'android'});
    _writeLine({'type': 'pair', 'token': payload.token});

    final Map<String, dynamic> message;
    try {
      message = await reply.future.timeout(kHandshakeTimeout);
    } on TimeoutException {
      await close();
      throw const PairingException('Your PC did not confirm pairing in time.');
    }
    if (message['type'] == 'pair_rejected') {
      await close();
      throw PairingException(_rejectReason(message['reason'] as String?));
    }
    _paired = true;
  }

  void sendStreamStart(StreamInfo info) {
    _writeLine({
      'type': 'stream_start',
      'codec': kVideoCodec,
      'width': info.width,
      'height': info.height,
      'fps': info.fps,
    });
  }

  void writeFrame(EncodedFrame frame) {
    final socket = _socket;
    if (socket == null || !_paired) return;
    final length = frame.data.length;
    if (length == 0 || length > kMaxFrameBytes) return;

    final packet = Uint8List(kFrameHeaderBytes + length);
    final header = ByteData.sublistView(packet, 0, kFrameHeaderBytes)
      ..setUint32(0, length, Endian.big)
      ..setUint8(4, frame.keyframe ? kFrameFlagKeyframe : 0)
      ..setUint64(5, frame.timestampUs, Endian.big);
    assert(header.lengthInBytes == kFrameHeaderBytes);
    packet.setRange(kFrameHeaderBytes, packet.length, frame.data);

    _pendingWrites++;
    try {
      socket.add(packet);
      unawaited(
        socket.flush().then<void>(
          (_) => _writeDone(),
          onError: (Object e) {
            _writeDone();
            _fail('Write failed: $e');
          },
        ),
      );
    } catch (e) {
      _writeDone();
      _fail('Write failed: $e');
    }
  }

  Future<void> close() async {
    final subscription = _subscription;
    final socket = _socket;
    final pending = _pairReply;
    _subscription = null;
    _socket = null;
    _pairReply = null;
    _paired = false;
    _pendingWrites = 0;
    _rx.clear();
    if (pending != null && !pending.isCompleted) {
      pending.completeError(const PairingException('Disconnected before pairing finished.'));
    }
    await subscription?.cancel();
    if (socket != null) {
      try {
        await socket.close();
      } catch (_) {
        socket.destroy();
      }
    }
  }

  void _writeDone() {
    if (_pendingWrites > 0) _pendingWrites--;
  }

  void _fail(String reason) {
    if (_socket == null) return;
    final wasPaired = _paired;
    unawaited(close());
    if (wasPaired && !_closedController.isClosed) {
      _closedController.add(reason);
    }
  }

  void _onData(List<int> chunk) {
    _rx.addAll(chunk);
    while (true) {
      final newline = _rx.indexOf(0x0a);
      if (newline == -1) break;
      // allowMalformed keeps one bad byte sequence from throwing inside the socket listener, which would drop the session.
      final line = utf8.decode(_rx.sublist(0, newline), allowMalformed: true);
      _rx.removeRange(0, newline + 1);
      _handleLine(line);
      if (_socket == null) return;
    }
    if (_rx.length > 64 * 1024) {
      _fail('Desktop sent an oversized control message.');
    }
  }

  void _handleLine(String line) {
    if (line.trim().isEmpty) return;
    final Object? decoded;
    try {
      decoded = jsonDecode(line);
    } on FormatException {
      return;
    }
    if (decoded is! Map<String, dynamic>) return;
    final type = decoded['type'];
    if (type == 'pair_ok' || type == 'pair_rejected') {
      final reply = _pairReply;
      if (reply != null && !reply.isCompleted) reply.complete(decoded);
    } else if (type == 'stream_stop') {
      _fail('Your PC stopped the session.');
    }
  }

  void _writeLine(Map<String, dynamic> message) {
    final socket = _socket;
    if (socket == null) return;
    try {
      socket.write('${jsonEncode(message)}\n');
    } catch (e) {
      _fail('Write failed: $e');
    }
  }

  static String _rejectReason(String? reason) {
    switch (reason) {
      case 'bad_token':
        return 'Your PC rejected this code. Scan a fresh QR code.';
      case 'expired':
        return 'The code expired. Refresh the QR code on your PC.';
      case 'busy':
        return 'Your PC is already connected to another phone.';
      case 'version_mismatch':
        return 'Protocol version mismatch. Update the PhoneBridge app or the desktop app.';
      default:
        return 'Pairing was rejected by your PC.';
    }
  }
}
