import { describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  buildOtpAuthUri,
  formatOtpCode,
  generateHOTPFromBytes,
  generateRandomSecret,
  generateTOTP,
  generateTOTPFromBytes,
  isValidBase32,
  parseOtpAuthUri,
  verifyHOTP,
  verifyTOTP,
} from "./otp";

const textEncoder = new TextEncoder();

describe("RFC 4648 Base32 encoding & decoding", () => {
  it("encodes and decodes standard test vectors", () => {
    const raw = textEncoder.encode("12345678901234567890");
    const b32 = base32Encode(raw);
    expect(b32).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode(b32)).toEqual(raw);
  });

  it("tolerates spaces, hyphens, lowercase and padding", () => {
    expect(isValidBase32("jbsw-y3dp ehpk 3pxp===")).toBe(true);
    expect(isValidBase32("INVALID!189")).toBe(false);
    expect(isValidBase32("")).toBe(false);
  });

  it("generates valid 160-bit Base32 secrets", () => {
    const secret = generateRandomSecret(20);
    expect(secret.length).toBe(32);
    expect(isValidBase32(secret)).toBe(true);
  });
});

describe("RFC 4226 HOTP official test vectors (Appendix D)", () => {
  const secretBytes = textEncoder.encode("12345678901234567890");
  const expected = [
    "755224",
    "287082",
    "359152",
    "969429",
    "338314",
    "254676",
    "287922",
    "162583",
    "399871",
    "520489",
  ];

  it("matches all 10 official RFC 4226 counter vectors (0..9)", () => {
    for (let c = 0; c < expected.length; c++) {
      expect(generateHOTPFromBytes(secretBytes, c, { algorithm: "SHA1", digits: 6 })).toBe(
        expected[c],
      );
    }
  });

  it("verifies HOTP codes with forward look-ahead", () => {
    const b32 = base32Encode(secretBytes);
    const res = verifyHOTP(b32, "359152", 0, { lookAhead: 5 });
    expect(res).toEqual({ valid: true, delta: 2, nextCounter: 3 });
  });
});

describe("RFC 6238 TOTP official test vectors (Appendix B)", () => {
  const keySha1 = textEncoder.encode("12345678901234567890");
  const keySha256 = textEncoder.encode("12345678901234567890123456789012");
  const keySha512 = textEncoder.encode(
    "1234567890123456789012345678901234567890123456789012345678901234",
  );

  const vectors: Array<{
    timeSec: number;
    sha1: string;
    sha256: string;
    sha512: string;
  }> = [
    { timeSec: 59, sha1: "94287082", sha256: "46119246", sha512: "90693936" },
    { timeSec: 1111111109, sha1: "07081804", sha256: "68084774", sha512: "25091201" },
    { timeSec: 1111111111, sha1: "14050471", sha256: "67062674", sha512: "99943326" },
    { timeSec: 1234567890, sha1: "89005924", sha256: "91819424", sha512: "93441116" },
    { timeSec: 2000000000, sha1: "69279037", sha256: "90698825", sha512: "38618901" },
    { timeSec: 20000000000, sha1: "65353130", sha256: "77737706", sha512: "47863826" },
  ];

  it("matches all official RFC 6238 vectors for SHA-1, SHA-256, and SHA-512", () => {
    for (const v of vectors) {
      const tsMs = v.timeSec * 1000;
      expect(
        generateTOTPFromBytes(keySha1, { algorithm: "SHA1", digits: 8, period: 30, timestampMs: tsMs }),
      ).toBe(v.sha1);
      expect(
        generateTOTPFromBytes(keySha256, {
          algorithm: "SHA256",
          digits: 8,
          period: 30,
          timestampMs: tsMs,
        }),
      ).toBe(v.sha256);
      expect(
        generateTOTPFromBytes(keySha512, {
          algorithm: "SHA512",
          digits: 8,
          period: 30,
          timestampMs: tsMs,
        }),
      ).toBe(v.sha512);
    }
  });

  it("verifies TOTP codes with ±1 time-step tolerance window", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const now = 1_700_000_010_000;
    const prevCode = generateTOTP(secret, { timestampMs: now - 30_000 });
    const currCode = generateTOTP(secret, { timestampMs: now });
    const nextCode = generateTOTP(secret, { timestampMs: now + 30_000 });
    const farCode = generateTOTP(secret, { timestampMs: now + 90_000 });

    expect(verifyTOTP(secret, currCode, { timestampMs: now, window: 1 }).delta).toBe(0);
    expect(verifyTOTP(secret, prevCode, { timestampMs: now, window: 1 }).delta).toBe(-1);
    expect(verifyTOTP(secret, nextCode, { timestampMs: now, window: 1 }).delta).toBe(1);
    expect(verifyTOTP(secret, prevCode, { timestampMs: now, window: 0 }).valid).toBe(false);
    expect(verifyTOTP(secret, farCode, { timestampMs: now, window: 1 }).valid).toBe(false);
  });
});

describe("otpauth:// URI parser & serializer", () => {
  it("parses and round-trips TOTP URIs with encoded characters", () => {
    const uri =
      "otpauth://totp/Microsoft%20Azure:sergio%40empresa.com?secret=JBSWY3DPEHPK3PXP&issuer=Microsoft%20Azure&algorithm=SHA256&digits=8&period=30";
    const parsed = parseOtpAuthUri(uri);
    expect(parsed).toEqual({
      type: "totp",
      issuer: "Microsoft Azure",
      accountName: "sergio@empresa.com",
      secret: "JBSWY3DPEHPK3PXP",
      algorithm: "SHA256",
      digits: 8,
      period: 30,
      counter: 0,
    });

    const rebuilt = buildOtpAuthUri(parsed);
    const reparsed = parseOtpAuthUri(rebuilt);
    expect(reparsed).toEqual(parsed);
  });

  it("formats 6-digit and 8-digit OTP codes with readable spacing", () => {
    expect(formatOtpCode("482913")).toBe("482 913");
    expect(formatOtpCode("48291304")).toBe("4829 1304");
  });
});
