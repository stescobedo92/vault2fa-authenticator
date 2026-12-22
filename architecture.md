# Architecture & Design — Vault2FA Authenticator

## 1. Visual Design System (Fluent Security Minimalism)

Vault2FA Authenticator adopts **Fluent Security Minimalism** — high-trust, high-contrast functional clarity inspired by Microsoft Fluent 2, engineered for effortless one-handed portrait operation in both **Dark** and **Light** modes.

- **Signature Brand Color**: **Azure Vault Blue** (`#0078D4` light / `#2899F5` dark) paired with cool neutral vault surfaces (`#0B0F14` / `#151B23` in Dark Mode; `#F4F6F9` / `#FFFFFF` in Light Mode), emerald verification green (`#3FB950` / `#107C10`), warning amber (`#FBBF24` / `#D97706` at ≤10s), and urgent coral (`#F87171` / `#D83B01` at ≤5s).
- **Typography**: System sans-serif for headers and metadata paired with bold tabular monospace numerals (`fontVariant: ['tabular-nums']`) for all 6- and 8-digit OTP codes so digits never jitter during countdown ticks.
- **Signature Motifs**: Progressive SVG circular countdown ring, auto-detected corporate service badges, and next-code preview pills.
- **Default Language & Theme**: English UI by default across all screens, error messages, and backend responses, with user-selectable **Dark / Light / System** theme persisted via `ThemeProvider`.

## 2. Technical Architecture

- **Client**: Expo SDK 58, React Native, Expo Router, TypeScript, NativeWind v4, `react-native-svg`, `expo-camera`, `expo-local-authentication`, `expo-clipboard`, `expo-haptics`, `expo-secure-store`, `@react-native-async-storage/async-storage`.
- **Shared Crypto Engine (`shared/otp.ts`)**: Synchronous multiplatform RFC 4648 Base32, RFC 4226 HOTP, RFC 6238 TOTP (`SHA1`/`SHA256`/`SHA512`), constant-time token comparison, and `otpauth://` URI parser/serializer powered by `@noble/hashes`.
- **QR Rendering (`components/qr-matrix.tsx`)**: Pure-JS `qrcode.create()` boolean matrix rendered via `react-native-svg` across iOS, Android, and Web.
- **Backend API (`server/routers.ts`, port 3000)**: Express + tRPC `totp` router (`totp.generateDemoSecret`, `totp.verify`) providing real server-side 2FA validation for the interactive Validator tab.
- **Runtime Ports**: API on `3000` (`pnpm dev:server`), Expo Metro / Web on `8081` (`pnpm dev:metro`).
