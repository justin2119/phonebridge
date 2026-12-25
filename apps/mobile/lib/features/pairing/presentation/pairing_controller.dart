import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../domain/pairing_payload.dart';

class PairingState {
  const PairingState({this.error, this.accepted = false});

  final String? error;
  final bool accepted;
}

final pairingControllerProvider = NotifierProvider<PairingController, PairingState>(PairingController.new);

class PairingController extends Notifier<PairingState> {
  @override
  PairingState build() => const PairingState();

  /// Returns the payload when a valid, unexpired code is scanned for the first time.
  PairingPayload? onScanned(String raw) {
    if (state.accepted) return null;
    final PairingPayload payload;
    try {
      payload = PairingPayload.fromQrText(raw);
    } on PairingException catch (e) {
      _setError(e.message);
      return null;
    }
    if (payload.isExpired()) {
      _setError('This code has expired. Refresh the QR code on your PC.');
      return null;
    }
    state = const PairingState(accepted: true);
    return payload;
  }

  void reset() {
    state = const PairingState();
  }

  void _setError(String message) {
    if (state.error != message) {
      state = PairingState(error: message);
    }
  }
}
