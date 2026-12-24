# PhoneBridge

Offline, cableless screen mirroring from Android to a Windows PC.

PhoneBridge pairs a phone with a PC by scanning a QR code displayed by the desktop app. Traffic stays on a local network: either the PC's Windows Wi-Fi Hotspot or a shared router, with no internet connection required.

## Goals
- Screen mirroring from Android to Windows, without cables
- Fully offline operation
- Pairing via QR code
- Connectivity via Windows Wi-Fi Hotspot (or any shared LAN)

## Repository layout

```
phonebridge/
  apps/
    desktop/     Electron + React + TypeScript + Vite (Windows receiver app)
    mobile/      Flutter + Kotlin (Android sender, MediaProjection)
  packages/
    protocol/    Shared message types, pairing payload, and constants
  docs/
    ARCHITECTURE.md
```

## Stack
- Desktop: Electron, React, TypeScript, Vite
- Mobile: Flutter (UI), Kotlin (MediaProjection screen capture and encoding)
- Shared: TypeScript protocol package

## Getting started

Requirements: Node.js 20+, npm 10+. For mobile: Flutter SDK and Android Studio.

```bash
npm install
npm run desktop:dev
```

See docs/ARCHITECTURE.md for the design and the phased roadmap.

## Status
Scaffolding only. The desktop starter window and the protocol types are in place. Mobile app is not yet scaffolded.
