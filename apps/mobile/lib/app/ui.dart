import 'package:flutter/material.dart';

class PbColors {
  static const navy = Color(0xFF1E3A8A);
  static const blue = Color(0xFF2A7DFA);
  static const surface = Color(0xFFEEF4FC);
  static const text = Color(0xFF1E293B);
  static const muted = Color(0xFF64748B);
  static const green = Color(0xFF16A34A);
  static const greenBg = Color(0xFFDCFCE7);
  static const red = Color(0xFFDC2626);
  static const iconBg = Color(0xFFE8F0FE);
}

class PbCard extends StatelessWidget {
  const PbCard({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: const [
          BoxShadow(color: Color(0x140F1F4D), blurRadius: 24, offset: Offset(0, 8)),
        ],
      ),
      child: child,
    );
  }
}

class PbHeader extends StatelessWidget {
  const PbHeader({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          width: 56,
          height: 56,
          decoration: BoxDecoration(
            color: PbColors.blue,
            borderRadius: BorderRadius.circular(16),
          ),
          child: const Icon(Icons.phonelink, color: Colors.white, size: 30),
        ),
        const SizedBox(height: 12),
        const Text(
          'PhoneBridge',
          style: TextStyle(fontSize: 26, fontWeight: FontWeight.w700, color: PbColors.navy),
        ),
        const SizedBox(height: 4),
        const Text(
          'Connecter • Partager • Profiter',
          style: TextStyle(fontSize: 13, color: PbColors.muted),
        ),
      ],
    );
  }
}

class PbValueRow extends StatelessWidget {
  const PbValueRow({super.key});

  @override
  Widget build(BuildContext context) {
    return const Row(
      children: [
        Expanded(child: _ValueItem(icon: Icons.wifi_tethering, label: 'Sans câble')),
        Expanded(child: _ValueItem(icon: Icons.wifi_off, label: 'Sans Internet')),
        Expanded(child: _ValueItem(icon: Icons.check_circle_outline, label: '100 % Gratuit')),
      ],
    );
  }
}

class _ValueItem extends StatelessWidget {
  const _ValueItem({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Icon(icon, color: PbColors.blue, size: 22),
        const SizedBox(height: 6),
        Text(
          label,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: PbColors.text),
        ),
      ],
    );
  }
}
