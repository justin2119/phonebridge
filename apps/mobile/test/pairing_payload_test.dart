import 'package:flutter_test/flutter_test.dart';
import 'package:phonebridge_mobile/features/pairing/domain/pairing_payload.dart';

void main() {
  test('parses a valid pairing payload', () {
    final expires = DateTime.now().add(const Duration(minutes: 2)).millisecondsSinceEpoch;
    final payload = PairingPayload.fromQrText(
      '{"v":1,"host":"192.168.137.1","port":47800,"token":"abc","expiresAt":$expires}',
    );
    expect(payload.host, '192.168.137.1');
    expect(payload.port, 47800);
    expect(payload.isExpired(), isFalse);
  });

  test('rejects text that is not a PhoneBridge code', () {
    expect(() => PairingPayload.fromQrText('hello'), throwsA(isA<PairingException>()));
  });
}
