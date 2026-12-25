import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/providers.dart';
import '../../pairing/domain/pairing_payload.dart';
import '../domain/phonebridge_repository.dart';
import '../domain/stream_models.dart';
import '../domain/use_cases.dart';

class StreamingState {
  const StreamingState({
    this.phase = StreamPhase.idle,
    this.stats = const StreamStats(),
    this.info,
    this.error,
  });

  final StreamPhase phase;
  final StreamStats stats;
  final StreamInfo? info;
  final String? error;

  StreamingState copyWith({
    StreamPhase? phase,
    StreamStats? stats,
    StreamInfo? info,
    String? error,
    bool clearError = false,
  }) {
    return StreamingState(
      phase: phase ?? this.phase,
      stats: stats ?? this.stats,
      info: info ?? this.info,
      error: clearError ? null : (error ?? this.error),
    );
  }
}

final streamingControllerProvider = NotifierProvider<StreamingController, StreamingState>(StreamingController.new);

class StreamingController extends Notifier<StreamingState> {
  StreamSubscription<StreamStats>? _statsSubscription;
  StreamSubscription<String>? _lostSubscription;
  bool _active = false;

  @override
  StreamingState build() {
    ref.onDispose(_cancelSubscriptions);
    return const StreamingState();
  }

  Future<void> start(PairingPayload payload) async {
    if (_active) return;
    _active = true;
    final repository = ref.read(phoneBridgeRepositoryProvider);
    _cancelSubscriptions();
    _statsSubscription = repository.stats.listen((stats) {
      state = state.copyWith(stats: stats);
    });
    _lostSubscription = repository.connectionLost.listen((reason) {
      _active = false;
      state = state.copyWith(phase: StreamPhase.disconnected, error: reason);
    });

    state = const StreamingState(phase: StreamPhase.connecting);
    try {
      await ConnectToDesktop(repository)(payload);
      state = state.copyWith(phase: StreamPhase.awaitingScreenPermission);
      final info = await StartCasting(repository)();
      state = state.copyWith(phase: StreamPhase.streaming, info: info, clearError: true);
    } catch (e) {
      await _tearDown(repository);
      state = state.copyWith(phase: StreamPhase.error, error: '$e');
    }
  }

  Future<void> stop() async {
    final repository = ref.read(phoneBridgeRepositoryProvider);
    await _tearDown(repository);
    state = const StreamingState();
  }

  Future<void> _tearDown(PhoneBridgeRepository repository) async {
    _active = false;
    _cancelSubscriptions();
    try {
      await StopSession(repository)();
    } catch (_) {
      // Already disconnected.
    }
  }

  void _cancelSubscriptions() {
    _statsSubscription?.cancel();
    _statsSubscription = null;
    _lostSubscription?.cancel();
    _lostSubscription = null;
  }
}
