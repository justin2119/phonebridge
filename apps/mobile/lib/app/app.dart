import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'router.dart';
import 'ui.dart';

class PhoneBridgeApp extends ConsumerWidget {
  const PhoneBridgeApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp.router(
      title: 'PhoneBridge',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(seedColor: PbColors.blue),
        scaffoldBackgroundColor: PbColors.surface,
        fontFamily: 'Inter',
      ),
      routerConfig: ref.watch(routerProvider),
    );
  }
}
