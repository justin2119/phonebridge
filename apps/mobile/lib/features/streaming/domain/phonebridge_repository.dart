import '../../pairing/domain/pairing_payload.dart';
import 'stream_models.dart';

/// Port for the streaming session. Implemented in the data layer.
abstract interface class PhoneBridgeRepository {
  /// Opens the socket, sends hello and pair, and completes once the desktop answers pair_ok.
  Future<void> connect(PairingPayload payload);

  /// Requests screen capture consent, starts the encoder, and sends stream_start.
  Future<StreamInfo> startCasting();

  Future<void> stopCasting();

  Future<void> disconnect();

  Stream<StreamStats> get stats;

  /// Emits a reason when the desktop or the capture pipeline goes away mid-session.
  Stream<String> get connectionLost;
}
