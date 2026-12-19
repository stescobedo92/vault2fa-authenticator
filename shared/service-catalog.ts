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
  { match: /mi\s?app|vault2fa|backend|demo/i, brand: { label: "Mi App", color: "#0F766E", short: "2FA" } },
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
    accountName: "demo@empresa.com",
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
    issuer: "Mi App Backend",
    accountName: "admin@miapp.com",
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

// 1. Generar secreto único de 160 bits para el usuario
const secret = new OTPAuth.Secret({ size: 20 });

const totp = new OTPAuth.TOTP({
  issuer: "Mi App",
  label: user.email,
  algorithm: "SHA1",
  digits: 6,
  period: 30,
  secret,
});

// 2. Guardar secret.base32 CIFRADO en tu BD (totpEnabled = false)
await db.users.update(user.id, {
  totpSecretEncrypted: encryptAES256(secret.base32),
  totpEnabled: false,
});

// 3. Enviar el QR al frontend para escanearlo en Vault2FA
const otpauthUri = totp.toString();
const qrDataUrl = await QRCode.toDataURL(otpauthUri);
return { qrDataUrl, manualKey: secret.base32 };`,
    verifyCode: `import * as OTPAuth from "otpauth";

export async function verifyUser2FA(userId: string, code: string) {
  const user = await db.users.findById(userId);
  const secretBase32 = decryptAES256(user.totpSecretEncrypted);

  const totp = new OTPAuth.TOTP({
    issuer: "Mi App",
    label: user.email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });

  // Tolerancia de ±1 ventana (±30s) para desfase de reloj
  const delta = totp.validate({ token: code.trim(), window: 1 });
  if (delta === null) {
    return { ok: false, error: "Código 2FA inválido o expirado" };
  }

  // Protección anti-replay: rechazar si ya se usó ese timeStep
  const usedStep = Math.floor(Date.now() / 1000 / 30) + delta;
  if (user.lastTotpStep !== null && usedStep <= user.lastTotpStep) {
    return { ok: false, error: "Código ya utilizado" };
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

# 1. Crear secreto Base32 de 160 bits (32 chars)
secret = pyotp.random_base32()

# 2. Guardar cifrado en BD con totp_enabled = False
save_encrypted_secret(user.id, secret, enabled=False)

# 3. Generar URI estándar otpauth:// para el QR
uri = pyotp.totp.TOTP(secret).provisioning_uri(
    name=user.email,
    issuer_name="Mi App",
)
return {"otpauth_uri": uri, "manual_secret": secret}`,
    verifyCode: `import time
import pyotp

def verify_user_2fa(user, code: str) -> bool:
    secret = decrypt_secret(user.totp_secret_encrypted)
    totp = pyotp.TOTP(secret, digits=6, interval=30)

    # valid_window=1 acepta paso anterior (-30s), actual y siguiente (+30s)
    if not totp.verify(code.strip(), valid_window=1):
        return False

    # Evitar reutilización del mismo código (anti-replay)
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
    Issuer:      "Mi App",
    AccountName: user.Email,
    Period:      30,
    Digits:      otp.DigitsSix,
    Algorithm:   otp.AlgorithmSHA1,
})
if err != nil {
    return err
}

// Guardar key.Secret() cifrado en la base de datos
saveEncryptedSecret(user.ID, key.Secret())

// key.URL() devuelve el enlace otpauth:// para generar el QR
return key.URL(), key.Secret()`,
    verifyCode: `valid, err := totp.ValidateCustom(
    strings.TrimSpace(code),
    decryptSecret(user.TOTPSecretEncrypted),
    time.Now().UTC(),
    totp.ValidateOpts{
        Period:    30,
        Skew:      1, // ±1 ventana (±30 segundos)
        Digits:    otp.DigitsSix,
        Algorithm: otp.AlgorithmSHA1,
    },
)
if err != nil || !valid {
    return errors.New("código 2FA inválido")
}`,
  },
  php: {
    id: "php",
    name: "PHP",
    packageInstall: "composer require spomky-labs/otphp",
    enrollCode: `<?php
use OTPHP\\TOTP;

$totp = TOTP::generate();
$totp->setIssuer('Mi App');
$totp->setLabel($user->email);

// Guardar $totp->getSecret() cifrado en tu BD
$secret = $totp->getSecret();
$otpauthUri = $totp->getProvisioningUri();`,
    verifyCode: `<?php
use OTPHP\\TOTP;

$totp = TOTP::createFromSecret(decryptSecret($user->totp_secret));

// Ventana de tolerancia ±1 paso (±30 segundos)
$isValid = $totp->verify(trim($code), null, 1);

if (!$isValid) {
    http_response_code(401);
    echo json_encode(['error' => 'Código 2FA inválido']);
    exit;
}`,
  },
};
