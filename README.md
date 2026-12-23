<p align="center">
  <img src="assets/images/icon.png" alt="Vault2FA Authenticator Icon" width="96" />
</p>

<h1 align="center">Vault2FA Authenticator</h1>

<p align="center">
  A cross-platform mobile Two-Factor Authentication (2FA) app inspired by Microsoft Authenticator.<br />
  Generate standards-compliant <strong>TOTP (RFC 6238)</strong> and <strong>HOTP (RFC 4226)</strong> verification codes, scan <code>otpauth://</code> QR codes, lock your vault with PIN or biometrics, and test real server-side 2FA integration for your own applications.
</p>

---

## Screenshots (Dark Mode)

<table>
  <tr>
    <td align="center">
      <img src="docs/screenshots/01-authenticator-vault.png" alt="Authenticator Vault" width="240" /><br />
      <strong>Authenticator Vault</strong><br />
      <sub>Live 30s countdown ring, search & one-tap copy</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/02-account-detail.png" alt="Account Detail" width="240" /><br />
      <strong>Account Detail</strong><br />
      <sub>Enlarged OTP, next-code preview & migration QR</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/03-add-account.png" alt="Add Account" width="240" /><br />
      <strong>Add Account (QR & Manual)</strong><br />
      <sub>Camera QR scanner, Base32 key & live preview</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/screenshots/04-server-validator.png" alt="2FA Server Validator" width="240" /><br />
      <strong>Interactive 2FA Validator</strong><br />
      <sub>Generate test secrets & verify against backend API</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/05-integration-center.png" alt="Developer Integration Center" width="240" /><br />
      <strong>Integration Center</strong><br />
      <sub>Step-by-step guide for Node.js, Python, Go & PHP</sub>
    </td>
    <td align="center">
      <img src="docs/screenshots/06-vault-security.png" alt="Vault Security Settings" width="240" /><br />
      <strong>Vault Security & Portability</strong><br />
      <sub>PIN, biometrics, Privacy Mode, Dark/Light theme & URIs</sub>
    </td>
  </tr>
</table>

---

## Key Features

- **Standards-Compliant OTP Engine (`shared/otp.ts`)**: Full support for **TOTP (RFC 6238)** and **HOTP (RFC 4226)** with **6- or 8-digit** codes, **SHA-1**, **SHA-256**, and **SHA-512** HMAC algorithms, custom periods, and Base32 (RFC 4648) validation — verified against all official RFC 4226 and RFC 6238 test vectors.
- **Microsoft Authenticator-Style Vault**: Instant search, category filters (*All*, *Favorites*, *TOTP*, *HOTP*), auto-detected service brand badges, progressive color SVG countdown ring (Azure Blue -> Amber -> Coral Red), and one-tap clipboard copy with haptic feedback.
- **QR Code Scanner & Manual Setup**: Native device camera scanner for standard `otpauth://totp/...` and `otpauth://hotp/...` QR codes (`expo-camera`), direct URI paste importer, and manual Base32 secret entry with real-time code preview.
- **Detailed Account View**: Large tabular monospace code display, next-period code preview so you never miss the final seconds, inline account editing, standard `otpauth://` QR export for device migration, revealable Base32 key, and safe deletion confirmation.
- **Vault Security, Privacy & Themes**: Protect access with a 4- or 6-digit PIN (`expo-secure-store`), optional biometric unlock via Face ID or fingerprint (`expo-local-authentication`), automatic lock on background, Privacy Mode (masks codes until tapped), selectable **Dark / Light / System** appearance, and bulk `otpauth://` URI backup/import.
- **Built-In 2FA Server Validator**: Generate cryptographic 160-bit Base32 test secrets with scannable QR codes, enroll them into your vault in one tap, and verify codes against the real Express/tRPC backend (`/api/trpc/totp.verify`) with configurable clock-drift tolerance (`±0`, `±1`, `±2` time steps).
- **Developer Integration Hub**: In-app documentation and ready-to-copy server code snippets for **Node.js (TypeScript)**, **Python**, **Go**, and **PHP**.

---

## Integrating Your Own Applications with Vault2FA

Vault2FA does not require any proprietary SDK or direct network communication with your apps. Because it implements the universal **RFC 6238 (TOTP)** standard and **`otpauth://`** QR format, any backend implementing standard TOTP automatically works with **Vault2FA**, **Microsoft Authenticator**, and **Google Authenticator**.

### Integration Flow

1. **Enrollment**: Generate a random 160-bit (20-byte) Base32 secret on your server, store it encrypted at rest (`AES-256-GCM`) with `totpEnabled = false`, and render a QR code from the standard URI:
   ```text
   otpauth://totp/YourApp:user@example.com?secret=JBSWY3DPEHPK3PXP...&issuer=YourApp&algorithm=SHA1&digits=6&period=30
   ```
2. **Initial Confirmation**: Ask the user to scan the QR code with Vault2FA and submit their first 6-digit code. Only after verifying it should you set `totpEnabled = true` and issue 8-10 single-use hashed recovery codes.
3. **Login Verification**: After validating the primary credential (password/SSO), validate the submitted OTP on the server with a **`±1` step (`±30s`) tolerance window** to account for minor clock drift.
4. **Production Safeguards**: Store the last accepted `timeStep` per user to prevent code replay within the 30-second window, enforce rate limiting (e.g., max 5 attempts per 15 minutes), and keep server clocks synced via NTP.

### Quick Backend Example (Node.js / TypeScript)

```ts
import * as OTPAuth from "otpauth";

// 1. Enrollment
const secret = new OTPAuth.Secret({ size: 20 });
const totp = new OTPAuth.TOTP({
  issuer: "MyApp",
  label: user.email,
  algorithm: "SHA1",
  digits: 6,
  period: 30,
  secret,
});
const otpauthUri = totp.toString(); // Render as QR code for Vault2FA

// 2. Login verification (±1 step tolerance)
const delta = totp.validate({ token: userCode.trim(), window: 1 });
if (delta === null) {
  throw new Error("Invalid or expired 2FA code");
}
```

---

## Tech Stack

- **Mobile & Web Client**: Expo SDK 58, React Native, Expo Router, TypeScript, NativeWind, `react-native-svg`, `expo-camera`, `expo-local-authentication`, `expo-clipboard`, `expo-haptics`, `expo-secure-store`
- **Cryptography & QR**: `@noble/hashes` (HMAC-SHA1 / SHA-256 / SHA-512), `qrcode`
- **Backend API**: Express, tRPC, Zod, Drizzle ORM
- **Testing**: Vitest (official RFC 4226 & RFC 6238 test vectors + tRPC verification tests)

---

## Project Structure

```text
app/
  _layout.tsx               # Root layout, VaultProvider & PIN/biometric lock overlay
  add.tsx                   # QR scanner & manual Base32 registration modal
  account/[id].tsx          # Account detail, next-code preview, migration QR & edit
  (tabs)/
    index.tsx               # Primary Authenticator vault list
    validator.tsx           # Interactive 2FA server validator & test secret workbench
    integrate.tsx           # Developer integration center (Node.js, Python, Go, PHP)
    settings.tsx            # Vault security (PIN, biometrics, privacy, URI export/import)
components/                 # AccountCard, CountdownRing, QrMatrix, ServiceBadge, VaultLockScreen
lib/                        # Secure vault storage & React context state
shared/
  otp.ts                    # RFC 6238 TOTP / RFC 4226 HOTP / Base32 / otpauth:// engine
  otp.test.ts               # Official RFC 4226 & RFC 6238 test vector suite
  service-catalog.ts        # Service brand badges & developer code snippets
server/
  routers.ts                # tRPC backend router including totp.verify & totp.generateDemoSecret
  totp.router.test.ts       # End-to-end tRPC verification tests
```

---

## Getting Started

```bash
# Install dependencies
pnpm install

# Run TypeScript check
pnpm check

# Run unit and server verification tests
pnpm test

# Start API server (port 3000) and Expo Metro (port 8081)
pnpm dev
```

---

## Releases, Downloads & CI/CD Pipelines

This repository includes automated GitHub Actions pipelines for continuous integration and multi-platform releases across **Android**, **iOS**, and **Web**:

- **CI Pipeline (`.github/workflows/ci.yml`)**: Runs on every push and pull request to `main` — verifies TypeScript (`pnpm check`), runs the RFC 4226/6238 & tRPC test suite (`pnpm test`), compiles the backend (`pnpm build`), and smoke-tests the static Web export (`pnpm build:web`).
- **Multi-Platform Release Pipeline (`.github/workflows/release.yml`)**: Runs automatically whenever you push a semantic version tag (`v*.*.*`, e.g. `v1.0.0`) or trigger it manually from **Actions -> Multi-Platform Release -> Run workflow**. It builds and attaches all platform packages to a GitHub Release along with `SHA256SUMS.txt`:
  - **Android**: `vault2fa-v<version>-android.apk` (direct install) and `vault2fa-v<version>-android.aab` (Google Play)
  - **iOS**: `vault2fa-v<version>-ios.ipa` (signed when Apple Developer secrets are configured) or `vault2fa-v<version>-ios-unsigned.ipa` (sideload-ready for AltStore, SideStore, Sideloadly, or TrollStore)
  - **Web**: `vault2fa-v<version>-web.zip` (self-hostable static bundle) plus automatic deployment to **GitHub Pages**

### Publishing a New Release

```bash
git tag v1.0.0
git push origin v1.0.0
```

### Optional Production Signing Secrets

Without any secrets configured, the release pipeline still builds a standalone installable Android APK, a sideload-ready iOS IPA, and the Web bundle. To sign production store builds, add these repository secrets under **Settings -> Secrets and variables -> Actions**:

| Platform | Secret Name | Purpose |
| --- | --- | --- |
| **Android** | `ANDROID_KEYSTORE_BASE64` | Base64-encoded `.jks` / `.keystore` upload key |
| **Android** | `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| **Android** | `ANDROID_KEY_ALIAS` | Key alias inside the keystore |
| **Android** | `ANDROID_KEY_PASSWORD` | Key password |
| **iOS** | `IOS_CERTIFICATE_BASE64` | Base64-encoded Apple Distribution / Ad-Hoc `.p12` certificate |
| **iOS** | `IOS_CERTIFICATE_PASSWORD` | Password for the `.p12` certificate |
| **iOS** | `IOS_PROVISIONING_PROFILE_BASE64` | Base64-encoded `.mobileprovision` profile |
| **iOS** | `IOS_TEAM_ID` | 10-character Apple Developer Team ID |
| **iOS** | `IOS_EXPORT_METHOD` | Optional: `ad-hoc` (default), `app-store`, or `development` |
