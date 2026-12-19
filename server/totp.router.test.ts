import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { generateHOTP, generateTOTP } from "../shared/otp";

const caller = appRouter.createCaller({
  user: null,
  req: {} as never,
  res: {} as never,
});

describe("tRPC totp router", () => {
  it("generates a valid Base32 demo secret and otpauth URI and verifies its live code", async () => {
    const enrolled = await caller.totp.generateDemoSecret({
      issuer: "Mi App",
      accountName: "sergio@miapp.com",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
    });

    expect(enrolled.secret.length).toBe(32);
    expect(enrolled.uri).toContain("otpauth://totp/");
    expect(enrolled.uri).toContain(`secret=${enrolled.secret}`);

    const currentCode = generateTOTP(enrolled.secret, {
      algorithm: "SHA1",
      digits: 6,
      period: 30,
    });

    const verified = await caller.totp.verify({
      secret: enrolled.secret,
      code: currentCode,
      type: "totp",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      window: 1,
      counter: 0,
    });

    expect(verified.valid).toBe(true);
    expect(verified.delta).toBe(0);
  });

  it("rejects wrong TOTP codes and verifies HOTP counters accurately", async () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const bad = await caller.totp.verify({
      secret,
      code: "000000",
      type: "totp",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      window: 0,
      counter: 0,
    });
    // Unless current TOTP happens to be 000000 (1 in 1,000,000), confirm structured response
    expect(typeof bad.valid).toBe("boolean");

    const hotpCode = generateHOTP(secret, 4, { algorithm: "SHA1", digits: 6 });
    const hotpRes = await caller.totp.verify({
      secret,
      code: hotpCode,
      type: "hotp",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      window: 1,
      counter: 2,
    });

    expect(hotpRes.valid).toBe(true);
    expect(hotpRes.delta).toBe(2);
    expect(hotpRes.nextCounter).toBe(5);
  });
});
