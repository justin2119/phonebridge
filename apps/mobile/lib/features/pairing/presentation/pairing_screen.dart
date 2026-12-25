import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../../app/ui.dart';
import 'pairing_controller.dart';

class PairingScreen extends ConsumerStatefulWidget {
  const PairingScreen({super.key});

  @override
  ConsumerState<PairingScreen> createState() => _PairingScreenState();
}

class _PairingScreenState extends ConsumerState<PairingScreen> {
  PermissionStatus? _camera;
  bool _scanning = false;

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
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'Scannez le QR Code affiché sur votre ordinateur.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 14, color: PbColors.muted),
                    ),
                    const SizedBox(height: 16),
                    FilledButton.icon(
                      onPressed: () => setState(() => _scanning = true),
                      icon: const Icon(Icons.qr_code_scanner),
                      label: const Text('Scanner un QR Code'),
                      style: FilledButton.styleFrom(
                        backgroundColor: PbColors.blue,
                        minimumSize: const Size.fromHeight(52),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                      ),
                    ),
                    if (_scanning) ...[
                      const SizedBox(height: 16),
                      SizedBox(
                        height: 300,
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(14),
                          child: _scannerArea(),
                        ),
                      ),
                    ],
                    if (error != null) ...[
                      const SizedBox(height: 12),
                      Text(
                        error,
                        textAlign: TextAlign.center,
                        style: const TextStyle(color: PbColors.red),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 24),
              const Text(
                'Mes connexions',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: PbColors.text),
              ),
              const SizedBox(height: 10),
              PbCard(
                child: Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: PbColors.iconBg,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Icon(Icons.computer, color: PbColors.blue),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: Text(
                        'Aucun ordinateur',
                        style: TextStyle(fontSize: 14, color: PbColors.text),
                      ),
                    ),
                    const Text(
                      'Hors ligne',
                      style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: PbColors.muted),
                    ),
                  ],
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

  Widget _scannerArea() {
    final status = _camera;
    if (status == null) {
      return const Center(child: CircularProgressIndicator());
    }
    if (!status.isGranted) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'La permission caméra est nécessaire pour scanner le QR code.',
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              FilledButton(onPressed: openAppSettings, child: const Text('Ouvrir les paramètres')),
            ],
          ),
        ),
      );
    }
    return MobileScanner(onDetect: _onDetect);
  }
}
