import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/streaming/data/phonebridge_repository_impl.dart';
import '../features/streaming/data/protocol_client.dart';
import '../features/streaming/data/screen_capture_source.dart';
import '../features/streaming/domain/phonebridge_repository.dart';

final protocolClientProvider = Provider<ProtocolClient>((ref) {
  final client = ProtocolClient();
  ref.onDispose(() => client.close());
  return client;
});

final screenCaptureSourceProvider = Provider<ScreenCaptureSource>((ref) => ScreenCaptureSource());

final phoneBridgeRepositoryProvider = Provider<PhoneBridgeRepository>((ref) {
  return PhoneBridgeRepositoryImpl(
    ref.watch(protocolClientProvider),
    ref.watch(screenCaptureSourceProvider),
  );
});
