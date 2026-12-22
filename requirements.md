# Product Requirements — Vault2FA Authenticator

## Overview
Vault2FA Authenticator is a cross-platform mobile 2FA application inspired by Microsoft Authenticator that generates standards-compliant verification codes for any service supporting Two-Factor Authentication (2FA), paired with an interactive server validator and developer integration center. The default user interface language is **English**, with full **Dark**, **Light**, and **System** appearance support.

## Core Features

1. **Real-Time TOTP & HOTP Generation**: Strict compliance with TOTP (RFC 6238) and HOTP (RFC 4226), supporting 6- or 8-digit codes, SHA-1 / SHA-256 / SHA-512 algorithms, custom periods with a progressive SVG circular countdown ring, and manual counter advancement for HOTP.
2. **Authenticator Vault Home**: Instant search by issuer or account name, quick filters (All, Favorites, TOTP, HOTP), auto-detected service brand badges, one-tap clipboard copy with haptic and visual feedback, and clearly labeled live sample accounts.
3. **QR Code Scanner & Manual Entry**: Native device camera scanning for standard `otpauth://totp/...` and `otpauth://hotp/...` QR codes (with direct URI paste fallback on Web Preview), plus a manual Base32 registration form with live code preview and advanced RFC parameters.
4. **Account Detail View**: Enlarged tabular monospace OTP code, next-period code preview, inline editing of issuer/account/color, standard `otpauth://` QR code export for migration, revealable Base32 key, and cross-platform destructive delete confirmation.
5. **Vault Security, Privacy & Appearance**: Configurable 4- or 6-digit PIN lock, optional biometric unlock (Face ID / Touch ID / Fingerprint), lock-on-background toggle, Privacy Mode to mask codes until tapped, System/Light/Dark theme selector, and bulk `otpauth://` URI export/import.
6. **Interactive 2FA Server Validator**: Cryptographic Base32 test secret generator with scannable QR code, one-tap vault enrollment, live backend verification (`/api/trpc/totp.verify`) with configurable clock-drift tolerance (`±0`, `±1`, `±2`), and a real-time window breakdown strip.
7. **Developer Integration Center**: Step-by-step RFC 6238 integration blueprint and copy-ready backend snippets for Node.js (TypeScript), Python, Go, and PHP.
