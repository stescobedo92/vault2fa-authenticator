import { hmac } from "@noble/hashes/hmac.js";
import { sha1 } from "@noble/hashes/legacy.js";
import { sha256, sha512 } from "@noble/hashes/sha2.js";

export type OtpType = "totp" | "hotp";
export type OtpAlgorithm = "SHA1" | "SHA256" | "SHA512";
export type OtpDigits = 6 | 8;

export interface VaultAccount {
  id: string;
  issuer: string;
  accountName: string;
  secret: string;
  type: OtpType;
  algorithm: OtpAlgorithm;
  digits: OtpDigits;
  period: number;
  counter: number;
  favorite?: boolean;
  isDemo?: boolean;
  accentColor?: string;
  createdAt: number;
}

export interface ParsedOtpAuth {
  type: OtpType;
  issuer: string;
  accountName: string;
  secret: string;
  algorithm: OtpAlgorithm;
  digits: OtpDigits;
  period: number;
  counter: number;
}

export interface VerifyTotpResult {
  valid: boolean;
  delta: number | null;
  matchedStep: number | null;
  currentStep: number;
}

export interface VerifyHotpResult {
  valid: boolean;
  delta: number | null;
  nextCounter: number | null;
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BASE32_LOOKUP: Record<string, number> = {};
for (let i = 0; i < BASE32_ALPHABET.length; i++) {
  BASE32_LOOKUP[BASE32_ALPHABET[i]] = i;
}

/**
 * Strips whitespace, hyphens, and trailing padding from a Base32 string and uppercases it.
 */
export function normalizeBase32(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "")
    .replace(/=+$/g, "");
}

/**
 * Validates whether an input string is a valid non-empty RFC 4648 Base32 secret.
 */
export function isValidBase32(input: string): boolean {
  const clean = normalizeBase32(input);
  if (clean.length < 2) return false;
  if (!/^[A-Z2-7]+$/.test(clean)) return false;
  return base32Decode(clean).length > 0;
}

/**
 * Decodes an RFC 4648 Base32 string into raw bytes.
 */
export function base32Decode(input: string): Uint8Array {
  const clean = normalizeBase32(input);
  if (!clean) {
    throw new Error("La clave secreta Base32 no puede estar vacía.");
  }

  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const idx = BASE32_LOOKUP[ch];
    if (idx === undefined) {
      throw new Error(`Carácter Base32 inválido: "${ch}"`);
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return new Uint8Array(output);
}

/**
 * Encodes raw bytes into an RFC 4648 Base32 string without padding.
 */
export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

/**
 * Generates a cryptographically strong Base32 secret (default 20 bytes = 160 bits per RFC 4226).
 */
export function generateRandomSecret(byteLength = 20): string {
  const bytes = new Uint8Array(byteLength);
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return base32Encode(bytes);
}

function getHashFunction(algorithm: OtpAlgorithm) {
  switch (algorithm) {
    case "SHA256":
      return sha256;
    case "SHA512":
      return sha512;
    case "SHA1":
    default:
      return sha1;
  }
}

export function normalizeAlgorithm(raw?: string | null): OtpAlgorithm {
  const cleaned = (raw ?? "SHA1").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned === "SHA256") return "SHA256";
  if (cleaned === "SHA512") return "SHA512";
  return "SHA1";
}

function counterToBytes(counter: number): Uint8Array {
  const buf = new Uint8Array(8);
  const safe = Math.max(0, Math.floor(counter));
  const high = Math.floor(safe / 0x100000000);
  const low = safe >>> 0;

  buf[0] = (high >>> 24) & 0xff;
  buf[1] = (high >>> 16) & 0xff;
  buf[2] = (high >>> 8) & 0xff;
  buf[3] = high & 0xff;
  buf[4] = (low >>> 24) & 0xff;
  buf[5] = (low >>> 16) & 0xff;
  buf[6] = (low >>> 8) & 0xff;
  buf[7] = low & 0xff;
  return buf;
}

/**
 * Generates an RFC 4226 HOTP code from raw key bytes.
 */
export function generateHOTPFromBytes(
  keyBytes: Uint8Array,
  counter: number,
  options: { algorithm?: OtpAlgorithm; digits?: OtpDigits } = {},
): string {
  const algorithm = options.algorithm ?? "SHA1";
  const digits = options.digits ?? 6;
  const hashFn = getHashFunction(algorithm);

  const counterBytes = counterToBytes(counter);
  const digest = hmac(hashFn, keyBytes, counterBytes);

  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    (((digest[offset] & 0x7f) << 24) |
      ((digest[offset + 1] & 0xff) << 16) |
      ((digest[offset + 2] & 0xff) << 8) |
      (digest[offset + 3] & 0xff)) >>>
    0;

  const modulo = digits === 8 ? 100000000 : 1000000;
  return (binary % modulo).toString().padStart(digits, "0");
}

/**
 * Generates an RFC 4226 HOTP code from a Base32-encoded secret.
 */
export function generateHOTP(
  secret: string,
  counter: number,
  options: { algorithm?: OtpAlgorithm; digits?: OtpDigits } = {},
): string {
  const keyBytes = base32Decode(secret);
  return generateHOTPFromBytes(keyBytes, counter, options);
}

/**
 * Generates an RFC 6238 TOTP code from raw key bytes.
 */
export function generateTOTPFromBytes(
  keyBytes: Uint8Array,
  options: {
    algorithm?: OtpAlgorithm;
    digits?: OtpDigits;
    period?: number;
    timestampMs?: number;
  } = {},
): string {
  const period = options.period && options.period > 0 ? options.period : 30;
  const timestampMs = options.timestampMs ?? Date.now();
  const step = Math.floor(timestampMs / 1000 / period);
  return generateHOTPFromBytes(keyBytes, step, {
    algorithm: options.algorithm,
    digits: options.digits,
  });
}

/**
 * Generates an RFC 6238 TOTP code from a Base32-encoded secret.
 */
export function generateTOTP(
  secret: string,
  options: {
    algorithm?: OtpAlgorithm;
    digits?: OtpDigits;
    period?: number;
    timestampMs?: number;
  } = {},
): string {
  const keyBytes = base32Decode(secret);
  return generateTOTPFromBytes(keyBytes, options);
}

/**
 * Generates the current OTP code for a VaultAccount.
 */
export function generateAccountCode(account: VaultAccount, timestampMs = Date.now()): string {
  if (account.type === "hotp") {
    return generateHOTP(account.secret, account.counter, {
      algorithm: account.algorithm,
      digits: account.digits,
    });
  }
  return generateTOTP(account.secret, {
    algorithm: account.algorithm,
    digits: account.digits,
    period: account.period,
    timestampMs,
  });
}

/**
 * Generates the next period's TOTP code so users can see what comes next.
 */
export function generateNextAccountCode(account: VaultAccount, timestampMs = Date.now()): string {
  if (account.type === "hotp") {
    return generateHOTP(account.secret, account.counter + 1, {
      algorithm: account.algorithm,
      digits: account.digits,
    });
  }
  const period = account.period > 0 ? account.period : 30;
  return generateTOTP(account.secret, {
    algorithm: account.algorithm,
    digits: account.digits,
    period,
    timestampMs: timestampMs + period * 1000,
  });
}

/**
 * Returns remaining countdown seconds, smooth progress (0..1), and current time step.
 */
export function getTOTPTimeInfo(period = 30, timestampMs = Date.now()) {
  const safePeriod = period > 0 ? period : 30;
  const totalSeconds = timestampMs / 1000;
  const currentStep = Math.floor(totalSeconds / safePeriod);
  const elapsedInPeriod = totalSeconds - currentStep * safePeriod;
  const remainingExact = Math.max(0, safePeriod - elapsedInPeriod);
  const remainingSeconds = Math.max(1, Math.ceil(remainingExact));
  const progress = Math.max(0, Math.min(1, remainingExact / safePeriod));

  return {
    remainingSeconds,
    remainingExact,
    progress,
    currentStep,
  };
}

/**
 * Constant-time string comparison to avoid timing side-channels during OTP validation.
 */
export function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verifies a user-supplied TOTP code against a Base32 secret with configurable time-step tolerance.
 */
export function verifyTOTP(
  secret: string,
  token: string,
  options: {
    algorithm?: OtpAlgorithm;
    digits?: OtpDigits;
    period?: number;
    window?: number;
    timestampMs?: number;
  } = {},
): VerifyTotpResult {
  const digits = options.digits ?? 6;
  const period = options.period && options.period > 0 ? options.period : 30;
  const window = Math.max(0, Math.min(5, options.window ?? 1));
  const timestampMs = options.timestampMs ?? Date.now();
  const currentStep = Math.floor(timestampMs / 1000 / period);

  const cleanToken = token.replace(/[\s-]+/g, "");
  if (!/^\d+$/.test(cleanToken) || cleanToken.length !== digits) {
    return { valid: false, delta: null, matchedStep: null, currentStep };
  }

  const keyBytes = base32Decode(secret);
  const deltas: number[] = [0];
  for (let w = 1; w <= window; w++) {
    deltas.push(-w, w);
  }

  for (const delta of deltas) {
    const step = currentStep + delta;
    if (step < 0) continue;
    const candidate = generateHOTPFromBytes(keyBytes, step, {
      algorithm: options.algorithm,
      digits,
    });
    if (timingSafeEqualString(candidate, cleanToken)) {
      return {
        valid: true,
        delta,
        matchedStep: step,
        currentStep,
      };
    }
  }

  return { valid: false, delta: null, matchedStep: null, currentStep };
}

/**
 * Verifies an HOTP code with forward look-ahead resynchronization.
 */
export function verifyHOTP(
  secret: string,
  token: string,
  counter: number,
  options: {
    algorithm?: OtpAlgorithm;
    digits?: OtpDigits;
    lookAhead?: number;
  } = {},
): VerifyHotpResult {
  const digits = options.digits ?? 6;
  const lookAhead = Math.max(0, Math.min(20, options.lookAhead ?? 5));
  const cleanToken = token.replace(/[\s-]+/g, "");
  if (!/^\d+$/.test(cleanToken) || cleanToken.length !== digits) {
    return { valid: false, delta: null, nextCounter: null };
  }

  const keyBytes = base32Decode(secret);
  for (let delta = 0; delta <= lookAhead; delta++) {
    const candidate = generateHOTPFromBytes(keyBytes, counter + delta, {
      algorithm: options.algorithm,
      digits,
    });
    if (timingSafeEqualString(candidate, cleanToken)) {
      return {
        valid: true,
        delta,
        nextCounter: counter + delta + 1,
      };
    }
  }

  return { valid: false, delta: null, nextCounter: null };
}

/**
 * Formats a 6- or 8-digit OTP code into clean visual groups (e.g., "482 913" or "4829 1304").
 */
export function formatOtpCode(code: string): string {
  const clean = code.replace(/\s+/g, "");
  if (clean.length === 6) {
    return `${clean.slice(0, 3)} ${clean.slice(3)}`;
  }
  if (clean.length === 8) {
    return `${clean.slice(0, 4)} ${clean.slice(4)}`;
  }
  return clean;
}

/**
 * Parses a standard otpauth://totp/... or otpauth://hotp/... URI.
 */
export function parseOtpAuthUri(rawUri: string): ParsedOtpAuth {
  const trimmed = rawUri.trim();
  if (!trimmed.toLowerCase().startsWith("otpauth://")) {
    throw new Error("El código QR o enlace no comienza con otpauth://");
  }

  const withoutScheme = trimmed.slice("otpauth://".length);
  const slashIdx = withoutScheme.indexOf("/");
  if (slashIdx === -1) {
    throw new Error("Formato de URI otpauth inválido.");
  }

  const typeRaw = withoutScheme.slice(0, slashIdx).toLowerCase();
  if (typeRaw !== "totp" && typeRaw !== "hotp") {
    throw new Error(`Tipo OTP no soportado: "${typeRaw}". Usa totp o hotp.`);
  }
  const type: OtpType = typeRaw;

  const rest = withoutScheme.slice(slashIdx + 1);
  const qIdx = rest.indexOf("?");
  const labelEncoded = qIdx === -1 ? rest : rest.slice(0, qIdx);
  const queryStr = qIdx === -1 ? "" : rest.slice(qIdx + 1);

  const label = decodeURIComponent(labelEncoded);
  let labelIssuer = "";
  let accountName = label;
  const colonIdx = label.indexOf(":");
  if (colonIdx !== -1) {
    labelIssuer = label.slice(0, colonIdx).trim();
    accountName = label.slice(colonIdx + 1).trim();
  }

  const params = new URLSearchParams(queryStr);
  const secretRaw = params.get("secret") ?? "";
  const secret = normalizeBase32(secretRaw);
  if (!isValidBase32(secret)) {
    throw new Error("La URI otpauth no contiene un secreto Base32 válido.");
  }

  const paramIssuer = params.get("issuer")?.trim() ?? "";
  const issuer = paramIssuer || labelIssuer || "Servicio 2FA";
  if (!accountName) {
    accountName = "Cuenta";
  }

  const algorithm = normalizeAlgorithm(params.get("algorithm"));
  const digitsNum = Number(params.get("digits") ?? "6");
  const digits: OtpDigits = digitsNum === 8 ? 8 : 6;
  const periodNum = Number(params.get("period") ?? "30");
  const period = Number.isFinite(periodNum) && periodNum >= 10 && periodNum <= 300 ? Math.floor(periodNum) : 30;
  const counterNum = Number(params.get("counter") ?? "0");
  const counter = Number.isFinite(counterNum) && counterNum >= 0 ? Math.floor(counterNum) : 0;

  return {
    type,
    issuer,
    accountName,
    secret,
    algorithm,
    digits,
    period,
    counter,
  };
}

/**
 * Serializes a VaultAccount (or ParsedOtpAuth) into a standard otpauth:// URI compatible with
 * Microsoft Authenticator, Google Authenticator, 1Password, Authy, and Vault2FA.
 */
export function buildOtpAuthUri(account: {
  type: OtpType;
  issuer: string;
  accountName: string;
  secret: string;
  algorithm: OtpAlgorithm;
  digits: OtpDigits;
  period: number;
  counter: number;
}): string {
  const issuer = account.issuer.trim() || "Vault2FA";
  const accountName = account.accountName.trim() || "usuario";
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const params = new URLSearchParams();
  params.set("secret", normalizeBase32(account.secret));
  params.set("issuer", issuer);
  params.set("algorithm", account.algorithm);
  params.set("digits", String(account.digits));
  if (account.type === "totp") {
    params.set("period", String(account.period || 30));
  } else {
    params.set("counter", String(account.counter || 0));
  }
  return `otpauth://${account.type}/${label}?${params.toString()}`;
}
