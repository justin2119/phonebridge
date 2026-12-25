import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../../app/ui.dart';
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
    final finished = state.phase == StreamPhase.error || state.phase == StreamPhase.disconnected;
    final connected = state.phase == StreamPhase.streaming;
    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 8),
              const PbHeader(),
              const SizedBox(height: 24),
              PbCard(
                child: connected
                    ? _ConnectedCard(host: '${widget.payload.host}:${widget.payload.port}')
                    : _StatusCard(state: state, host: '${widget.payload.host}:${widget.payload.port}'),
              ),
              if (state.error != null) ...[
                const SizedBox(height: 12),
                Text(
                  state.error!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: PbColors.red),
                ),
              ],
              if (state.info != null || connected) ...[
                const SizedBox(height: 16),
                _StatsCard(state: state),
              ],
              const SizedBox(height: 20),
              if (finished) ...[
                OutlinedButton(
                  onPressed: () => context.go('/pair'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(52),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  child: const Text('Scanner un nouveau code'),
                ),
                const SizedBox(height: 12),
              ],
              FilledButton.icon(
                onPressed: state.phase == StreamPhase.idle ? null : _stop,
                icon: const Icon(Icons.stop_circle_outlined),
                label: const Text('Arrêter'),
                style: FilledButton.styleFrom(
                  backgroundColor: PbColors.red,
                  minimumSize: const Size.fromHeight(52),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                ),
              ),
              const SizedBox(height: 28),
              const PbValueRow(),
              const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }
}

class _ConnectedCard extends StatelessWidget {
  const _ConnectedCard({required this.host});

  final String host;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          width: 64,
          height: 64,
          decoration: const BoxDecoration(color: PbColors.greenBg, shape: BoxShape.circle),
          child: const Icon(Icons.check, color: PbColors.green, size: 36),
        ),
        const SizedBox(height: 14),
        const Text(
          'Connecté !',
          style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: PbColors.text),
        ),
        const SizedBox(height: 6),
        const Text(
          "Votre écran est partagé sur l'ordinateur.",
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 14, color: PbColors.muted),
        ),
        const SizedBox(height: 10),
        Text(host, style: const TextStyle(fontFamily: 'monospace', fontSize: 12, color: PbColors.muted)),
      ],
    );
  }
}

class _StatusCard extends StatelessWidget {
  const _StatusCard({required this.state, required this.host});

  final StreamingState state;
  final String host;

  @override
  Widget build(BuildContext context) {
    final busy = state.phase == StreamPhase.connecting || state.phase == StreamPhase.awaitingScreenPermission;
    return Column(
      children: [
        if (busy) const CircularProgressIndicator() else const Icon(Icons.info_outline, color: PbColors.muted, size: 36),
        const SizedBox(height: 14),
        Text(
          _phaseLabel(state.phase),
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: PbColors.text),
        ),
        const SizedBox(height: 8),
        Text(host, style: const TextStyle(fontFamily: 'monospace', fontSize: 12, color: PbColors.muted)),
      ],
    );
  }
}

String _phaseLabel(StreamPhase phase) {
  switch (phase) {
    case StreamPhase.idle:
      return 'Non connecté';
    case StreamPhase.connecting:
      return 'Connexion à votre ordinateur…';
    case StreamPhase.awaitingScreenPermission:
      return 'Autorisez la capture d\'écran sur ce téléphone';
    case StreamPhase.streaming:
      return 'Diffusion active';
    case StreamPhase.disconnected:
      return 'Déconnecté de l\'ordinateur';
    case StreamPhase.error:
      return 'Impossible de démarrer le partage';
  }
}

class _StatsCard extends StatelessWidget {
  const _StatsCard({required this.state});

  final StreamingState state;

  @override
  Widget build(BuildContext context) {
    final info = state.info;
    final stats = state.stats;
    return PbCard(
      child: Column(
        children: [
          _row('Résolution', info == null ? '-' : '${info.width} x ${info.height}'),
          _row('FPS cible', info == null ? '-' : '${info.fps}'),
          _row('FPS en direct', '${stats.fps}'),
          _row('Débit', '${stats.kbps} kbps'),
          _row('Images envoyées', '${stats.sentFrames}'),
          _row('Images perdues', '${stats.droppedFrames}'),
        ],
      ),
    );
  }

  Widget _row(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: PbColors.muted)),
          Text(
            value,
            style: const TextStyle(
              fontWeight: FontWeight.w600,
              color: PbColors.text,
              fontFeatures: [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}
