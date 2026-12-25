import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:permission_handler/permission_handler.dart';

import 'pairing_controller.dart';

class PairingScreen extends ConsumerStatefulWidget {
  const PairingScreen({super.key});

  @override
  ConsumerState<PairingScreen> createState() => _PairingScreenState();
}

class _PairingScreenState extends ConsumerState<PairingScreen> {
  PermissionStatus? _camera;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) ref.read(pairingControllerProvider.notifier).reset();
    });
    _requestCamera();
  }

  Future<void> _requestCamera() async {
    final status = await Permission.camera.request();
    if (mounted) setState(() => _camera = status);
  }

  void _onDetect(BarcodeCapture capture) {
    final raw = capture.barcodes.isEmpty ? null : capture.barcodes.first.rawValue;
    if (raw == null) return;
    final payload = ref.read(pairingControllerProvider.notifier).onScanned(raw);
    if (payload != null && mounted) {
      context.go('/stream', extra: payload);
    }
  }

  @override
  Widget build(BuildContext context) {
    final error = ref.watch(pairingControllerProvider.select((s) => s.error));
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Pair with your PC')),
      body: Column(
        children: [
          const Padding(
            padding: EdgeInsets.all(16),
            child: Text('Open PhoneBridge on your PC and scan the QR code shown on screen.'),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: _scannerArea(),
              ),
            ),
          ),
          if (error != null)
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text(
                error,
                textAlign: TextAlign.center,
                style: TextStyle(color: theme.colorScheme.error),
              ),
            ),
        ],
      ),
    );
  }

  Widget _scannerArea() {
    final status = _camera;
    if (status == null) {
      return const Center(child: CircularProgressIndicator());
    }
    if (!status.isGranted) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('Camera permission is needed to scan the QR code.'),
            const SizedBox(height: 12),
            FilledButton(onPressed: openAppSettings, child: const Text('Open settings')),
          ],
        ),
      );
    }
    return MobileScanner(onDetect: _onDetect);
  }
}
