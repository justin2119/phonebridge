import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../features/pairing/domain/pairing_payload.dart';
import '../features/pairing/presentation/pairing_screen.dart';
import '../features/streaming/presentation/streaming_screen.dart';

final routerProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/pair',
    routes: [
      GoRoute(
        path: '/pair',
        builder: (context, state) => const PairingScreen(),
      ),
      GoRoute(
        path: '/stream',
        builder: (context, state) => StreamingScreen(payload: state.extra as PairingPayload),
      ),
    ],
  );
});
