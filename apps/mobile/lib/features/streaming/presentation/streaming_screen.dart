import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../pairing/domain/pairing_payload.dart';
import '../domain/stream_models.dart';
import 'streaming_controller.dart';

class StreamingScreen extends ConsumerStatefulWidget {
  const StreamingScreen({super.key, required this.payload});

  final PairingPayload payload;

  @override
  ConsumerState<StreamingScreen> createState() => _StreamingScreenState();
}

class _StreamingScreenState extends ConsumerState<StreamingScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _begin());
  }

  Future<void> _begin() async {
    // Android 13+ needs notification permission to show the capture service notification.
    await Permission.notification.request();
    if (!mounted) return;
    await ref.read(streamingControllerProvider.notifier).start(widget.payload);
  }

  Future<void> _stop() async {
    await ref.read(streamingControllerProvider.notifier).stop();
    if (mounted) context.go('/pair');
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(streamingControllerProvider);
    final theme = Theme.of(context);
    final finished = state.phase == StreamPhase.error || state.phase == StreamPhase.disconnected;
    return Scaffold(
      appBar: AppBar(title: const Text('PhoneBridge')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(_phaseLabel(state.phase), style: theme.textTheme.titleLarge),
              const SizedBox(height: 8),
              Text('PC: ${widget.payload.host}:${widget.payload.port}'),
              if (state.error != null) ...[
                const SizedBox(height: 12),
                Text(state.error!, style: TextStyle(color: theme.colorScheme.error)),
              ],
              const SizedBox(height: 24),
              _StatsCard(state: state),
              const Spacer(),
              if (finished) ...[
                OutlinedButton(onPressed: () => context.go('/pair'), child: const Text('Scan a new code')),
                const SizedBox(height: 12),
              ],
              FilledButton.icon(
                onPressed: state.phase == StreamPhase.idle ? null : _stop,
                icon: const Icon(Icons.stop_circle_outlined),
                label: const Text('Stop session'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

String _phaseLabel(StreamPhase phase) {
  switch (phase) {
    case StreamPhase.idle:
      return 'Not connected';
    case StreamPhase.connecting:
      return 'Connecting to your PC...';
    case StreamPhase.awaitingScreenPermission:
      return 'Approve screen capture on this phone';
    case StreamPhase.streaming:
      return 'Streaming active';
    case StreamPhase.disconnected:
      return 'Disconnected from your PC';
    case StreamPhase.error:
      return 'Could not start streaming';
  }
}

class _StatsCard extends StatelessWidget {
  const _StatsCard({required this.state});

  final StreamingState state;

  @override
  Widget build(BuildContext context) {
    final info = state.info;
    final stats = state.stats;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            _row('Resolution', info == null ? '-' : '${info.width} x ${info.height}'),
            _row('Target FPS', info == null ? '-' : '${info.fps}'),
            _row('Live FPS', '${stats.fps}'),
            _row('Bitrate', '${stats.kbps} kbps'),
            _row('Frames sent', '${stats.sentFrames}'),
            _row('Frames dropped', '${stats.droppedFrames}'),
          ],
        ),
      ),
    );
  }

  Widget _row(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label),
          Text(value, style: const TextStyle(fontFeatures: [FontFeature.tabularFigures()])),
        ],
      ),
    );
  }
}
