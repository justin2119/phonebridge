import '../../pairing/domain/pairing_payload.dart';
import 'phonebridge_repository.dart';
import 'stream_models.dart';

class ConnectToDesktop {
  const ConnectToDesktop(this._repository);

  final PhoneBridgeRepository _repository;

  Future<void> call(PairingPayload payload) {
    if (payload.isExpired()) {
      throw const PairingException('This pairing code has expired. Refresh the QR code on your PC.');
    }
    return _repository.connect(payload);
  }
}

class StartCasting {
  const StartCasting(this._repository);

  final PhoneBridgeRepository _repository;

  Future<StreamInfo> call() => _repository.startCasting();
}

class StopSession {
  const StopSession(this._repository);

  final PhoneBridgeRepository _repository;

  Future<void> call() async {
    await _repository.stopCasting();
    await _repository.disconnect();
  }
}
