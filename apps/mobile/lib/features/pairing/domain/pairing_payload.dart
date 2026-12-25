import 'dart:convert';

import 'package:equatable/equatable.dart';

import '../../../core/protocol.dart';

/// User-facing pairing error.
class PairingException implements Exception {
  const PairingException(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Mirrors PairingPayload in packages/protocol: {v, host, port, token, expiresAt (epoch ms)}.
class PairingPayload extends Equatable {
  const PairingPayload({
    required this.version,
    required this.host,
    required this.port,
    required this.token,
    required this.expiresAt,
  });

  final int version;
  final String host;
  final int port;
  final String token;
  final DateTime expiresAt;

  factory PairingPayload.fromQrText(String raw) {
    const notPairing = PairingException('This QR code is not a PhoneBridge pairing code.');
    final Object? decoded;
    try {
      decoded = jsonDecode(raw);
    } on FormatException {
      throw notPairing;
    }
    if (decoded is! Map<String, dynamic>) {
      throw notPairing;
    }
    final v = decoded['v'];
    final host = decoded['host'];
    final port = decoded['port'];
    final token = decoded['token'];
    final expiresAt = decoded['expiresAt'];
    if (v is! int ||
        host is! String ||
        host.isEmpty ||
        port is! int ||
        token is! String ||
        token.isEmpty ||
        expiresAt is! int) {
      throw const PairingException('The pairing code is incomplete. Refresh the QR code on your PC.');
    }
    if (v != kProtocolVersion) {
      throw PairingException('This code uses protocol version $v. This app supports version $kProtocolVersion.');
    }
    if (port < 1 || port > 65535) {
      throw const PairingException('The pairing code contains an invalid port.');
    }
    return PairingPayload(
      version: v,
      host: host,
      port: port,
      token: token,
      expiresAt: DateTime.fromMillisecondsSinceEpoch(expiresAt, isUtc: true),
    );
  }

  bool isExpired([DateTime? now]) => !(now ?? DateTime.now()).toUtc().isBefore(expiresAt);

  @override
  List<Object?> get props => [version, host, port, token, expiresAt];
}
