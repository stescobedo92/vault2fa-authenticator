import type { VaultAccount } from "./otp";

export interface ServiceBrand {
  label: string;
  color: string;
  short: string;
}

const KNOWN_SERVICES: Array<{ match: RegExp; brand: ServiceBrand }> = [
  { match: /microsoft|azure|office|outlook|xbox|entra/i, brand: { label: "Microsoft", color: "#0078D4", short: "MS" } },
  { match: /github/i, brand: { label: "GitHub", color: "#24292F", short: "GH" } },
  { match: /google|gmail|workspace/i, brand: { label: "Google", color: "#1A73E8", short: "G" } },
  { match: /aws|amazon/i, brand: { label: "AWS", color: "#FF9900", short: "AWS" } },
  { match: /stripe/i, brand: { label: "Stripe", color: "#635BFF", short: "ST" } },
  { match: /cloudflare/i, brand: { label: "Cloudflare", color: "#F38020", short: "CF" } },
  { match: /discord/i, brand: { label: "Discord", color: "#5865F2", short: "DC" } },
  { match: /slack/i, brand: { label: "Slack", color: "#4A154B", short: "SL" } },
  { match: /gitlab/i, brand: { label: "GitLab", color: "#FC6D26", short: "GL" } },
  { match: /apple|icloud/i, brand: { label: "Apple", color: "#1D1D1F", short: "AP" } },
  { match: /binance|coinbase|crypto/i, brand: { label: "Crypto", color: "#D97706", short: "CR" } },
  { match: /my\s?app|mi\s?app|vault2fa|backend|demo/i, brand: { label: "My App", color: "#0F766E", short: "2FA" } },
];

const FALLBACK_COLORS = [
  "#0078D4",
  "#0F766E",
  "#4F46E5",
  "#7C3AED",
  "#0369A1",
  "#B45309",
  "#BE123C",
  "#15803D",
];

export function resolveServiceBrand(issuer: string, customColor?: string): ServiceBrand {
  const clean = issuer.trim() || "2FA";
  for (const entry of KNOWN_SERVICES) {
    if (entry.match.test(clean)) {
      return {
        ...entry.brand,
        color: customColor || entry.brand.color,
      };
    }
  }

  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  const words = clean.split(/\s+/).filter(Boolean);
  const short =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase();

  return {
    label: clean,
    color: customColor || FALLBACK_COLORS[hash % FALLBACK_COLORS.length],
    short,
  };
}

export const ACCENT_SWATCHES = [
  "#0078D4",
  "#0F766E",
  "#4F46E5",
  "#7C3AED",
  "#24292F",
  "#D97706",
  "#DC2626",
  "#107C10",
];

export const INITIAL_DEMO_ACCOUNTS: VaultAccount[] = [
  {
    id: "demo-microsoft",
    issuer: "Microsoft",
    accountName: "demo@company.com",
    secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
    type: "totp",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    counter: 0,
    favorite: true,
    isDemo: true,
    accentColor: "#0078D4",
    createdAt: 1700000001000,
  },
  {
    id: "demo-github",
    issuer: "GitHub",
    accountName: "sergio-dev",
    secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
    type: "totp",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    counter: 0,
    favorite: false,
    isDemo: true,
    accentColor: "#24292F",
    createdAt: 1700000002000,
  },
  {
    id: "demo-miapp",
    issuer: "My App Backend",
    accountName: "admin@myapp.com",
    secret: "KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU",
    type: "totp",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    counter: 0,
    favorite: true,
    isDemo: true,
    accentColor: "#0F766E",
    createdAt: 1700000003000,
  },
];

export type IntegrationLang = "nodejs" | "python" | "go" | "php";

export interface IntegrationSnippet {
  id: IntegrationLang;
  name: string;
  packageInstall: string;
  enrollCode: string;
  verifyCode: string;
}

export const INTEGRATION_SNIPPETS: Record<IntegrationLang, IntegrationSnippet> = {
  nodejs: {
    id: "nodejs",
    name: "Node.js / TS",
    packageInstall: "npm install otpauth qrcode",
    enrollCode: `import * as OTPAuth from "otpauth";
import QRCode from "qrcode";

// 1. Generate a unique 160-bit secret for the user
const secret = new OTPAuth.Secret({ size: 20 });

const totp = new OTPAuth.TOTP({
  issuer: "My App",
  label: user.email,
  algorithm: "SHA1",
  digits: 6,
  period: 30,
  secret,
});

// 2. Store secret.base32 ENCRYPTED in your DB (totpEnabled = false)
await db.users.update(user.id, {
  totpSecretEncrypted: encryptAES256(secret.base32),
  totpEnabled: false,
});

// 3. Return the QR code to your frontend to scan in Vault2FA
const otpauthUri = totp.toString();
const qrDataUrl = await QRCode.toDataURL(otpauthUri);
return { qrDataUrl, manualKey: secret.base32 };`,
    verifyCode: `import * as OTPAuth from "otpauth";

export async function verifyUser2FA(userId: string, code: string) {
  const user = await db.users.findById(userId);
  const secretBase32 = decryptAES256(user.totpSecretEncrypted);

  const totp = new OTPAuth.TOTP({
    issuer: "My App",
    label: user.email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });

  // Allow ±1 window (±30s) tolerance for minor clock drift
  const delta = totp.validate({ token: code.trim(), window: 1 });
  if (delta === null) {
    return { ok: false, error: "Invalid or expired 2FA code" };
  }

  // Anti-replay protection: reject if this timeStep was already used
  const usedStep = Math.floor(Date.now() / 1000 / 30) + delta;
  if (user.lastTotpStep !== null && usedStep <= user.lastTotpStep) {
    return { ok: false, error: "Code already used" };
  }

  await db.users.update(user.id, { lastTotpStep: usedStep, totpEnabled: true });
  return { ok: true, delta };
}`,
  },
  python: {
    id: "python",
    name: "Python",
    packageInstall: "pip install pyotp qrcode[pil]",
    enrollCode: `import pyotp

# 1. Create a 160-bit Base32 secret (32 characters)
secret = pyotp.random_base32()

# 2. Store encrypted in DB with totp_enabled = False
save_encrypted_secret(user.id, secret, enabled=False)

# 3. Build standard otpauth:// provisioning URI for the QR code
uri = pyotp.totp.TOTP(secret).provisioning_uri(
    name=user.email,
    issuer_name="My App",
)
return {"otpauth_uri": uri, "manual_secret": secret}`,
    verifyCode: `import time
import pyotp

def verify_user_2fa(user, code: str) -> bool:
    secret = decrypt_secret(user.totp_secret_encrypted)
    totp = pyotp.TOTP(secret, digits=6, interval=30)

    # valid_window=1 accepts previous (-30s), current, and next (+30s) step
    if not totp.verify(code.strip(), valid_window=1):
        return False

    # Prevent reusing the same code within the 30s window (anti-replay)
    current_step = int(time.time() // 30)
    if user.last_totp_step and current_step <= user.last_totp_step:
        return False

    update_user_totp_step(user.id, current_step)
    return True`,
  },
  go: {
    id: "go",
    name: "Go",
    packageInstall: "go get github.com/pquerna/otp/totp",
    enrollCode: `key, err := totp.Generate(totp.GenerateOpts{
    Issuer:      "My App",
    AccountName: user.Email,
    Period:      30,
    Digits:      otp.DigitsSix,
    Algorithm:   otp.AlgorithmSHA1,
})
if err != nil {
    return err
}

// Store key.Secret() encrypted in your database
saveEncryptedSecret(user.ID, key.Secret())

// key.URL() returns the otpauth:// URI to render as a QR code
return key.URL(), key.Secret()`,
    verifyCode: `valid, err := totp.ValidateCustom(
    strings.TrimSpace(code),
    decryptSecret(user.TOTPSecretEncrypted),
    time.Now().UTC(),
    totp.ValidateOpts{
        Period:    30,
        Skew:      1, // ±1 window (±30 seconds)
        Digits:    otp.DigitsSix,
        Algorithm: otp.AlgorithmSHA1,
    },
)
if err != nil || !valid {
    return errors.New("invalid 2FA code")
}`,
  },
  php: {
    id: "php",
    name: "PHP",
    packageInstall: "composer require spomky-labs/otphp",
    enrollCode: `<?php
use OTPHP\\TOTP;

$totp = TOTP::generate();
$totp->setIssuer('My App');
$totp->setLabel($user->email);

// Store $totp->getSecret() encrypted in your database
$secret = $totp->getSecret();
$otpauthUri = $totp->getProvisioningUri();`,
    verifyCode: `<?php
use OTPHP\\TOTP;

$totp = TOTP::createFromSecret(decryptSecret($user->totp_secret));

// Tolerance window ±1 step (±30 seconds)
$isValid = $totp->verify(trim($code), null, 1);

if (!$isValid) {
    http_response_code(401);
    echo json_encode(['error' => 'Invalid 2FA code']);
    exit;
}`,
  },
};
